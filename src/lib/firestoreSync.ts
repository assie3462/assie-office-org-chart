import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { OrgMember } from '../data/orgChartData';
import type {
  ApprovalDocument,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AuditLog,
  DocumentHistoryEntry,
  DocumentImageChunk,
  ExpenseRecord,
  ExpenseReport,
  FactoringRecord,
  JournalEntry,
  KintoneSyncConfig,
  LedgerApp,
  LedgerComment,
  LedgerHistoryEntry,
  LedgerRecord,
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
  UserMembership,
  UserProfile,
  WebLead,
  Workspace,
  WorkspaceAccess,
  WorkspaceInvite,
  WorkspaceRole,
} from '../types/cloud';
import {
  INTERNAL_SEAT_LIMIT,
  normalizeToInternalMode,
  sanitizeOrgMemberForFirestore,
} from '../utils/billing';
import { appendDocumentHistory } from '../utils/documentApproval';
import { sanitizeExpenseForFirestore } from '../utils/expense';
import { sanitizeWebLeadForFirestore } from '../utils/leads';
import {
  buildSupportTicketNumber,
  SUPPORT_SUBJECT_TEMPLATES,
  toMillis,
} from '../utils/legal';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export async function ensureUserWorkspaceBootstrap(user: User): Promise<{
  memberships: UserMembership[];
  activeWorkspaceId: string;
}> {
  const uid = user.uid;
  const email = user.email || `${uid}@example.com`;
  const displayName = (user.displayName || email.split('@')[0] || 'User').slice(0, 120);
  const initialRole: WorkspaceRole = 'viewer';

  const userRef = doc(db, 'users', uid);
  let defaultWorkspaceId = '';

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      defaultWorkspaceId = `ws_${uid.slice(0, 20)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        role: initialRole,
        planTier: 'internal',
        defaultWorkspaceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = userSnap.data();
      defaultWorkspaceId = typeof data.defaultWorkspaceId === 'string' ? data.defaultWorkspaceId : '';
      const missingRole = typeof data.role !== 'string';
      const missingPlan = typeof data.planTier !== 'string';
      if (missingRole || missingPlan) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (missingRole) patch.role = 'viewer';
        if (missingPlan) patch.planTier = 'internal';
        await updateDoc(userRef, patch);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  const membershipsCol = collection(db, 'users', uid, 'memberships');
  let memberships: UserMembership[] = [];
  try {
    const snap = await getDocs(query(membershipsCol, limit(20)));
    memberships = snap.docs.map((d) => d.data() as UserMembership);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/memberships`);
  }

  if (memberships.length === 0) {
    const wsId = defaultWorkspaceId || `ws_${uid.slice(0, 20)}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
    const wsName = 'ASSIE Productions - Fukuoka';
    try {
      const wsRef = doc(db, 'workspaces', wsId);
      const wsSnap = await getDoc(wsRef);
      if (!wsSnap.exists()) {
        await setDoc(wsRef, {
          id: wsId,
          name: wsName,
          ownerId: uid,
          planTier: 'internal',
          seatLimit: INTERNAL_SEAT_LIMIT,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const accessRef = doc(db, 'workspaces', wsId, 'access', uid);
      const accessSnap = await getDoc(accessRef);
      if (!accessSnap.exists()) {
        await setDoc(accessRef, {
          uid,
          email,
          displayName,
          role: initialRole,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const memRef = doc(db, 'users', uid, 'memberships', wsId);
      await setDoc(memRef, {
        workspaceId: wsId,
        workspaceName: wsName,
        role: initialRole,
        joinedAt: serverTimestamp(),
      });

      memberships = [
        {
          workspaceId: wsId,
          workspaceName: wsName,
          role: initialRole,
        },
      ];
      defaultWorkspaceId = wsId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsId}`);
    }
  }

  const activeWorkspaceId =
    memberships.find((m) => m.workspaceId === defaultWorkspaceId)?.workspaceId ||
    memberships[0].workspaceId;

  return { memberships, activeWorkspaceId };
}

function normalizeProfileFromFirestore(raw: UserProfile): UserProfile {
  return {
    ...raw,
    planTier: normalizeToInternalMode(raw.planTier),
  };
}

export async function fetchUserProfileFromServer(uid: string): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDocFromServer(userRef);
    return snap.exists() ? normalizeProfileFromFirestore(snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      onProfile(snap.exists() ? normalizeProfileFromFirestore(snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeMySupportTickets(
  uid: string,
  onTickets: (tickets: SupportTicket[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'supportTickets'),
    where('uid', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SupportTicket)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onTickets(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'supportTickets');
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeAdminDirectory(
  onUsers: (users: UserProfile[]) => void,
  onTickets: (tickets: SupportTicket[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        onUsers(snap.docs.map((d) => normalizeProfileFromFirestore(d.data() as UserProfile)));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'users');
        } catch (e) {
          onError(e as Error);
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'supportTickets'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SupportTicket)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        onTickets(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'supportTickets');
        } catch (e) {
          onError(e as Error);
        }
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export interface WorkspaceSnapshotCallbacks {
  onWorkspace: (ws: Workspace | null) => void;
  onMembers: (members: OrgMember[], cloudIds: Set<string>) => void;
  onLeads: (leads: WebLead[], leadCloudIds: Set<string>) => void;
  onAccessList: (access: WorkspaceAccess[]) => void;
  onInvites: (invites: WorkspaceInvite[]) => void;
  onAuditLogs: (logs: AuditLog[]) => void;
  onError: (err: Error) => void;
}

export function subscribeWorkspaceState(
  workspaceId: string,
  isAdminViewer: boolean,
  callbacks: WorkspaceSnapshotCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const wsRef = doc(db, 'workspaces', workspaceId);
  unsubs.push(
    onSnapshot(
      wsRef,
      (snap) => {
        callbacks.onWorkspace(snap.exists() ? (snap.data() as Workspace) : null);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `workspaces/${workspaceId}`);
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  const membersQuery = query(
    collection(db, 'workspaces', workspaceId, 'members'),
    orderBy('sortOrder', 'asc'),
    limit(500)
  );
  unsubs.push(
    onSnapshot(
      membersQuery,
      (snap) => {
        const cloudIds = new Set<string>();
        const list: OrgMember[] = snap.docs.map((d) => {
          cloudIds.add(d.id);
          const data = d.data();
          return {
            id: data.id,
            name: data.name,
            title: data.title,
            roleType: data.roleType,
            category: data.category,
            modelOrTool: data.modelOrTool,
            summary: data.summary,
            details: Array.isArray(data.details) ? data.details : [],
            permissions: Array.isArray(data.permissions) ? data.permissions : [],
            reportsTo: data.reportsTo || undefined,
            avatarColor: data.avatarColor || 'bg-slate-800 text-white',
          };
        });
        callbacks.onMembers(list, cloudIds);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/members`);
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  const accessQuery = query(
    collection(db, 'workspaces', workspaceId, 'access'),
    limit(100)
  );
  unsubs.push(
    onSnapshot(
      accessQuery,
      (snap) => {
        callbacks.onAccessList(snap.docs.map((d) => d.data() as WorkspaceAccess));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/access`);
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  if (isAdminViewer) {
    const invitesQuery = query(
      collection(db, 'workspaces', workspaceId, 'invites'),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        invitesQuery,
        (snap) => {
          callbacks.onInvites(snap.docs.map((d) => d.data() as WorkspaceInvite));
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/invites`);
          } catch (e) {
            callbacks.onError(e as Error);
          }
        }
      )
    );
  } else {
    callbacks.onInvites([]);
  }

  const leadsQuery = query(
    collection(db, 'workspaces', workspaceId, 'leads'),
    orderBy('updatedAt', 'desc'),
    limit(200)
  );
  unsubs.push(
    onSnapshot(
      leadsQuery,
      (snap) => {
        const leadCloudIds = new Set<string>();
        const list: WebLead[] = snap.docs.map((d) => {
          leadCloudIds.add(d.id);
          const data = d.data();
          return {
            id: data.id,
            projectName: data.projectName,
            clientName: data.clientName,
            channel: data.channel,
            budgetJpy: typeof data.budgetJpy === 'number' ? data.budgetJpy : 0,
            status: data.status,
            assigneeId: data.assigneeId || 'reed-mow',
            notes: data.notes || '',
            updatedBy: data.updatedBy,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        callbacks.onLeads(list, leadCloudIds);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/leads`);
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  const logsQuery = query(
    collection(db, 'workspaces', workspaceId, 'auditLogs'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  unsubs.push(
    onSnapshot(
      logsQuery,
      (snap) => {
        callbacks.onAuditLogs(snap.docs.map((d) => d.data() as AuditLog));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/auditLogs`);
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function loadOrgMembersFromCloud(workspaceId: string): Promise<{
  members: OrgMember[];
  cloudIds: Set<string>;
}> {
  const membersQuery = query(
    collection(db, 'workspaces', workspaceId, 'members'),
    orderBy('sortOrder', 'asc'),
    limit(500)
  );
  try {
    const snap = await getDocs(membersQuery);
    const cloudIds = new Set<string>();
    const members: OrgMember[] = snap.docs.map((d) => {
      cloudIds.add(d.id);
      const data = d.data();
      return {
        id: data.id,
        name: data.name,
        title: data.title,
        roleType: data.roleType,
        category: data.category,
        modelOrTool: data.modelOrTool,
        summary: data.summary,
        details: Array.isArray(data.details) ? data.details : [],
        permissions: Array.isArray(data.permissions) ? data.permissions : [],
        reportsTo: data.reportsTo || undefined,
        avatarColor: data.avatarColor || 'bg-slate-800 text-white',
      };
    });
    return { members, cloudIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/members`);
  }
}

async function appendAuditLog(
  workspaceId: string,
  actorUid: string,
  actorName: string,
  action: string,
  targetName: string,
  details: string
): Promise<void> {
  const logId = makeSafeId('log');
  const logRef = doc(db, 'workspaces', workspaceId, 'auditLogs', logId);
  try {
    await setDoc(logRef, {
      id: logId,
      actorUid,
      actorName: (actorName || 'User').slice(0, 100),
      action: action.slice(0, 80),
      targetName: (targetName || 'Workspace').slice(0, 120),
      details: details.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/auditLogs/${logId}`);
  }
}

export async function saveOrgMemberToCloud(
  workspaceId: string,
  member: OrgMember,
  sortOrder: number,
  existsInCloud: boolean,
  actorUid: string,
  actorName: string
): Promise<void> {
  const payload = sanitizeOrgMemberForFirestore(member, sortOrder, actorUid);
  const memberRef = doc(db, 'workspaces', workspaceId, 'members', payload.id);

  try {
    if (existsInCloud) {
      await updateDoc(memberRef, {
        name: payload.name,
        title: payload.title,
        roleType: payload.roleType,
        category: payload.category,
        modelOrTool: payload.modelOrTool,
        summary: payload.summary,
        details: payload.details,
        permissions: payload.permissions,
        reportsTo: payload.reportsTo,
        avatarColor: payload.avatarColor,
        sortOrder: payload.sortOrder,
        updatedBy: payload.updatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(memberRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      existsInCloud ? 'メンバー更新' : 'メンバー追加',
      payload.name,
      `${payload.title} をクラウド保存しました`
    );
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      `workspaces/${workspaceId}/members/${payload.id}`
    );
  }
}

export async function saveAllOrgMembersToCloud(
  workspaceId: string,
  members: OrgMember[],
  existingCloudIds: Set<string>,
  actorUid: string,
  actorName: string
): Promise<void> {
  const batch = writeBatch(db);
  try {
    members.forEach((member, idx) => {
      const payload = sanitizeOrgMemberForFirestore(member, idx, actorUid);
      const ref = doc(db, 'workspaces', workspaceId, 'members', payload.id);
      if (existingCloudIds.has(payload.id)) {
        batch.update(ref, {
          name: payload.name,
          title: payload.title,
          roleType: payload.roleType,
          category: payload.category,
          modelOrTool: payload.modelOrTool,
          summary: payload.summary,
          details: payload.details,
          permissions: payload.permissions,
          reportsTo: payload.reportsTo,
          avatarColor: payload.avatarColor,
          sortOrder: payload.sortOrder,
          updatedBy: payload.updatedBy,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '組織図一括保存',
      `${members.length}名の組織図`,
      `全${members.length}名の組織図データをFirestoreへ保存しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/members`);
  }
}

export async function deleteOrgMemberFromCloud(
  workspaceId: string,
  memberId: string,
  memberName: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'members', memberId);
  try {
    await deleteDoc(ref);
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      'メンバー削除',
      memberName,
      `組織図から ${memberName} を削除しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/members/${memberId}`);
  }
}

export async function saveWebLeadToCloud(
  workspaceId: string,
  lead: WebLead,
  existsInCloud: boolean,
  actorUid: string,
  actorName: string
): Promise<void> {
  const payload = sanitizeWebLeadForFirestore(lead, actorUid);
  const leadRef = doc(db, 'workspaces', workspaceId, 'leads', payload.id);

  try {
    if (existsInCloud) {
      await updateDoc(leadRef, {
        projectName: payload.projectName,
        clientName: payload.clientName,
        channel: payload.channel,
        budgetJpy: payload.budgetJpy,
        status: payload.status,
        assigneeId: payload.assigneeId,
        notes: payload.notes,
        updatedBy: payload.updatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(leadRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      existsInCloud ? 'Web案件更新' : 'Web案件登録',
      payload.clientName,
      `${payload.projectName}（¥${payload.budgetJpy.toLocaleString()}）`
    );
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      `workspaces/${workspaceId}/leads/${payload.id}`
    );
  }
}

export async function saveAllWebLeadsToCloud(
  workspaceId: string,
  leads: WebLead[],
  existingCloudIds: Set<string>,
  actorUid: string,
  actorName: string
): Promise<void> {
  const batch = writeBatch(db);
  try {
    leads.forEach((lead) => {
      const payload = sanitizeWebLeadForFirestore(lead, actorUid);
      const ref = doc(db, 'workspaces', workspaceId, 'leads', payload.id);
      if (existingCloudIds.has(payload.id)) {
        batch.update(ref, {
          projectName: payload.projectName,
          clientName: payload.clientName,
          channel: payload.channel,
          budgetJpy: payload.budgetJpy,
          status: payload.status,
          assigneeId: payload.assigneeId,
          notes: payload.notes,
          updatedBy: payload.updatedBy,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      'Web案件一括保存',
      `${leads.length}件の案件台帳`,
      `全${leads.length}件の医療・福祉Web制作案件をFirestoreへ保存しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/leads`);
  }
}

export async function deleteWebLeadFromCloud(
  workspaceId: string,
  leadId: string,
  clientName: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'leads', leadId);
  try {
    await deleteDoc(ref);
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      'Web案件削除',
      clientName,
      `案件台帳から ${clientName} を削除しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/leads/${leadId}`);
  }
}

// Paid plan flag toggling removed (internal-only app).

export async function updateWorkspaceName(
  workspaceId: string,
  name: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const cleanName = name.trim().slice(0, 120);
  if (!cleanName) return;
  const wsRef = doc(db, 'workspaces', workspaceId);
  try {
    await updateDoc(wsRef, {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '組織名変更',
      cleanName,
      `ワークスペース名を「${cleanName}」へ変更しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}`);
  }
}

export async function updateMemberAccessRole(
  workspaceId: string,
  targetUid: string,
  displayName: string,
  newRole: WorkspaceRole,
  actorUid: string,
  actorName: string
): Promise<void> {
  const accessRef = doc(db, 'workspaces', workspaceId, 'access', targetUid);
  try {
    await updateDoc(accessRef, {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    const userRef = doc(db, 'users', targetUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
    }
    const memRef = doc(db, 'users', targetUid, 'memberships', workspaceId);
    const memSnap = await getDoc(memRef);
    if (memSnap.exists()) {
      await updateDoc(memRef, { role: newRole });
    }
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      'ロール変更',
      displayName,
      `権限を「${newRole}」に変更しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/access/${targetUid}`);
  }
}

export async function adminUpdateUserRole(
  targetUser: UserProfile,
  role: WorkspaceRole,
  actorUid: string,
  actorName: string
): Promise<void> {
  const userRef = doc(db, 'users', targetUser.uid);
  try {
    await updateDoc(userRef, {
      role,
      updatedAt: serverTimestamp(),
    });

    const wsId = targetUser.defaultWorkspaceId;
    if (wsId) {
      const accessRef = doc(db, 'workspaces', wsId, 'access', targetUser.uid);
      const accessSnap = await getDoc(accessRef);
      if (accessSnap.exists()) {
        await updateDoc(accessRef, {
          role,
          updatedAt: serverTimestamp(),
        });
      }
      const memRef = doc(db, 'users', targetUser.uid, 'memberships', wsId);
      const memSnap = await getDoc(memRef);
      if (memSnap.exists()) {
        await updateDoc(memRef, { role });
      }
      await appendAuditLog(
        wsId,
        actorUid,
        actorName,
        '全体ロール更新',
        targetUser.displayName,
        `全体ロールを「${role}」に更新しました`
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function submitSupportTicket(
  category: SupportCategory,
  subject: string,
  message: string,
  user: User
): Promise<{ id: string; ticketNumber: string }> {
  const ticketId = makeSafeId('sup');
  const ticketNumber = buildSupportTicketNumber(new Date(), ticketId.slice(-4)).slice(0, 40);
  const ticketRef = doc(db, 'supportTickets', ticketId);
  const email = (user.email || `${user.uid}@example.com`).slice(0, 200);
  const displayName = (user.displayName || email.split('@')[0] || 'User').slice(0, 120);
  const cleanSubject = (subject.trim() || SUPPORT_SUBJECT_TEMPLATES[category]).slice(0, 140);
  const cleanMessage = message.trim().slice(0, 1000);

  if (!cleanMessage) {
    throw new Error('お問い合わせ・申請内容を入力してください。');
  }

  try {
    await setDoc(ticketRef, {
      id: ticketId,
      ticketNumber,
      uid: user.uid,
      email,
      displayName,
      category,
      subject: cleanSubject,
      message: cleanMessage,
      status: 'received',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ticketId, ticketNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function adminUpdateSupportTicket(
  ticket: SupportTicket,
  status: SupportTicketStatus,
  effectiveDateNote: string,
  replyMessage: string,
  actorUid: string
): Promise<void> {
  const ticketRef = doc(db, 'supportTickets', ticket.id);
  const cleanNote = effectiveDateNote.trim().slice(0, 140);
  const cleanReply = replyMessage.trim().slice(0, 1000);
  const patch: Record<string, unknown> = {
    status,
    effectiveDateNote: cleanNote,
    reviewedBy: actorUid,
    updatedAt: serverTimestamp(),
  };
  if (cleanReply !== (ticket.replyMessage || '')) {
    patch.replyMessage = cleanReply;
    patch.repliedAt = serverTimestamp();
  }
  try {
    await updateDoc(ticketRef, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticket.id}`);
  }
}

// Paid upgrade request approval removed (internal-only app).

export async function removeMemberAccess(
  workspaceId: string,
  targetUid: string,
  displayName: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const accessRef = doc(db, 'workspaces', workspaceId, 'access', targetUid);
  try {
    await deleteDoc(accessRef);
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      'アクセス権削除',
      displayName,
      `ワークスペースから ${displayName} のアクセス権を削除しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/access/${targetUid}`);
  }
}

export async function createWorkspaceInvite(
  workspaceId: string,
  workspaceName: string,
  email: string,
  role: WorkspaceRole,
  actorUid: string,
  actorName: string
): Promise<string> {
  const code = `inv_${Math.random().toString(36).slice(2, 10)}`;
  const inviteRef = doc(db, 'workspaces', workspaceId, 'invites', code);
  const cleanEmail = email.trim().toLowerCase().slice(0, 200);
  try {
    await setDoc(inviteRef, {
      code,
      workspaceId,
      workspaceName: workspaceName.slice(0, 120),
      email: cleanEmail,
      role,
      createdBy: actorUid,
      createdAt: serverTimestamp(),
    });
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '招待発行',
      cleanEmail,
      `ロール「${role}」の招待コード（${code}）を発行しました`
    );
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/invites/${code}`);
  }
}

export async function revokeWorkspaceInvite(
  workspaceId: string,
  inviteCode: string
): Promise<void> {
  const inviteRef = doc(db, 'workspaces', workspaceId, 'invites', inviteCode);
  try {
    await deleteDoc(inviteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/invites/${inviteCode}`);
  }
}

export async function joinWorkspaceWithInvite(
  workspaceId: string,
  inviteCode: string,
  user: User
): Promise<UserMembership> {
  const cleanWsId = workspaceId.trim();
  const cleanCode = inviteCode.trim();
  const inviteRef = doc(db, 'workspaces', cleanWsId, 'invites', cleanCode);

  let inviteData: WorkspaceInvite;
  try {
    const snap = await getDoc(inviteRef);
    if (!snap.exists()) {
      throw new Error('招待コードまたはワークスペースIDが見つかりません。');
    }
    inviteData = snap.data() as WorkspaceInvite;
  } catch (error) {
    if (error instanceof Error && error.message.includes('見つかりません')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `workspaces/${cleanWsId}/invites/${cleanCode}`);
  }

  const email = (user.email || '').toLowerCase();
  if (inviteData.email.toLowerCase() !== email) {
    throw new Error(`この招待は ${inviteData.email} 宛てです。対象メールアドレスでログインしてください。`);
  }

  const displayName = (user.displayName || email.split('@')[0] || 'User').slice(0, 120);

  try {
    await setDoc(doc(db, 'workspaces', cleanWsId, 'access', user.uid), {
      uid: user.uid,
      email,
      displayName,
      role: inviteData.role,
      inviteCode: cleanCode,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', user.uid, 'memberships', cleanWsId), {
      workspaceId: cleanWsId,
      workspaceName: inviteData.workspaceName,
      role: inviteData.role,
      joinedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'users', user.uid), {
      defaultWorkspaceId: cleanWsId,
      updatedAt: serverTimestamp(),
    });

    await deleteDoc(inviteRef);

    return {
      workspaceId: cleanWsId,
      workspaceName: inviteData.workspaceName,
      role: inviteData.role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${cleanWsId}/access/${user.uid}`);
  }
}

export async function createAdditionalWorkspace(
  workspaceName: string,
  user: User
): Promise<UserMembership> {
  const wsId = makeSafeId('ws');
  const cleanName = workspaceName.trim().slice(0, 120) || '新規ワークスペース';
  const email = user.email || `${user.uid}@example.com`;
  const displayName = (user.displayName || email.split('@')[0] || 'User').slice(0, 120);
  const role: WorkspaceRole = 'viewer';

  try {
    await setDoc(doc(db, 'workspaces', wsId), {
      id: wsId,
      name: cleanName,
      ownerId: user.uid,
      planTier: 'internal',
      seatLimit: INTERNAL_SEAT_LIMIT,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'workspaces', wsId, 'access', user.uid), {
      uid: user.uid,
      email,
      displayName,
      role,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', user.uid, 'memberships', wsId), {
      workspaceId: wsId,
      workspaceName: cleanName,
      role,
      joinedAt: serverTimestamp(),
    });

    return {
      workspaceId: wsId,
      workspaceName: cleanName,
      role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsId}`);
  }
}

async function tryAppendAuditLogSafe(
  workspaceId: string,
  actorUid: string,
  actorName: string,
  action: string,
  targetName: string,
  details: string
): Promise<void> {
  // Viewers can submit their own expenses but auditLogs requires canEditWorkspace; skip failures silently.
  try {
    await appendAuditLog(workspaceId, actorUid, actorName, action, targetName, details);
  } catch {
    // Non-fatal for viewers submitting their own receipts
  }
}

export function subscribeWorkspaceExpenses(
  workspaceId: string,
  onExpenses: (expenses: ExpenseRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'expenses'),
    orderBy('updatedAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as ExpenseRecord);
      items.sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || '') || toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onExpenses(items);
    },
    (err) => {
      console.error('subscribeWorkspaceExpenses error:', err);
      if (onError) onError(err);
    }
  );
}

export function subscribeWorkspaceExpenseReports(
  workspaceId: string,
  onReports: (reports: ExpenseReport[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'expenseReports'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onReports(snap.docs.map((d) => d.data() as ExpenseReport));
    },
    (err) => {
      console.error('subscribeWorkspaceExpenseReports error:', err);
      if (onError) onError(err);
    }
  );
}

function stripUndefinedFields<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export async function createExpenseInCloud(
  workspaceId: string,
  expense: ExpenseRecord,
  actorUid: string,
  actorName: string,
  initialStatus: 'draft' | 'submitted'
): Promise<string> {
  const sanitized = sanitizeExpenseForFirestore(
    { ...expense, status: initialStatus, applicantUid: actorUid, applicantName: actorName },
    workspaceId,
    actorUid
  );
  const cleanPayload = stripUndefinedFields({
    ...sanitized,
    applicantUid: actorUid,
    applicantName: actorName.slice(0, 120) || '申請者',
    status: initialStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const ref = doc(db, 'workspaces', workspaceId, 'expenses', sanitized.id);
  try {
    await setDoc(ref, cleanPayload);
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      initialStatus === 'submitted' ? '経費申請提出' : '経費下書き作成',
      sanitized.vendorName,
      `¥${sanitized.totalInclTax.toLocaleString()}（${sanitized.accountCategory}）を${initialStatus === 'submitted' ? '申請' : '下書き保存'}しました`
    );
    return sanitized.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/expenses/${sanitized.id}`);
  }
}

export async function updateExpenseCreatorInCloud(
  workspaceId: string,
  expense: ExpenseRecord,
  actorUid: string,
  actorName: string,
  nextStatus: 'draft' | 'submitted' | 'cancelled'
): Promise<void> {
  const sanitized = sanitizeExpenseForFirestore(
    { ...expense, status: nextStatus },
    workspaceId,
    actorUid
  );
  const ref = doc(db, 'workspaces', workspaceId, 'expenses', sanitized.id);
  const updatePayload = stripUndefinedFields({
    docType: sanitized.docType,
    issueDate: sanitized.issueDate,
    dueDate: sanitized.dueDate,
    vendorName: sanitized.vendorName,
    invoiceNumber: sanitized.invoiceNumber,
    lineItems: sanitized.lineItems,
    subtotalExclTax: sanitized.subtotalExclTax,
    taxAmount: sanitized.taxAmount,
    taxRateType: sanitized.taxRateType,
    subtotal8: sanitized.subtotal8,
    tax8Amount: sanitized.tax8Amount,
    subtotal10: sanitized.subtotal10,
    tax10Amount: sanitized.tax10Amount,
    totalInclTax: sanitized.totalInclTax,
    currency: sanitized.currency,
    paymentMethod: sanitized.paymentMethod,
    paymentStatus: sanitized.paymentStatus,
    accountCategory: sanitized.accountCategory,
    department: sanitized.department,
    project: sanitized.project,
    summary: sanitized.summary,
    status: nextStatus,
    extractionSource: sanitized.extractionSource,
    imageHash: sanitized.imageHash,
    imageFileName: sanitized.imageFileName,
    imageSizeBytes: sanitized.imageSizeBytes,
    confidenceFlags: sanitized.confidenceFlags,
    validationWarnings: sanitized.validationWarnings,
    duplicateOfId: sanitized.duplicateOfId,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(ref, updatePayload);
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      nextStatus === 'submitted' ? '経費再申請/提出' : nextStatus === 'cancelled' ? '経費申請取消' : '経費下書き更新',
      sanitized.vendorName,
      `¥${sanitized.totalInclTax.toLocaleString()} を「${nextStatus}」に更新しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/expenses/${sanitized.id}`);
  }
}

export async function cancelSubmittedExpenseInCloud(
  workspaceId: string,
  expenseId: string,
  vendorName: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenses', expenseId);
  try {
    await updateDoc(ref, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      '経費申請取消',
      vendorName.slice(0, 120) || expenseId,
      '申請中の経費精算を本人が取り消しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/expenses/${expenseId}`);
  }
}

export async function reviewExpenseInCloud(
  workspaceId: string,
  expenseId: string,
  vendorName: string,
  totalInclTax: number,
  decision: 'approved' | 'rejected',
  actorUid: string,
  actorName: string,
  rejectionReason?: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenses', expenseId);
  const cleanName = (actorName || '管理者').slice(0, 120);
  try {
    if (decision === 'rejected') {
      const reason = (rejectionReason || '').trim().slice(0, 300);
      if (!reason) throw new Error('差戻し理由を入力してください。');
      await updateDoc(ref, {
        status: 'rejected',
        approvedBy: actorUid,
        approvedByName: cleanName,
        approvedAt: serverTimestamp(),
        rejectionReason: reason,
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog(
        workspaceId,
        actorUid,
        cleanName,
        '経費差戻し',
        vendorName.slice(0, 120) || expenseId,
        `¥${totalInclTax.toLocaleString()} を差戻し（理由: ${reason.slice(0, 120)}）`
      );
    } else {
      await updateDoc(ref, {
        status: 'approved',
        approvedBy: actorUid,
        approvedByName: cleanName,
        approvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog(
        workspaceId,
        actorUid,
        cleanName,
        '経費承認',
        vendorName.slice(0, 120) || expenseId,
        `¥${totalInclTax.toLocaleString()} を承認しました`
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('差戻し理由')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/expenses/${expenseId}`);
  }
}

export async function markExpensePaidInCloud(
  workspaceId: string,
  expenseId: string,
  vendorName: string,
  totalInclTax: number,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenses', expenseId);
  const cleanName = (actorName || '管理者').slice(0, 120);
  try {
    await updateDoc(ref, {
      status: 'paid',
      paymentStatus: 'paid',
      paidBy: actorUid,
      paidAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      workspaceId,
      actorUid,
      cleanName,
      '経費支払済登録',
      vendorName.slice(0, 120) || expenseId,
      `¥${totalInclTax.toLocaleString()} を支払済として記録しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/expenses/${expenseId}`);
  }
}

export async function saveExpenseReportToCloud(
  workspaceId: string,
  report: ExpenseReport,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenseReports', report.id);
  const cleanPayload = stripUndefinedFields({
    ...report,
    workspaceId,
    title: report.title.trim().slice(0, 140) || '経費精算実績報告書',
    autoSummary: report.autoSummary.slice(0, 3000),
    manualNotes: report.manualNotes.slice(0, 1500),
    createdBy: actorUid,
    createdByName: (actorName || '作成者').slice(0, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, cleanPayload);
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '実績報告書保存',
      report.title.slice(0, 120),
      `${report.periodStart}〜${report.periodEnd} / ${report.expenseCount}件 / ¥${report.totalInclTax.toLocaleString()}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/expenseReports/${report.id}`);
  }
}

export async function updateExpenseReportNotesInCloud(
  workspaceId: string,
  reportId: string,
  title: string,
  autoSummary: string,
  manualNotes: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenseReports', reportId);
  try {
    await updateDoc(ref, {
      title: title.trim().slice(0, 140) || '経費精算実績報告書',
      autoSummary: autoSummary.slice(0, 3000),
      manualNotes: manualNotes.slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '実績報告書更新',
      title.slice(0, 120),
      '実績報告書のタイトル・要約・所見を更新しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/expenseReports/${reportId}`);
  }
}

export async function deleteExpenseReportInCloud(
  workspaceId: string,
  reportId: string,
  title: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'expenseReports', reportId);
  try {
    await deleteDoc(ref);
    await appendAuditLog(
      workspaceId,
      actorUid,
      actorName,
      '実績報告書削除',
      title.slice(0, 120),
      '保存済みの実績報告書を削除しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/expenseReports/${reportId}`);
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

// --- User Tab Preferences ---
export async function saveUserTabPreferencesInCloud(
  uid: string,
  tabOrder: string[],
  tabPinned: boolean
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const cleanOrder = tabOrder
    .filter((t) => typeof t === 'string' && t.length > 0 && t.length <= 40)
    .slice(0, 25);
  try {
    await updateDoc(userRef, {
      tabOrder: cleanOrder,
      tabPinned: Boolean(tabPinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- Approval Documents & Chunks ---
export function subscribeWorkspaceApprovalDocuments(
  workspaceId: string,
  actorUid: string,
  isWorkspaceAdmin: boolean,
  onDocs: (docs: ApprovalDocument[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const colRef = collection(db, 'workspaces', workspaceId, 'approvalDocuments');

  if (isWorkspaceAdmin) {
    const q = query(colRef, orderBy('updatedAt', 'desc'), limit(120));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as ApprovalDocument)
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        onDocs(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/approvalDocuments`);
        } catch (e) {
          onError(e as Error);
        }
      }
    );
  }

  let asApplicant: ApprovalDocument[] = [];
  let asApprover: ApprovalDocument[] = [];

  const emitMerged = () => {
    const map = new Map<string, ApprovalDocument>();
    for (const d of [...asApplicant, ...asApprover]) {
      map.set(d.id, d);
    }
    const merged = Array.from(map.values()).sort(
      (a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt)
    );
    onDocs(merged);
  };

  const unsub1 = onSnapshot(
    query(colRef, where('applicantUid', '==', actorUid), limit(80)),
    (snap) => {
      asApplicant = snap.docs.map((d) => d.data() as ApprovalDocument);
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/approvalDocuments`);
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  const unsub2 = onSnapshot(
    query(colRef, where('approverUid', '==', actorUid), limit(80)),
    (snap) => {
      asApprover = snap.docs.map((d) => d.data() as ApprovalDocument);
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/approvalDocuments`);
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export async function fetchDocumentImageChunks(
  workspaceId: string,
  docId: string
): Promise<DocumentImageChunk[]> {
  const chunksCol = collection(db, 'workspaces', workspaceId, 'approvalDocuments', docId, 'imageChunks');
  try {
    const snap = await getDocs(query(chunksCol, limit(30)));
    return snap.docs.map((d) => d.data() as DocumentImageChunk);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/approvalDocuments/${docId}/imageChunks`);
  }
}

export async function createOrUpdateApprovalDocumentWithChunks(params: {
  workspaceId: string;
  doc: ApprovalDocument;
  isNew: boolean;
  targetStatus: 'draft' | 'submitted';
  chunksToWrite: DocumentImageChunk[];
  removedAttachmentIds: string[];
  actorUid: string;
  actorName: string;
  existingHistory?: DocumentHistoryEntry[];
}): Promise<void> {
  const {
    workspaceId,
    doc: docItem,
    isNew,
    targetStatus,
    chunksToWrite,
    removedAttachmentIds,
    actorUid,
    actorName,
    existingHistory,
  } = params;

  const nowIso = new Date().toISOString();
  let nextHistory = existingHistory || [];
  if (isNew) {
    nextHistory = appendDocumentHistory([], {
      action: 'created',
      actorUid,
      actorName,
      at: nowIso,
    });
  }
  if (targetStatus === 'submitted') {
    nextHistory = appendDocumentHistory(nextHistory, {
      action: !isNew && docItem.status === 'returned' ? 'resubmitted' : 'submitted',
      actorUid,
      actorName,
      at: nowIso,
    });
  }

  const docRef = doc(db, 'workspaces', workspaceId, 'approvalDocuments', docItem.id);
  const payload = stripUndefinedDeep({
    ...docItem,
    workspaceId,
    status: targetStatus,
    applicantUid: docItem.applicantUid || actorUid,
    applicantName: (docItem.applicantName || actorName || '申請者').slice(0, 120),
    title: docItem.title.trim().slice(0, 160) || '無題書類',
    issuerOrRecipient: docItem.issuerOrRecipient.trim().slice(0, 140) || '未入力',
    summary: (docItem.summary || '').slice(0, 1000),
    history: nextHistory,
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  });

  try {
    const batch = writeBatch(db);
    if (isNew) {
      batch.set(docRef, payload);
    } else {
      batch.update(docRef, payload as Record<string, unknown>);
    }

    if (!isNew && removedAttachmentIds.length > 0) {
      const chunksCol = collection(db, 'workspaces', workspaceId, 'approvalDocuments', docItem.id, 'imageChunks');
      const existingSnap = await getDocs(query(chunksCol, limit(30)));
      existingSnap.docs.forEach((d) => {
        const chunkData = d.data() as DocumentImageChunk;
        if (removedAttachmentIds.includes(chunkData.attachmentId)) {
          batch.delete(d.ref);
        }
      });
    }

    chunksToWrite.forEach((chunk) => {
      const chunkRef = doc(
        db,
        'workspaces',
        workspaceId,
        'approvalDocuments',
        docItem.id,
        'imageChunks',
        chunk.id
      );
      batch.set(chunkRef, {
        ...chunk,
        documentId: docItem.id,
      });
    });

    await batch.commit();

    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      targetStatus === 'submitted' ? '書類承認申請' : '書類下書き保存',
      docItem.title.slice(0, 120),
      `${docItem.docType} / ${docItem.attachments.length}枚添付`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/approvalDocuments/${docItem.id}`);
  }
}

export async function cancelApprovalDocumentInCloud(
  workspaceId: string,
  docItem: ApprovalDocument,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'approvalDocuments', docItem.id);
  const nextHistory = appendDocumentHistory(docItem.history || [], {
    action: 'cancelled',
    actorUid,
    actorName,
    at: new Date().toISOString(),
  });
  try {
    await updateDoc(ref, {
      status: 'cancelled',
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      '書類申請取消',
      docItem.title.slice(0, 120),
      '申請者が書類申請を取り消しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/approvalDocuments/${docItem.id}`);
  }
}

export async function decideApprovalDocumentInCloud(
  workspaceId: string,
  docItem: ApprovalDocument,
  decision: 'approved' | 'returned' | 'rejected',
  reason: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'approvalDocuments', docItem.id);
  const cleanName = (actorName || '承認者').slice(0, 120);
  const cleanReason = reason.trim().slice(0, 300);
  if ((decision === 'returned' || decision === 'rejected') && !cleanReason) {
    throw new Error('差戻し・却下の理由を入力してください。');
  }
  const nextHistory = appendDocumentHistory(docItem.history || [], {
    action: decision,
    actorUid,
    actorName: cleanName,
    ...(cleanReason ? { reason: cleanReason } : {}),
    at: new Date().toISOString(),
  });
  const patch: Record<string, unknown> = {
    status: decision,
    decidedBy: actorUid,
    decidedByName: cleanName,
    decidedAt: serverTimestamp(),
    history: nextHistory,
    updatedAt: serverTimestamp(),
  };
  if (cleanReason) {
    patch.decisionReason = cleanReason;
  }
  try {
    await updateDoc(ref, patch);
    await appendAuditLog(
      workspaceId,
      actorUid,
      cleanName,
      decision === 'approved' ? '書類承認' : decision === 'returned' ? '書類差戻し' : '書類却下',
      docItem.title.slice(0, 120),
      cleanReason ? `理由: ${cleanReason.slice(0, 120)}` : '書類を承認しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/approvalDocuments/${docItem.id}`);
  }
}

export async function linkApprovalDocumentExpenseInCloud(
  workspaceId: string,
  sourceDoc: ApprovalDocument,
  expenseId: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'approvalDocuments', sourceDoc.id);
  const nextHistory = appendDocumentHistory(sourceDoc.history || [], {
    action: 'linked_expense',
    actorUid,
    actorName,
    reason: `経費ID: ${expenseId}`,
    at: new Date().toISOString(),
  });
  try {
    await updateDoc(ref, {
      linkedExpenseId: expenseId,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/approvalDocuments/${sourceDoc.id}`);
  }
}

// --- Tax Accounting Journals & Paytner Factoring ---
export function subscribeWorkspaceJournals(
  workspaceId: string,
  onJournals: (entries: JournalEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'journalEntries'),
    orderBy('updatedAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as JournalEntry)
        .sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || ''));
      onJournals(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveJournalEntryToCloud(
  workspaceId: string,
  entry: JournalEntry,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'journalEntries', entry.id);
  const payload = stripUndefinedDeep({
    ...entry,
    workspaceId,
    createdByUid: entry.createdByUid || actorUid,
    createdByName: (entry.createdByName || actorName).slice(0, 120),
    updatedAt: serverTimestamp(),
    createdAt: entry.createdAt || serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/journalEntries/${entry.id}`);
  }
}

export async function deleteJournalEntryFromCloud(
  workspaceId: string,
  entryId: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'journalEntries', entryId);
  try {
    await deleteDoc(ref);
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      '仕訳削除',
      entryId,
      '会計仕訳を削除しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/journalEntries/${entryId}`);
  }
}

export function subscribeWorkspaceFactoringRecords(
  workspaceId: string,
  onRecords: (records: FactoringRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'factoringRecords'),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onRecords(snap.docs.map((d) => d.data() as FactoringRecord));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveFactoringRecordToCloud(
  workspaceId: string,
  record: FactoringRecord,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'factoringRecords', record.id);
  const payload = stripUndefinedDeep({
    ...record,
    workspaceId,
    updatedByUid: actorUid,
    updatedByName: (actorName || '担当者').slice(0, 120),
    updatedAt: serverTimestamp(),
    createdAt: record.createdAt || serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/factoringRecords/${record.id}`);
  }
}

// --- Custom No-Code Ledgers (kintone-style) ---
export function subscribeWorkspaceLedgerApps(
  workspaceId: string,
  onApps: (apps: LedgerApp[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'ledgerApps'),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onApps(snap.docs.map((d) => d.data() as LedgerApp));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveLedgerAppToCloud(
  workspaceId: string,
  app: LedgerApp,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'ledgerApps', app.id);
  const payload = stripUndefinedDeep({
    ...app,
    workspaceId,
    createdByUid: app.createdByUid || actorUid,
    createdByName: (app.createdByName || actorName).slice(0, 120),
    updatedAt: serverTimestamp(),
    createdAt: app.createdAt || serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/ledgerApps/${app.id}`);
  }
}

export async function deleteLedgerAppFromCloud(
  workspaceId: string,
  appId: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'ledgerApps', appId);
  try {
    await deleteDoc(ref);
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      '台帳削除',
      appId,
      '台帳定義を削除しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/ledgerApps/${appId}`);
  }
}

export function subscribeWorkspaceLedgerRecords(
  workspaceId: string,
  onRecords: (records: LedgerRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'ledgerRecords'),
    orderBy('updatedAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      onRecords(snap.docs.map((d) => d.data() as LedgerRecord));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveLedgerRecordToCloud(
  workspaceId: string,
  record: LedgerRecord,
  actorUid: string,
  actorName: string,
  historyEntry?: LedgerHistoryEntry
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'ledgerRecords', record.id);
  const payload = stripUndefinedDeep({
    ...record,
    workspaceId,
    createdByUid: record.createdByUid || actorUid,
    createdByName: (record.createdByName || actorName).slice(0, 120),
    updatedAt: serverTimestamp(),
    createdAt: record.createdAt || serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
    if (historyEntry) {
      const hRef = doc(db, 'workspaces', workspaceId, 'ledgerHistory', historyEntry.id);
      await setDoc(
        hRef,
        stripUndefinedDeep({
          ...historyEntry,
          workspaceId,
          createdAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/ledgerRecords/${record.id}`);
  }
}

export async function deleteLedgerRecordFromCloud(
  workspaceId: string,
  _appId: string,
  recordId: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'ledgerRecords', recordId);
  try {
    await deleteDoc(ref);
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      '台帳レコード削除',
      recordId,
      '台帳レコードを削除しました'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/ledgerRecords/${recordId}`);
  }
}

export async function saveLedgerCommentToCloud(
  workspaceId: string,
  comment: LedgerComment
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'ledgerComments', comment.id);
  try {
    await setDoc(
      ref,
      stripUndefinedDeep({
        ...comment,
        workspaceId,
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/ledgerComments/${comment.id}`);
  }
}

export function subscribeWorkspaceKintoneConfig(
  workspaceId: string,
  onConfig: (config: KintoneSyncConfig | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const ref = doc(db, 'workspaces', workspaceId, 'settings', 'kintoneSync');
  return onSnapshot(
    ref,
    (snap) => {
      onConfig(snap.exists() ? (snap.data() as KintoneSyncConfig) : null);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveKintoneConfigToCloud(
  workspaceId: string,
  config: KintoneSyncConfig,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'settings', 'kintoneSync');
  try {
    // Only non-secret metadata persisted; API tokens/credentials are never stored in Firestore.
    await setDoc(ref, {
      enabled: Boolean(config.enabled),
      subdomain: (config.subdomain || '').trim().slice(0, 80),
      appId: (config.appId || '').trim().slice(0, 32),
      hasApiToken: false,
      updatedAt: serverTimestamp(),
    });
    await tryAppendAuditLogSafe(
      workspaceId,
      actorUid,
      actorName,
      'kintone公式連携設定',
      config.subdomain || 'kintone',
      `公式API連携メタ情報（appId=${config.appId || '未設定'}）を更新しました`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/settings/kintoneSync`);
  }
}

// --- Attendance Management (Zero Cloud Face Storage) ---
export function subscribeWorkspaceAttendance(
  workspaceId: string,
  actorUid: string,
  isWorkspaceAdmin: boolean,
  onRecords: (records: AttendanceRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'workspaces', workspaceId, 'attendanceRecords');
  const q = isWorkspaceAdmin
    ? query(colRef, orderBy('createdAt', 'desc'), limit(200))
    : query(colRef, where('userUid', '==', actorUid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as AttendanceRecord)
        .sort((a, b) => b.punchTime.localeCompare(a.punchTime));
      onRecords(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createAttendancePunchInCloud(
  workspaceId: string,
  record: AttendanceRecord,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'attendanceRecords', record.id);
  // Enforce self-only punching & strip any prohibited fields
  const cleanPayload = stripUndefinedDeep({
    id: record.id,
    workspaceId,
    userUid: actorUid,
    userName: (record.userName || actorName || '担当者').slice(0, 120),
    userEmail: record.userEmail ? record.userEmail.slice(0, 200) : undefined,
    punchType: record.punchType,
    punchTime: record.punchTime,
    punchDate: record.punchDate,
    authMethod: record.authMethod,
    note: record.note ? record.note.slice(0, 200) : undefined,
    locationConsent: Boolean(record.locationConsent),
    latitude: record.locationConsent ? record.latitude : undefined,
    longitude: record.locationConsent ? record.longitude : undefined,
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/attendanceRecords/${record.id}`);
  }
}

export function subscribeWorkspaceAttendanceCorrections(
  workspaceId: string,
  actorUid: string,
  isWorkspaceAdmin: boolean,
  onRequests: (reqs: AttendanceCorrectionRequest[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'workspaces', workspaceId, 'attendanceCorrections');
  const q = isWorkspaceAdmin
    ? query(colRef, orderBy('createdAt', 'desc'), limit(100))
    : query(colRef, where('userUid', '==', actorUid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as AttendanceCorrectionRequest)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onRequests(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function submitAttendanceCorrectionInCloud(
  workspaceId: string,
  request: AttendanceCorrectionRequest,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'attendanceCorrections', request.id);
  const payload = stripUndefinedDeep({
    id: request.id,
    workspaceId,
    userUid: actorUid,
    userName: (request.userName || actorName || '担当者').slice(0, 120),
    targetDate: request.targetDate,
    proposedPunchType: request.proposedPunchType,
    proposedTime: request.proposedTime,
    reason: request.reason.trim().slice(0, 300),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/attendanceCorrections/${request.id}`);
  }
}

export async function decideAttendanceCorrectionInCloud(
  workspaceId: string,
  requestId: string,
  decision: 'approved' | 'rejected',
  reason: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const ref = doc(db, 'workspaces', workspaceId, 'attendanceCorrections', requestId);
  const cleanName = (actorName || '管理者').slice(0, 120);
  const cleanReason = reason.trim().slice(0, 300);
  if (!cleanReason) {
    throw new Error('承認・却下の理由を入力してください。');
  }
  try {
    await updateDoc(ref, {
      status: decision,
      decidedByUid: actorUid,
      decidedByName: cleanName,
      decisionReason: cleanReason,
      decidedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      workspaceId,
      actorUid,
      cleanName,
      decision === 'approved' ? '打刻修正承認' : '打刻修正却下',
      requestId,
      cleanReason.slice(0, 120)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/attendanceCorrections/${requestId}`);
  }
}

