import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { OrgChartGrid } from './components/OrgChartGrid';
import { MemberModal } from './components/MemberModal';
import { GateSimulator } from './components/GateSimulator';
import { AiAssistantChat } from './components/AiAssistantChat';
import { AgentDelegationPanel } from './components/AgentDelegationPanel';
import { OfficeAutomationRoadmap } from './components/OfficeAutomationRoadmap';
import { LiveOperationsMonitor } from './components/LiveOperationsMonitor';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { CloudAccessPanel } from './components/CloudAccessPanel';
import { WebDesignPipelinePanel } from './components/WebDesignPipelinePanel';
import { VideoStudioPanel } from './components/VideoStudioPanel';
import { OnboardingGuideSection } from './components/OnboardingGuideSection';
import { ExpenseSettlementPanel } from './components/ExpenseSettlementPanel';
import { DocumentApprovalPanel } from './components/DocumentApprovalPanel';
import { ReorderableTabBar, type TabItemDefinition } from './components/ReorderableTabBar';
import { AttendancePanel } from './components/AttendancePanel';
import { TaxAccountingPanel } from './components/TaxAccountingPanel';
import { CustomLedgerPanel } from './components/CustomLedgerPanel';
import { WorkflowTemplatesModal } from './components/WorkflowTemplatesModal';
import { LegalSupportModal, type LegalTab } from './components/LegalSupportModal';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ORG_METADATA, ORG_MEMBERS, type OrgMember } from './data/orgChartData';
import { normalizeBrandText, normalizeOrgMembersForDisplay } from './utils/brand';
import { auth } from './lib/firebase';
import {
  adminUpdateSupportTicket,
  adminUpdateUserRole,
  cancelApprovalDocumentInCloud,
  cancelSubmittedExpenseInCloud,
  createAdditionalWorkspace,
  createAttendancePunchInCloud,
  createExpenseInCloud,
  createOrUpdateApprovalDocumentWithChunks,
  createWorkspaceInvite,
  decideApprovalDocumentInCloud,
  decideAttendanceCorrectionInCloud,
  deleteExpenseReportInCloud,
  deleteJournalEntryFromCloud,
  deleteLedgerAppFromCloud,
  deleteLedgerRecordFromCloud,
  deleteOrgMemberFromCloud,
  deleteWebLeadFromCloud,
  ensureUserWorkspaceBootstrap,
  fetchDocumentImageChunks,
  fetchUserProfileFromServer,
  joinWorkspaceWithInvite,
  linkApprovalDocumentExpenseInCloud,
  loadOrgMembersFromCloud,
  markExpensePaidInCloud,
  removeMemberAccess,
  reviewExpenseInCloud,
  revokeWorkspaceInvite,
  saveAllOrgMembersToCloud,
  saveAllWebLeadsToCloud,
  saveExpenseReportToCloud,
  saveFactoringRecordToCloud,
  saveJournalEntryToCloud,
  saveKintoneConfigToCloud,
  saveLedgerAppToCloud,
  saveLedgerCommentToCloud,
  saveLedgerRecordToCloud,
  saveOrgMemberToCloud,
  saveUserTabPreferencesInCloud,
  saveWebLeadToCloud,
  submitAttendanceCorrectionInCloud,
  submitSupportTicket,
  subscribeAdminDirectory,
  subscribeMySupportTickets,
  subscribeUserProfile,
  subscribeWorkspaceApprovalDocuments,
  subscribeWorkspaceAttendance,
  subscribeWorkspaceAttendanceCorrections,
  subscribeWorkspaceExpenseReports,
  subscribeWorkspaceExpenses,
  subscribeWorkspaceFactoringRecords,
  subscribeWorkspaceJournals,
  subscribeWorkspaceKintoneConfig,
  subscribeWorkspaceLedgerApps,
  subscribeWorkspaceLedgerRecords,
  subscribeWorkspaceState,
  updateExpenseCreatorInCloud,
  updateExpenseReportNotesInCloud,
  updateMemberAccessRole,
  updateWorkspaceName,
} from './lib/firestoreSync';
import type {
  ApprovalDocument,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AuditLog,
  DocumentImageChunk,
  ExpenseRecord,
  ExpenseReport,
  FactoringRecord,
  JournalEntry,
  KintoneSyncConfig,
  LedgerApp,
  LedgerHistoryEntry,
  LedgerRecord,
  SupportTicket,
  UserMembership,
  UserProfile,
  WebLead,
  Workspace,
  WorkspaceAccess,
  WorkspaceInvite,
  WorkspaceRole,
} from './types/cloud';
import {
  canAddOrgNode,
  canRolePerform,
  formatAccountRoleSummary,
  getRoleLabel,
  INTERNAL_MODE_LABEL,
  INTERNAL_SEAT_LIMIT,
  resolveEffectiveRole,
} from './utils/billing';
import {
  appendDocumentHistory,
  buildExpensePrefillFromDocument,
  countInboxPending,
  makeDocumentId,
} from './utils/documentApproval';
import { INITIAL_MEDICAL_WELFARE_LEADS } from './utils/leads';
import {
  type ActiveTab,
  DEFAULT_TAB_ORDER,
  loadLocalTabPreferences,
  moveTabItem,
  reconcileTabOrder,
  saveLocalTabPreferences,
} from './utils/tabOrder';
import { WORKFLOW_TEMPLATES, type WorkflowTemplateType } from './utils/workflowTemplates';
import {
  Users,
  ShieldCheck,
  FileText,
  FileCheck2,
  Bot,
  Sparkles,
  Building2,
  Send,
  Globe,
  Workflow,
  Eye,
  Cloud,
  LogIn,
  BriefcaseBusiness,
  Clapperboard,
  ReceiptJapaneseYen,
  Menu,
  X,
  Clock,
  ClipboardCheck,
  Calculator,
  Database,
  Plus,
} from 'lucide-react';

const LOCAL_LEADS_STORAGE_KEY = 'assie_web_leads_v1';
const LOCAL_EXPENSES_STORAGE_KEY = 'assie_expenses_local_v1';
const LOCAL_EXPENSE_REPORTS_STORAGE_KEY = 'assie_expense_reports_local_v1';
const LOCAL_ATTENDANCE_STORAGE_KEY = 'assie_attendance_local_v1';
const LOCAL_CORRECTIONS_STORAGE_KEY = 'assie_attendance_corrections_local_v1';
const LOCAL_JOURNALS_STORAGE_KEY = 'assie_journals_local_v1';
const LOCAL_FACTORING_STORAGE_KEY = 'assie_factoring_local_v1';
const LOCAL_LEDGER_APPS_STORAGE_KEY = 'assie_ledger_apps_local_v1';
const LOCAL_LEDGER_RECORDS_STORAGE_KEY = 'assie_ledger_records_local_v1';
const LOCAL_KINTONE_CONFIG_KEY = 'assie_kintone_config_local_v1';

function loadLocalJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function loadLocalLeads(): WebLead[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADS_STORAGE_KEY);
    if (!raw) return INITIAL_MEDICAL_WELFARE_LEADS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_MEDICAL_WELFARE_LEADS;
  } catch {
    return INITIAL_MEDICAL_WELFARE_LEADS;
  }
}

function AppShell() {
  const [selectedMember, setSelectedMember] = useState<OrgMember | null>(null);
  const [isCreatingMember, setIsCreatingMember] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('documents');
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);

  // Preserved local org members & Web design leads (never overwritten destructively)
  const [members, setMembers] = useState<OrgMember[]>(ORG_MEMBERS);
  const [leads, setLeads] = useState<WebLead[]>(() => loadLocalLeads());
  const [localExpenses, setLocalExpenses] = useState<ExpenseRecord[]>(() =>
    loadLocalJsonArray<ExpenseRecord>(LOCAL_EXPENSES_STORAGE_KEY)
  );
  const [localExpenseReports, setLocalExpenseReports] = useState<ExpenseReport[]>(() =>
    loadLocalJsonArray<ExpenseReport>(LOCAL_EXPENSE_REPORTS_STORAGE_KEY)
  );
  // In-memory local preview state for Approval Documents (no localStorage base64 bloat, never touches Firestore)
  const [localApprovalDocs, setLocalApprovalDocs] = useState<ApprovalDocument[]>([]);
  const [localDocChunks, setLocalDocChunks] = useState<Record<string, DocumentImageChunk[]>>({});
  const [localPreviewActor, setLocalPreviewActor] = useState<'applicant' | 'approver'>('applicant');
  const [prefillExpenseDraft, setPrefillExpenseDraft] = useState<{
    docId: string;
    draft: Partial<ExpenseRecord>;
  } | null>(null);

  // Tab reorder & pin preferences
  const [tabOrder, setTabOrder] = useState<ActiveTab[]>(() => loadLocalTabPreferences().tabOrder);
  const [isTabPinned, setIsTabPinned] = useState<boolean>(() => loadLocalTabPreferences().tabPinned);
  const [isWorkflowModalOpen, setIsWorkflowModalOpen] = useState(false);

  // Local preview states for Attendance, Journals, Factoring, and No-Code Ledgers
  const [localAttendanceRecords, setLocalAttendanceRecords] = useState<AttendanceRecord[]>(() =>
    loadLocalJsonArray<AttendanceRecord>(LOCAL_ATTENDANCE_STORAGE_KEY)
  );
  const [localAttendanceCorrections, setLocalAttendanceCorrections] = useState<
    AttendanceCorrectionRequest[]
  >(() => loadLocalJsonArray<AttendanceCorrectionRequest>(LOCAL_CORRECTIONS_STORAGE_KEY));
  const [localJournals, setLocalJournals] = useState<JournalEntry[]>(() =>
    loadLocalJsonArray<JournalEntry>(LOCAL_JOURNALS_STORAGE_KEY)
  );
  const [localFactoringRecords, setLocalFactoringRecords] = useState<FactoringRecord[]>(() =>
    loadLocalJsonArray<FactoringRecord>(LOCAL_FACTORING_STORAGE_KEY)
  );
  const [localLedgerApps, setLocalLedgerApps] = useState<LedgerApp[]>(() =>
    loadLocalJsonArray<LedgerApp>(LOCAL_LEDGER_APPS_STORAGE_KEY)
  );
  const [localLedgerRecords, setLocalLedgerRecords] = useState<LedgerRecord[]>(() =>
    loadLocalJsonArray<LedgerRecord>(LOCAL_LEDGER_RECORDS_STORAGE_KEY)
  );
  const [localKintoneConfig, setLocalKintoneConfig] = useState<KintoneSyncConfig | null>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_KINTONE_CONFIG_KEY);
      return raw ? (JSON.parse(raw) as KintoneSyncConfig) : null;
    } catch {
      return null;
    }
  });

  // Firebase Auth & Firestore Cloud State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [cloudIds, setCloudIds] = useState<Set<string>>(new Set());
  const [leadCloudIds, setLeadCloudIds] = useState<Set<string>>(new Set());
  const [cloudExpenses, setCloudExpenses] = useState<ExpenseRecord[]>([]);
  const [cloudExpenseReports, setCloudExpenseReports] = useState<ExpenseReport[]>([]);
  const [cloudApprovalDocs, setCloudApprovalDocs] = useState<ApprovalDocument[]>([]);
  const [cloudAttendanceRecords, setCloudAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [cloudAttendanceCorrections, setCloudAttendanceCorrections] = useState<
    AttendanceCorrectionRequest[]
  >([]);
  const [cloudJournals, setCloudJournals] = useState<JournalEntry[]>([]);
  const [cloudFactoringRecords, setCloudFactoringRecords] = useState<FactoringRecord[]>([]);
  const [cloudLedgerApps, setCloudLedgerApps] = useState<LedgerApp[]>([]);
  const [cloudLedgerRecords, setCloudLedgerRecords] = useState<LedgerRecord[]>([]);
  const [cloudKintoneConfig, setCloudKintoneConfig] = useState<KintoneSyncConfig | null>(null);
  const [accessList, setAccessList] = useState<WorkspaceAccess[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [mySupportTickets, setMySupportTickets] = useState<SupportTicket[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminSupportTickets, setAdminSupportTickets] = useState<SupportTicket[]>([]);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [allowLocalVerify, setAllowLocalVerify] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as ActiveTab | null;
    if (tabParam && DEFAULT_TAB_ORDER.includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (params.get('autostart') === '1') {
      setActiveTab('org-chart');
    }
  }, []);

  useEffect(() => {
    if (!userProfile) return;
    if (Array.isArray(userProfile.tabOrder) && userProfile.tabOrder.length > 0) {
      const reconciled = reconcileTabOrder(userProfile.tabOrder);
      setTabOrder(reconciled);
      if (typeof userProfile.tabPinned === 'boolean') {
        setIsTabPinned(userProfile.tabPinned);
        saveLocalTabPreferences({ tabOrder: reconciled, tabPinned: userProfile.tabPinned });
      }
    } else if (typeof userProfile.tabPinned === 'boolean') {
      setIsTabPinned(userProfile.tabPinned);
    }
  }, [userProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LEADS_STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage quota errors
    }
  }, [leads]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_EXPENSES_STORAGE_KEY, JSON.stringify(localExpenses));
    } catch {
      // Ignore storage quota errors
    }
  }, [localExpenses]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_EXPENSE_REPORTS_STORAGE_KEY, JSON.stringify(localExpenseReports));
    } catch {
      // Ignore storage quota errors
    }
  }, [localExpenseReports]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ATTENDANCE_STORAGE_KEY, JSON.stringify(localAttendanceRecords));
      localStorage.setItem(LOCAL_CORRECTIONS_STORAGE_KEY, JSON.stringify(localAttendanceCorrections));
      localStorage.setItem(LOCAL_JOURNALS_STORAGE_KEY, JSON.stringify(localJournals));
      localStorage.setItem(LOCAL_FACTORING_STORAGE_KEY, JSON.stringify(localFactoringRecords));
      localStorage.setItem(LOCAL_LEDGER_APPS_STORAGE_KEY, JSON.stringify(localLedgerApps));
      localStorage.setItem(LOCAL_LEDGER_RECORDS_STORAGE_KEY, JSON.stringify(localLedgerRecords));
      if (localKintoneConfig) {
        localStorage.setItem(LOCAL_KINTONE_CONFIG_KEY, JSON.stringify(localKintoneConfig));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [
    localAttendanceRecords,
    localAttendanceCorrections,
    localJournals,
    localFactoringRecords,
    localLedgerApps,
    localLedgerRecords,
    localKintoneConfig,
  ]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
        setMemberships([]);
        setActiveWorkspaceId('');
        setWorkspace(null);
        setCloudIds(new Set());
        setLeadCloudIds(new Set());
        setCloudExpenses([]);
        setCloudExpenseReports([]);
        setCloudApprovalDocs([]);
        setCloudAttendanceRecords([]);
        setCloudAttendanceCorrections([]);
        setCloudJournals([]);
        setCloudFactoringRecords([]);
        setCloudLedgerApps([]);
        setCloudLedgerRecords([]);
        setCloudKintoneConfig(null);
        setAccessList([]);
        setInvites([]);
        setAuditLogs([]);
        setMySupportTickets([]);
        setAdminUsers([]);
        setAdminSupportTickets([]);
        setMembers(ORG_MEMBERS);
        setLeads(loadLocalLeads());
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let cancelled = false;
    setCloudError(null);

    ensureUserWorkspaceBootstrap(user)
      .then(({ memberships: loadedMemberships, activeWorkspaceId: defaultWsId }) => {
        if (cancelled) return;
        setMemberships(loadedMemberships);
        setActiveWorkspaceId((prev) => prev || defaultWsId);
      })
      .catch((err) => {
        if (cancelled) return;
        setCloudError(err instanceof Error ? err.message : 'ワークスペースの初期化に失敗しました。');
      });

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (profile) => {
        if (!cancelled) setUserProfile(profile);
      },
      (err) => {
        if (!cancelled) setCloudError(err.message);
      }
    );

    const unsubMyTickets = subscribeMySupportTickets(
      user.uid,
      (tickets) => {
        if (!cancelled) setMySupportTickets(tickets);
      },
      (err) => {
        if (!cancelled) setCloudError(err.message);
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubMyTickets();
    };
  }, [authReady, user]);

  const accessRecord = user ? accessList.find((a) => a.uid === user.uid) : undefined;
  const memRecord = user ? memberships.find((m) => m.workspaceId === activeWorkspaceId) : undefined;
  const workspaceRole: WorkspaceRole = !user
    ? 'viewer'
    : accessRecord?.role || memRecord?.role || 'viewer';
  const currentRole: WorkspaceRole = !user
    ? 'viewer'
    : resolveEffectiveRole(userProfile?.role, workspaceRole);

  const isGlobalAdmin = Boolean(
    user && user.emailVerified && userProfile?.role === 'admin'
  );

  const isWorkspaceAdmin = Boolean(
    user &&
      user.emailVerified &&
      (userProfile?.role === 'admin' || accessRecord?.role === 'admin')
  );

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !isGlobalAdmin) {
      setAdminUsers([]);
      setAdminSupportTickets([]);
      return;
    }

    const unsub = subscribeAdminDirectory(
      (users) => setAdminUsers(users),
      (tickets) => setAdminSupportTickets(tickets),
      (err) => setCloudError(err.message)
    );
    return unsub;
  }, [authReady, user, isGlobalAdmin]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeWorkspaceId) return;

    const unsub = subscribeWorkspaceState(activeWorkspaceId, isWorkspaceAdmin, {
      onWorkspace: (ws) => {
        setWorkspace(ws);
      },
      onMembers: (cloudMembers, ids) => {
        setCloudIds(ids);
        if (cloudMembers.length > 0) {
          setMembers(normalizeOrgMembersForDisplay(cloudMembers));
        }
      },
      onLeads: (cloudLeads, ids) => {
        setLeadCloudIds(ids);
        if (cloudLeads.length > 0) {
          setLeads(cloudLeads);
        }
      },
      onAccessList: (list) => setAccessList(list),
      onInvites: (list) => setInvites(list),
      onAuditLogs: (list) => setAuditLogs(list),
      onError: (err) => setCloudError(err.message),
    });

    return unsub;
  }, [authReady, user, activeWorkspaceId, isWorkspaceAdmin]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeWorkspaceId) {
      setCloudExpenses([]);
      setCloudExpenseReports([]);
      setCloudApprovalDocs([]);
      setCloudAttendanceRecords([]);
      setCloudAttendanceCorrections([]);
      setCloudJournals([]);
      setCloudFactoringRecords([]);
      setCloudLedgerApps([]);
      setCloudLedgerRecords([]);
      setCloudKintoneConfig(null);
      return;
    }

    const unsubExpenses = subscribeWorkspaceExpenses(
      activeWorkspaceId,
      (items) => setCloudExpenses(items),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubReports = subscribeWorkspaceExpenseReports(
      activeWorkspaceId,
      (reports) => setCloudExpenseReports(reports),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubDocs = subscribeWorkspaceApprovalDocuments(
      activeWorkspaceId,
      user.uid,
      isWorkspaceAdmin,
      (docs) => setCloudApprovalDocs(docs),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubAttendance = subscribeWorkspaceAttendance(
      activeWorkspaceId,
      user.uid,
      isWorkspaceAdmin,
      (recs) => setCloudAttendanceRecords(recs),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubCorrections = subscribeWorkspaceAttendanceCorrections(
      activeWorkspaceId,
      user.uid,
      isWorkspaceAdmin,
      (reqs) => setCloudAttendanceCorrections(reqs),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubJournals = subscribeWorkspaceJournals(
      activeWorkspaceId,
      (entries) => setCloudJournals(entries),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubFactoring = subscribeWorkspaceFactoringRecords(
      activeWorkspaceId,
      (recs) => setCloudFactoringRecords(recs),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubLedgerApps = subscribeWorkspaceLedgerApps(
      activeWorkspaceId,
      (apps) => setCloudLedgerApps(apps),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubLedgerRecords = subscribeWorkspaceLedgerRecords(
      activeWorkspaceId,
      (recs) => setCloudLedgerRecords(recs),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    const unsubKintone = subscribeWorkspaceKintoneConfig(
      activeWorkspaceId,
      (cfg) => setCloudKintoneConfig(cfg),
      (err) => {
        if (err instanceof Error) setCloudError(err.message);
      }
    );

    return () => {
      unsubExpenses();
      unsubReports();
      unsubDocs();
      unsubAttendance();
      unsubCorrections();
      unsubJournals();
      unsubFactoring();
      unsubLedgerApps();
      unsubLedgerRecords();
      unsubKintone();
    };
  }, [authReady, user, activeWorkspaceId, isWorkspaceAdmin]);

  const seatLimit = Math.max(INTERNAL_SEAT_LIMIT, workspace?.seatLimit || INTERNAL_SEAT_LIMIT);
  const canEdit = user
    ? Boolean(user.emailVerified && canRolePerform(currentRole, 'edit_org'))
    : allowLocalVerify;

  const actorName = user?.displayName || user?.email || 'あっしぃ ,';

  const handleSaveMember = async (updatedMember: OrgMember, isNew: boolean) => {
    setCloudError(null);
    setCloudMessage(null);

    if (isNew) {
      const check = canAddOrgNode(members.length, seatLimit);
      if (!check.allowed) {
        throw new Error(check.reason || 'メンバー上限に達しています。');
      }
    }

    const nextMembers = isNew
      ? [...members, updatedMember]
      : members.map((m) => (m.id === updatedMember.id ? updatedMember : m));

    setMembers(nextMembers);

    if (user && user.emailVerified && activeWorkspaceId) {
      setIsSavingCloud(true);
      try {
        const sortOrder = nextMembers.findIndex((m) => m.id === updatedMember.id);
        await saveOrgMemberToCloud(
          activeWorkspaceId,
          updatedMember,
          sortOrder >= 0 ? sortOrder : nextMembers.length,
          cloudIds.has(updatedMember.id),
          user.uid,
          actorName
        );
        setCloudMessage(`「${updatedMember.name}」をFirestoreへ保存しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleDeleteMember = async (target: OrgMember) => {
    if (target.id === 'assie') return;
    setCloudError(null);
    setCloudMessage(null);
    setMembers((prev) => prev.filter((m) => m.id !== target.id));

    if (user && user.emailVerified && activeWorkspaceId && cloudIds.has(target.id)) {
      setIsSavingCloud(true);
      try {
        await deleteOrgMemberFromCloud(
          activeWorkspaceId,
          target.id,
          target.name,
          user.uid,
          actorName
        );
        setCloudMessage(`「${target.name}」をFirestoreから削除しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleSaveOrgToCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      await saveAllOrgMembersToCloud(
        activeWorkspaceId,
        members,
        cloudIds,
        user.uid,
        actorName
      );
      setCloudMessage(`全${members.length}名の組織図データをFirestoreへ保存しました。`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'クラウド保存に失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleReloadOrgFromCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      const { members: loadedMembers, cloudIds: ids } =
        await loadOrgMembersFromCloud(activeWorkspaceId);
      setCloudIds(ids);
      if (loadedMembers.length > 0) {
        setMembers(normalizeOrgMembersForDisplay(loadedMembers));
        setCloudMessage(`Firestoreから${loadedMembers.length}名の組織図データを読み込みました。`);
      } else {
        setCloudMessage('Firestoreにまだ保存データがないため、初期10名を表示しています。');
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'クラウド読み込みに失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleRequestAddMember = () => {
    const check = canAddOrgNode(members.length, seatLimit);
    if (!check.allowed) {
      setCloudError(check.reason || 'メンバー上限に達しています。');
      setActiveTab('cloud');
      return;
    }
    setSelectedMember(null);
    setIsCreatingMember(true);
  };

  const handleSaveLead = async (updatedLead: WebLead, isNew: boolean) => {
    setCloudError(null);
    setCloudMessage(null);
    setLeads((prev) =>
      isNew ? [updatedLead, ...prev] : prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
    );

    if (user && user.emailVerified && activeWorkspaceId) {
      setIsSavingCloud(true);
      try {
        await saveWebLeadToCloud(
          activeWorkspaceId,
          updatedLead,
          leadCloudIds.has(updatedLead.id),
          user.uid,
          actorName
        );
        setCloudMessage(`Web案件「${updatedLead.clientName}」をFirestoreへ保存しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleDeleteLead = async (target: WebLead) => {
    setCloudError(null);
    setCloudMessage(null);
    setLeads((prev) => prev.filter((l) => l.id !== target.id));

    if (user && user.emailVerified && activeWorkspaceId && leadCloudIds.has(target.id)) {
      setIsSavingCloud(true);
      try {
        await deleteWebLeadFromCloud(
          activeWorkspaceId,
          target.id,
          target.clientName,
          user.uid,
          actorName
        );
        setCloudMessage(`Web案件「${target.clientName}」をFirestoreから削除しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleSaveAllLeadsToCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      await saveAllWebLeadsToCloud(
        activeWorkspaceId,
        leads,
        leadCloudIds,
        user.uid,
        actorName
      );
      setCloudMessage(`全${leads.length}件の医療・福祉Web案件をFirestoreへ保存しました。`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Web案件のクラウド保存に失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const isExpenseCloudConnected = Boolean(user && user.emailVerified && activeWorkspaceId);
  const displayedExpenses = isExpenseCloudConnected ? cloudExpenses : localExpenses;
  const displayedExpenseReports = isExpenseCloudConnected ? cloudExpenseReports : localExpenseReports;
  const displayedApprovalDocs = isExpenseCloudConnected ? cloudApprovalDocs : localApprovalDocs;
  const displayedAttendance = isExpenseCloudConnected ? cloudAttendanceRecords : localAttendanceRecords;
  const displayedCorrections = isExpenseCloudConnected
    ? cloudAttendanceCorrections
    : localAttendanceCorrections;
  const displayedJournals = isExpenseCloudConnected ? cloudJournals : localJournals;
  const displayedFactoring = isExpenseCloudConnected ? cloudFactoringRecords : localFactoringRecords;
  const displayedLedgerApps = isExpenseCloudConnected ? cloudLedgerApps : localLedgerApps;
  const displayedLedgerRecords = isExpenseCloudConnected ? cloudLedgerRecords : localLedgerRecords;
  const displayedKintoneConfig = isExpenseCloudConnected ? cloudKintoneConfig : localKintoneConfig;

  const docActorUid =
    isExpenseCloudConnected && user
      ? user.uid
      : localPreviewActor === 'approver'
        ? 'local_reviewer'
        : 'local_applicant';
  const docActorName =
    isExpenseCloudConnected && user
      ? actorName
      : localPreviewActor === 'approver'
        ? '山田 太郎（承認者・プレビュー）'
        : 'あっしぃ（申請者・プレビュー）';

  const pendingDocCount = countInboxPending(
    displayedApprovalDocs,
    docActorUid,
    isExpenseCloudConnected ? isWorkspaceAdmin : true
  );

  const navTabDefinitions: Record<ActiveTab, TabItemDefinition> = {
    documents: { id: 'documents', label: '書類添付・承認', shortLabel: '書類承認', icon: FileCheck2, badge: pendingDocCount },
    monitor: { id: 'monitor', label: '稼働モニター', shortLabel: '稼働', icon: Eye },
    attendance: { id: 'attendance', label: '出退勤', shortLabel: '出退勤', icon: Clock },
    workflow: { id: 'workflow', label: '申請・承認（楽々風）', shortLabel: '申請', icon: ClipboardCheck },
    accounting: { id: 'accounting', label: '決算・申告・資金', shortLabel: '決算', icon: Calculator },
    ledger: { id: 'ledger', label: '台帳（キントーン風）', shortLabel: '台帳', icon: Database },
    'org-chart': { id: 'org-chart', label: '組織図', shortLabel: '組織図', icon: Users },
    leads: { id: 'leads', label: 'Web案件・医療福祉', shortLabel: 'Web案件', icon: BriefcaseBusiness },
    expenses: { id: 'expenses', label: '経費精算・実績報告', shortLabel: '経費精算', icon: ReceiptJapaneseYen },
    automation: { id: 'automation', label: '運用ロードマップ', shortLabel: '運用', icon: Workflow },
    video: { id: 'video', label: '動画・操作説明', shortLabel: '動画', icon: Clapperboard },
    delegate: { id: 'delegate', label: 'AIタスク指示', shortLabel: '指示', icon: Send },
    gates: { id: 'gates', label: '二段の鍵', shortLabel: '鍵', icon: ShieldCheck },
    assistant: { id: 'assistant', label: 'Jennifer相談室', shortLabel: '相談室', icon: Bot },
    cloud: { id: 'cloud', label: 'クラウド・権限', shortLabel: '権限', icon: Cloud },
  };

  const orderedNavTabs: TabItemDefinition[] = reconcileTabOrder(tabOrder).map(
    (id) => navTabDefinitions[id]
  );

  const persistTabPreferences = (nextOrder: ActiveTab[], nextPinned: boolean) => {
    saveLocalTabPreferences({ tabOrder: nextOrder, tabPinned: nextPinned });
    if (isExpenseCloudConnected && user) {
      void saveUserTabPreferencesInCloud(user.uid, nextOrder, nextPinned).catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'タブ設定の保存に失敗しました。');
      });
    }
  };

  const handleToggleTabPin = () => {
    const nextPinned = !isTabPinned;
    setIsTabPinned(nextPinned);
    persistTabPreferences(tabOrder, nextPinned);
  };

  const handleMoveTab = (fromIndex: number, toIndex: number) => {
    if (isTabPinned) return;
    const nextOrder = moveTabItem(reconcileTabOrder(tabOrder), fromIndex, toIndex);
    setTabOrder(nextOrder);
    persistTabPreferences(nextOrder, isTabPinned);
  };

  const handleResetTabOrder = () => {
    if (isTabPinned) return;
    const reset = [...DEFAULT_TAB_ORDER];
    setTabOrder(reset);
    persistTabPreferences(reset, isTabPinned);
  };

  const isAppUnlocked = Boolean(user || allowLocalVerify);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-x-clip">
      {/* Compact Internal-Use Notice Bar */}
      <div className="no-print bg-emerald-800 text-white px-3 py-1 text-[11px] font-semibold text-center flex items-center justify-center gap-1.5">
        <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
        <span className="truncate">{INTERNAL_MODE_LABEL} ・ Spark無料枠運用中（課金機能なし）</span>
      </div>
      {!user && allowLocalVerify && (
        <div className="no-print bg-amber-100 border-b border-amber-300 text-amber-950 px-3 py-1.5 text-[11px] font-semibold flex flex-wrap items-center justify-center gap-2">
          <span>ローカル検証モード（実データ非接続）</span>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="underline font-bold cursor-pointer"
          >
            ログイン
          </button>
          <button
            type="button"
            onClick={() => setAllowLocalVerify(false)}
            className="px-2 py-0.5 rounded bg-amber-200 hover:bg-amber-300 text-amber-950 cursor-pointer"
          >
            ゲートへ戻る
          </button>
        </div>
      )}

      {/* Compact Header (Non-sticky so ReorderableTabBar can cleanly pin at top-0 on scroll) */}
      <header className="no-print bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-5 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2 sm:gap-2.5 min-w-0">
            <div
              aria-label="拠点アイコン"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white text-xs sm:text-sm shrink-0 mt-0.5 sm:mt-0"
            >
              🏢
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-bold font-display tracking-tight text-slate-900 leading-[1.22]">
                <span className="block text-[12px] min-[390px]:text-[13px] sm:text-[15px] truncate">
                  ［ assie, Productions - Fukuoka . ］
                </span>
                <span className="block text-[12px] sm:text-[13px] text-slate-800 whitespace-nowrap">
                  統括センター
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-500 mt-1">
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold shrink-0">
                  福岡拠点
                </span>
                <span className="whitespace-nowrap">Office Org Chart</span>
                <span aria-hidden="true">•</span>
                <a
                  href={ORG_METADATA.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3 h-3" /> fukuoka.website
                </a>
              </div>
            </div>
          </div>

          {/* Right compact actions */}
          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => (user ? setActiveTab('cloud') : setIsAuthModalOpen(true))}
              className="min-h-[38px] sm:min-h-[32px] flex items-center gap-1 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold text-[11px] hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? <Cloud className="w-3.5 h-3.5 text-emerald-600" /> : <LogIn className="w-3.5 h-3.5 text-indigo-600" />}
              <span className="max-w-[140px] sm:max-w-none truncate">
                {user
                  ? formatAccountRoleSummary(userProfile?.role, workspaceRole)
                  : 'ログイン'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsDocModalOpen(true)}
              aria-label="仕様書を表示"
              className="min-h-[38px] sm:min-h-[32px] flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 text-white font-semibold text-[11px] hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">仕様書</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Reorderable & Pinnable Tab Bar (Shown on both PC & mobile, with 左端「タブ固定」button) */}
      {isAppUnlocked && (
        <div className="no-print">
          <ReorderableTabBar
            tabs={orderedNavTabs}
            activeTab={activeTab}
            isPinned={isTabPinned}
            onTabSelect={(tabId) => setActiveTab(tabId)}
            onTogglePin={handleToggleTabPin}
            onMoveTab={handleMoveTab}
            onResetOrder={handleResetTabOrder}
          />
        </div>
      )}

      {/* Main Content Area */}
      <main className={`max-w-[1440px] mx-auto px-3 sm:px-5 py-3 sm:py-4 flex-1 w-full space-y-4 ${isAppUnlocked ? 'pb-20 md:pb-6' : 'pb-6'}`}>
        {!authReady ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-600">
            認証状態を確認しています...
          </div>
        ) : !isAppUnlocked ? (
          <section className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 mt-4 sm:mt-8">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{INTERNAL_MODE_LABEL}（有料プラン廃止済）</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900">
                社内メンバー専用ログインゲート
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                実データ（書類承認・組織図・Web案件・経費精算・監査ログ）は未ログイン状態では表示されません。メール確認済みの社内アカウントでログインしてください。
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1 leading-snug">
              <p className="font-bold text-slate-900">ご利用ルール</p>
              <p>• 外部販売・有料プラン・課金機能は廃止済です。</p>
              <p>• 新規アカウントは全体ロール「閲覧者（viewer）」で開始します。</p>
              <p>• Firebase Spark無料範囲内のみで運用します。</p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                社内アカウントでログイン
              </button>
              <button
                type="button"
                onClick={() => setAllowLocalVerify(true)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-bold hover:bg-amber-100 cursor-pointer"
              >
                ローカル検証モードで開く（実データ非接続）
              </button>
            </div>
          </section>
        ) : (
        <>
        {activeTab === 'documents' && (
          <DocumentApprovalPanel
            documents={displayedApprovalDocs}
            expenses={displayedExpenses}
            accessList={accessList}
            workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
            actorUid={docActorUid}
            actorName={docActorName}
            globalRole={isExpenseCloudConnected ? userProfile?.role : 'admin'}
            workspaceRole={isExpenseCloudConnected ? workspaceRole : 'admin'}
            isLocalPreview={!isExpenseCloudConnected}
            localPreviewActor={localPreviewActor}
            onSwitchLocalPreviewActor={setLocalPreviewActor}
            onFetchChunks={async (docId) => {
              if (isExpenseCloudConnected) {
                return fetchDocumentImageChunks(activeWorkspaceId, docId);
              }
              return localDocChunks[docId] || [];
            }}
            onSaveDocument={async ({
              doc: docItem,
              isNew,
              targetStatus,
              chunksToWrite,
              removedAttachmentIds,
              existingHistory,
            }) => {
              if (isExpenseCloudConnected && user) {
                await createOrUpdateApprovalDocumentWithChunks({
                  workspaceId: activeWorkspaceId,
                  doc: docItem,
                  isNew,
                  targetStatus,
                  chunksToWrite,
                  removedAttachmentIds,
                  actorUid: user.uid,
                  actorName,
                  existingHistory,
                });
              } else {
                const nowIso = new Date().toISOString();
                let nextHistory = existingHistory || [];
                if (isNew) {
                  nextHistory = appendDocumentHistory([], {
                    action: 'created',
                    actorUid: docActorUid,
                    actorName: docActorName,
                    at: nowIso,
                  });
                }
                if (targetStatus === 'submitted') {
                  nextHistory = appendDocumentHistory(nextHistory, {
                    action: !isNew && docItem.status === 'returned' ? 'resubmitted' : 'submitted',
                    actorUid: docActorUid,
                    actorName: docActorName,
                    at: nowIso,
                  });
                }
                const saved: ApprovalDocument = {
                  ...docItem,
                  status: targetStatus,
                  applicantUid: docActorUid,
                  applicantName: docActorName,
                  history: nextHistory,
                  createdAt: isNew ? nowIso : docItem.createdAt,
                  updatedAt: nowIso,
                };
                setLocalApprovalDocs((prev) =>
                  isNew ? [saved, ...prev] : prev.map((d) => (d.id === saved.id ? saved : d))
                );
                setLocalDocChunks((prev) => {
                  const existing = (prev[docItem.id] || []).filter(
                    (c) => !removedAttachmentIds.includes(c.attachmentId)
                  );
                  return {
                    ...prev,
                    [docItem.id]: [...existing, ...chunksToWrite],
                  };
                });
              }
            }}
            onCancelDocument={async (docItem) => {
              if (isExpenseCloudConnected && user) {
                await cancelApprovalDocumentInCloud(activeWorkspaceId, docItem, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalApprovalDocs((prev) =>
                  prev.map((d) =>
                    d.id === docItem.id
                      ? {
                          ...d,
                          status: 'cancelled',
                          history: appendDocumentHistory(d.history || [], {
                            action: 'cancelled',
                            actorUid: docActorUid,
                            actorName: docActorName,
                            at: nowIso,
                          }),
                          updatedAt: nowIso,
                        }
                      : d
                  )
                );
              }
            }}
            onDecideDocument={async (docItem, decision, reason) => {
              if (isExpenseCloudConnected && user) {
                await decideApprovalDocumentInCloud(
                  activeWorkspaceId,
                  docItem,
                  decision,
                  reason,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalApprovalDocs((prev) =>
                  prev.map((d) =>
                    d.id === docItem.id
                      ? {
                          ...d,
                          status: decision,
                          decisionReason: reason || undefined,
                          decidedBy: docActorUid,
                          decidedByName: docActorName,
                          decidedAt: nowIso,
                          history: appendDocumentHistory(d.history || [], {
                            action: decision,
                            actorUid: docActorUid,
                            actorName: docActorName,
                            reason: reason || undefined,
                            at: nowIso,
                          }),
                          updatedAt: nowIso,
                        }
                      : d
                  )
                );
              }
            }}
            onHandOffToExpense={(docItem) => {
              const draft = buildExpensePrefillFromDocument(docItem, docActorUid, docActorName);
              setPrefillExpenseDraft({ docId: docItem.id, draft });
              setActiveTab('expenses');
            }}
          />
        )}
        {activeTab === 'monitor' && (
          <LiveOperationsMonitor
            leads={leads}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'attendance' && (
          <AttendancePanel
            attendanceRecords={displayedAttendance}
            correctionRequests={displayedCorrections}
            workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
            actorUid={docActorUid}
            actorName={docActorName}
            actorEmail={user?.email || undefined}
            globalRole={isExpenseCloudConnected ? userProfile?.role : 'admin'}
            workspaceRole={isExpenseCloudConnected ? workspaceRole : 'admin'}
            isLocalPreview={!isExpenseCloudConnected}
            onPunch={async (record) => {
              if (isExpenseCloudConnected && user) {
                await createAttendancePunchInCloud(activeWorkspaceId, record, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalAttendanceRecords((prev) => [{ ...record, createdAt: nowIso }, ...prev]);
              }
            }}
            onSubmitCorrection={async (req) => {
              if (isExpenseCloudConnected && user) {
                await submitAttendanceCorrectionInCloud(activeWorkspaceId, req, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalAttendanceCorrections((prev) => [
                  { ...req, createdAt: nowIso, updatedAt: nowIso },
                  ...prev,
                ]);
              }
            }}
            onDecideCorrection={async (requestId, decision, reason) => {
              if (isExpenseCloudConnected && user) {
                await decideAttendanceCorrectionInCloud(
                  activeWorkspaceId,
                  requestId,
                  decision,
                  reason,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalAttendanceCorrections((prev) =>
                  prev.map((r) =>
                    r.id === requestId
                      ? {
                          ...r,
                          status: decision,
                          decidedByUid: docActorUid,
                          decidedByName: docActorName,
                          decisionReason: reason,
                          decidedAt: nowIso,
                          updatedAt: nowIso,
                        }
                      : r
                  )
                );
              }
            }}
          />
        )}
        {activeTab === 'workflow' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                    社内申請・承認ワークフロー（Firebase Spark無料）
                  </span>
                  <h2 className="text-lg font-bold font-display text-slate-900">
                    各種申請テンプレート（楽々風・社内専用）
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    経費精算・交通費（定期控除/ICカードCSV）・出張・稟議購入・休暇申請を作成し、書類承認へ連携します。有料契約・外部API課金はゼロです。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWorkflowModalOpen(true)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-emerald-400" />
                  <span>新規申請を作成</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {(Object.keys(WORKFLOW_TEMPLATES) as WorkflowTemplateType[]).map((key) => {
                  const def = WORKFLOW_TEMPLATES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setIsWorkflowModalOpen(true)}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-400 text-left space-y-1 transition-all cursor-pointer"
                    >
                      <span className="text-xs font-bold text-slate-900 block">{def.title}</span>
                      <span className="text-[10px] text-slate-500 block line-clamp-2">
                        {def.description}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-600">
                  送信済みの申請は「書類添付・承認」タブで承認ステータス・領収書添付・履歴を確認できます。
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('documents')}
                  className="text-indigo-600 font-bold hover:underline cursor-pointer"
                >
                  書類添付・承認タブを開く →
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'accounting' && (
          <TaxAccountingPanel
            journalEntries={displayedJournals}
            factoringRecords={displayedFactoring}
            documents={displayedApprovalDocs}
            expenses={displayedExpenses}
            workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
            actorUid={docActorUid}
            actorName={docActorName}
            globalRole={isExpenseCloudConnected ? userProfile?.role : 'admin'}
            workspaceRole={isExpenseCloudConnected ? workspaceRole : 'admin'}
            isLocalPreview={!isExpenseCloudConnected}
            onSaveJournalEntry={async (entry) => {
              if (isExpenseCloudConnected && user) {
                await saveJournalEntryToCloud(activeWorkspaceId, entry, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalJournals((prev) => {
                  const exists = prev.some((j) => j.id === entry.id);
                  return exists
                    ? prev.map((j) => (j.id === entry.id ? { ...entry, updatedAt: nowIso } : j))
                    : [{ ...entry, createdAt: nowIso, updatedAt: nowIso }, ...prev];
                });
              }
            }}
            onDeleteJournalEntry={async (entryId) => {
              if (isExpenseCloudConnected && user) {
                await deleteJournalEntryFromCloud(activeWorkspaceId, entryId, user.uid, actorName);
              } else {
                setLocalJournals((prev) => prev.filter((j) => j.id !== entryId));
              }
            }}
            onSaveFactoringRecord={async (rec) => {
              if (isExpenseCloudConnected && user) {
                await saveFactoringRecordToCloud(activeWorkspaceId, rec, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalFactoringRecords((prev) => {
                  const exists = prev.some((f) => f.id === rec.id);
                  return exists
                    ? prev.map((f) => (f.id === rec.id ? { ...rec, updatedAt: nowIso } : f))
                    : [{ ...rec, createdAt: nowIso, updatedAt: nowIso }, ...prev];
                });
              }
            }}
          />
        )}
        {activeTab === 'ledger' && (
          <CustomLedgerPanel
            apps={displayedLedgerApps}
            records={displayedLedgerRecords}
            documents={displayedApprovalDocs}
            expenses={displayedExpenses}
            leads={leads}
            attendanceRecords={displayedAttendance}
            kintoneConfig={displayedKintoneConfig}
            workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
            actorUid={docActorUid}
            actorName={docActorName}
            globalRole={isExpenseCloudConnected ? userProfile?.role : 'admin'}
            workspaceRole={isExpenseCloudConnected ? workspaceRole : 'admin'}
            isLocalPreview={!isExpenseCloudConnected}
            onSaveApp={async (app) => {
              if (isExpenseCloudConnected && user) {
                await saveLedgerAppToCloud(activeWorkspaceId, app, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalLedgerApps((prev) => {
                  const exists = prev.some((a) => a.id === app.id);
                  return exists
                    ? prev.map((a) => (a.id === app.id ? { ...app, updatedAt: nowIso } : a))
                    : [{ ...app, createdAt: nowIso, updatedAt: nowIso }, ...prev];
                });
              }
            }}
            onDeleteApp={async (appId) => {
              if (isExpenseCloudConnected && user) {
                await deleteLedgerAppFromCloud(activeWorkspaceId, appId, user.uid, actorName);
              } else {
                setLocalLedgerApps((prev) => prev.filter((a) => a.id !== appId));
              }
            }}
            onSaveRecord={async (rec, historyEntry?: LedgerHistoryEntry) => {
              if (isExpenseCloudConnected && user) {
                await saveLedgerRecordToCloud(
                  activeWorkspaceId,
                  rec,
                  user.uid,
                  actorName,
                  historyEntry
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalLedgerRecords((prev) => {
                  const exists = prev.some((r) => r.id === rec.id);
                  return exists
                    ? prev.map((r) => (r.id === rec.id ? { ...rec, updatedAt: nowIso } : r))
                    : [{ ...rec, createdAt: nowIso, updatedAt: nowIso }, ...prev];
                });
              }
            }}
            onDeleteRecord={async (appId, recordId) => {
              if (isExpenseCloudConnected && user) {
                await deleteLedgerRecordFromCloud(
                  activeWorkspaceId,
                  appId,
                  recordId,
                  user.uid,
                  actorName
                );
              } else {
                setLocalLedgerRecords((prev) => prev.filter((r) => r.id !== recordId));
              }
            }}
            onAddComment={async (_appId, comment) => {
              if (isExpenseCloudConnected) {
                await saveLedgerCommentToCloud(activeWorkspaceId, comment);
              }
            }}
            onSaveKintoneConfig={async (cfg) => {
              if (isExpenseCloudConnected && user) {
                await saveKintoneConfigToCloud(activeWorkspaceId, cfg, user.uid, actorName);
              } else {
                setLocalKintoneConfig({ ...cfg, updatedAt: new Date().toISOString() });
              }
            }}
          />
        )}
        {activeTab === 'automation' && <OfficeAutomationRoadmap />}
        {activeTab === 'org-chart' && (
          <OrgChartGrid
            members={members}
            canEdit={canEdit}
            isSignedIn={Boolean(user && user.emailVerified)}
            isSavingCloud={isSavingCloud}
            cloudMemberCount={cloudIds.size}
            seatLimit={seatLimit}
            onSelectMember={(m) => {
              setIsCreatingMember(false);
              setSelectedMember(m);
            }}
            onRequestAddMember={handleRequestAddMember}
            onSaveToCloud={handleSaveOrgToCloud}
          />
        )}
        {activeTab === 'leads' && (
          <WebDesignPipelinePanel
            leads={leads}
            members={members}
            canEdit={canEdit}
            isSignedIn={Boolean(user && user.emailVerified)}
            isSavingCloud={isSavingCloud}
            cloudLeadCount={leadCloudIds.size}
            onSaveLead={handleSaveLead}
            onDeleteLead={handleDeleteLead}
            onSaveAllLeadsToCloud={handleSaveAllLeadsToCloud}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}
        {activeTab === 'expenses' && (
          <ExpenseSettlementPanel
            expenses={displayedExpenses}
            savedReports={displayedExpenseReports}
            workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
            actorUid={isExpenseCloudConnected && user ? user.uid : 'local_user'}
            actorName={actorName}
            globalRole={userProfile?.role}
            workspaceRole={user ? workspaceRole : undefined}
            isLocalPreview={!isExpenseCloudConnected}
            onCreateExpense={async (expense, initialStatus) => {
              if (isExpenseCloudConnected && user) {
                await createExpenseInCloud(
                  activeWorkspaceId,
                  expense,
                  user.uid,
                  actorName,
                  initialStatus
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenses((prev) => [
                  { ...expense, status: initialStatus, createdAt: nowIso, updatedAt: nowIso },
                  ...prev,
                ]);
              }
            }}
            onUpdateExpense={async (expense, nextStatus) => {
              if (isExpenseCloudConnected && user) {
                await updateExpenseCreatorInCloud(
                  activeWorkspaceId,
                  expense,
                  user.uid,
                  actorName,
                  nextStatus
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenses((prev) =>
                  prev.map((item) =>
                    item.id === expense.id
                      ? { ...expense, status: nextStatus, updatedAt: nowIso }
                      : item
                  )
                );
              }
            }}
            onCancelSubmitted={async (expenseId, vendorName) => {
              if (isExpenseCloudConnected && user) {
                await cancelSubmittedExpenseInCloud(
                  activeWorkspaceId,
                  expenseId,
                  vendorName,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenses((prev) =>
                  prev.map((item) =>
                    item.id === expenseId
                      ? { ...item, status: 'cancelled', updatedAt: nowIso }
                      : item
                  )
                );
              }
            }}
            onReviewExpense={async (
              expenseId,
              vendorName,
              totalInclTax,
              decision,
              rejectionReason
            ) => {
              if (isExpenseCloudConnected && user) {
                await reviewExpenseInCloud(
                  activeWorkspaceId,
                  expenseId,
                  vendorName,
                  totalInclTax,
                  decision,
                  user.uid,
                  actorName,
                  rejectionReason
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenses((prev) =>
                  prev.map((item) =>
                    item.id === expenseId
                      ? {
                          ...item,
                          status: decision,
                          approvedBy: 'local_user',
                          approvedByName: actorName,
                          approvedAt: nowIso,
                          rejectionReason: decision === 'rejected' ? rejectionReason : item.rejectionReason,
                          updatedAt: nowIso,
                        }
                      : item
                  )
                );
              }
            }}
            onMarkPaid={async (expenseId, vendorName, totalInclTax) => {
              if (isExpenseCloudConnected && user) {
                await markExpensePaidInCloud(
                  activeWorkspaceId,
                  expenseId,
                  vendorName,
                  totalInclTax,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenses((prev) =>
                  prev.map((item) =>
                    item.id === expenseId
                      ? {
                          ...item,
                          status: 'paid',
                          paymentStatus: 'paid',
                          paidBy: 'local_user',
                          paidAt: nowIso,
                          updatedAt: nowIso,
                        }
                      : item
                  )
                );
              }
            }}
            onSaveReport={async (report) => {
              if (isExpenseCloudConnected && user) {
                await saveExpenseReportToCloud(activeWorkspaceId, report, user.uid, actorName);
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenseReports((prev) => [
                  { ...report, createdAt: nowIso, updatedAt: nowIso },
                  ...prev,
                ]);
              }
            }}
            onUpdateReportNotes={async (reportId, title, autoSummary, manualNotes) => {
              if (isExpenseCloudConnected && user) {
                await updateExpenseReportNotesInCloud(
                  activeWorkspaceId,
                  reportId,
                  title,
                  autoSummary,
                  manualNotes,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalExpenseReports((prev) =>
                  prev.map((rep) =>
                    rep.id === reportId
                      ? { ...rep, title, autoSummary, manualNotes, updatedAt: nowIso }
                      : rep
                  )
                );
              }
            }}
            onDeleteReport={async (reportId, title) => {
              if (isExpenseCloudConnected && user) {
                await deleteExpenseReportInCloud(
                  activeWorkspaceId,
                  reportId,
                  title,
                  user.uid,
                  actorName
                );
              } else {
                setLocalExpenseReports((prev) => prev.filter((rep) => rep.id !== reportId));
              }
            }}
            prefillExpenseDraft={prefillExpenseDraft}
            onConsumePrefill={() => setPrefillExpenseDraft(null)}
            onExpenseCreatedFromDoc={async (sourceDocId, expenseId) => {
              const sourceDoc = displayedApprovalDocs.find((d) => d.id === sourceDocId);
              if (!sourceDoc) return;
              if (isExpenseCloudConnected && user) {
                await linkApprovalDocumentExpenseInCloud(
                  activeWorkspaceId,
                  sourceDoc,
                  expenseId,
                  user.uid,
                  actorName
                );
              } else {
                const nowIso = new Date().toISOString();
                setLocalApprovalDocs((prev) =>
                  prev.map((d) =>
                    d.id === sourceDocId
                      ? {
                          ...d,
                          linkedExpenseId: expenseId,
                          history: appendDocumentHistory(d.history || [], {
                            action: 'linked_expense',
                            actorUid: docActorUid,
                            actorName: docActorName,
                            reason: `経費ID: ${expenseId}`,
                            at: nowIso,
                          }),
                          updatedAt: nowIso,
                        }
                      : d
                  )
                );
              }
            }}
          />
        )}
        {activeTab === 'video' && (
          <div className="space-y-8">
            <OnboardingGuideSection onNavigateTab={(tab) => setActiveTab(tab)} />
            <VideoStudioPanel onNavigateTab={(tab) => setActiveTab(tab)} />
          </div>
        )}
        {activeTab === 'delegate' && <AgentDelegationPanel />}
        {activeTab === 'gates' && <GateSimulator />}
        {activeTab === 'assistant' && <AiAssistantChat />}
        {activeTab === 'cloud' && (
          <CloudAccessPanel
            user={user}
            authReady={authReady}
            userProfile={userProfile}
            workspace={workspace}
            memberships={memberships}
            activeWorkspaceId={activeWorkspaceId}
            currentRole={currentRole}
            workspaceRole={workspaceRole}
            isGlobalAdmin={isGlobalAdmin}
            members={members}
            cloudMemberCount={cloudIds.size}
            accessList={accessList}
            invites={invites}
            auditLogs={auditLogs}
            mySupportTickets={mySupportTickets}
            adminUsers={adminUsers}
            adminSupportTickets={adminSupportTickets}
            isSavingCloud={isSavingCloud}
            cloudMessage={cloudMessage}
            cloudError={cloudError}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onRefreshUserProfile={async () => {
              if (!user) return;
              setCloudError(null);
              try {
                await user.reload();
                const latest = await fetchUserProfileFromServer(user.uid);
                setUserProfile(latest);
                if (latest?.role === 'admin') {
                  setCloudMessage('全体ロール「システム管理者（admin）」を確認しました。管理者専用コンソールを表示します。');
                } else {
                  setCloudMessage(`権限を再読込しました（全体ロール: ${latest?.role || 'viewer'}）。`);
                }
              } catch (err) {
                setCloudError(err instanceof Error ? err.message : '権限の再読込に失敗しました。');
              }
            }}
            onSwitchWorkspace={(wsId) => {
              setActiveWorkspaceId(wsId);
              setMembers(ORG_MEMBERS);
            }}
            onCreateWorkspace={async (name) => {
              if (!user) return;
              const created = await createAdditionalWorkspace(name, user);
              setMemberships((prev) => [...prev, created]);
              setActiveWorkspaceId(created.workspaceId);
              setMembers(ORG_MEMBERS);
              setCloudMessage(`新規ワークスペース「${normalizeBrandText(created.workspaceName)}」を作成しました。`);
            }}
            onUpdateWorkspaceName={async (name) => {
              if (!user || !activeWorkspaceId) return;
              await updateWorkspaceName(activeWorkspaceId, name, user.uid, actorName);
              setCloudMessage('ワークスペース名を更新しました。');
            }}
            onSaveOrgToCloud={handleSaveOrgToCloud}
            onReloadOrgFromCloud={handleReloadOrgFromCloud}
            onResetToInitialData={() => {
              setMembers(ORG_MEMBERS);
              setCloudMessage('初期組織図データ（10名）を再読込しました。');
            }}
            onChangeMemberRole={async (targetUid, displayName, newRole) => {
              if (!user || !activeWorkspaceId) return;
              await updateMemberAccessRole(
                activeWorkspaceId,
                targetUid,
                displayName,
                newRole,
                user.uid,
                actorName
              );
              setCloudMessage(`${displayName} のロールを「${getRoleLabel(newRole)}」に変更しました。`);
            }}
            onRemoveAccess={async (targetUid, displayName) => {
              if (!user || !activeWorkspaceId) return;
              await removeMemberAccess(activeWorkspaceId, targetUid, displayName, user.uid, actorName);
              setCloudMessage(`${displayName} のアクセス権を削除しました。`);
            }}
            onCreateInvite={async (email, role) => {
              if (!user || !activeWorkspaceId) return '';
              return createWorkspaceInvite(
                activeWorkspaceId,
                normalizeBrandText(workspace?.name || ORG_METADATA.systemName),
                email,
                role,
                user.uid,
                actorName
              );
            }}
            onRevokeInvite={async (code) => {
              if (!activeWorkspaceId) return;
              await revokeWorkspaceInvite(activeWorkspaceId, code);
            }}
            onJoinWorkspace={async (wsId, code) => {
              if (!user) return;
              const membership = await joinWorkspaceWithInvite(wsId, code, user);
              setMemberships((prev) =>
                prev.some((m) => m.workspaceId === membership.workspaceId)
                  ? prev
                  : [...prev, membership]
              );
              setActiveWorkspaceId(membership.workspaceId);
              setCloudMessage(`「${normalizeBrandText(membership.workspaceName)}」へ参加しました。`);
            }}
            onAdminUpdateUserRole={async (targetUser, role) => {
              if (!user) return;
              await adminUpdateUserRole(targetUser, role, user.uid, actorName);
              setCloudMessage(
                `${targetUser.displayName} の全体ロールを「${getRoleLabel(role)}」へ更新しました。`
              );
            }}
            onAdminUpdateSupportTicket={async (ticket, nextStatus, effectiveDateNote, replyMessage) => {
              if (!user) return;
              await adminUpdateSupportTicket(ticket, nextStatus, effectiveDateNote, replyMessage, user.uid);
              setCloudMessage(`受付番号「${ticket.ticketNumber}」の対応状況・回答を更新しました。`);
            }}
          />
        )}
        </>
        )}
      </main>

      {/* Compact Footer */}
      <footer className={`no-print bg-white border-t border-slate-200 py-4 px-3 sm:px-5 text-center text-[11px] text-slate-500 ${isAppUnlocked ? 'mb-16 md:mb-0' : ''}`}>
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700">{ORG_METADATA.systemName}</span>
            <span>（Spark無料）</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={ORG_METADATA.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
            >
              <Globe className="w-3 h-3" /> fukuoka.website
            </a>
            <button type="button" onClick={() => setLegalModalTab('terms')} className="hover:text-slate-900 hover:underline cursor-pointer">
              社内利用規程
            </button>
            <button type="button" onClick={() => setLegalModalTab('privacy')} className="hover:text-slate-900 hover:underline cursor-pointer">
              プライバシー
            </button>
            <button type="button" onClick={() => setLegalModalTab('support')} className="hover:text-slate-900 hover:underline cursor-pointer">
              社内窓口
            </button>
            <button
              type="button"
              onClick={() => setIsDocModalOpen(true)}
              className="text-indigo-600 font-semibold hover:underline cursor-pointer"
            >
              仕様書
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (one-hand reach, >=44px targets, safe-area inset) */}
      {isAppUnlocked && (
        <nav
          aria-label="モバイルナビゲーション"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 safe-pb"
        >
          <div className="grid grid-cols-5 h-15">
            {orderedNavTabs.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer min-h-[48px] ${
                    active ? 'text-slate-900' : 'text-slate-500'
                  }`}
                >
                  {active && <span className="absolute top-0 inset-x-3 h-0.5 bg-slate-900 rounded-b" />}
                  <div className="relative">
                    <Icon className={`w-5 h-5 ${active ? 'text-slate-900' : 'text-slate-500'}`} />
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono flex items-center justify-center leading-none">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="leading-none">{item.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer min-h-[48px] ${
                isMobileMenuOpen || !orderedNavTabs.slice(0, 4).some((t) => t.id === activeTab)
                  ? 'text-slate-900'
                  : 'text-slate-500'
              }`}
              aria-expanded={isMobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
              <span className="leading-none">メニュー</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Full Menu Bottom Sheet */}
      {isAppUnlocked && isMobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/55 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="全メニュー"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            className="bg-white w-full rounded-t-2xl max-h-[82vh] flex flex-col overflow-hidden safe-pb"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">メニュー（全機能）</h3>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="メニューを閉じる"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-3 grid grid-cols-2 gap-2">
              {orderedNavTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-300' : 'text-indigo-600'}`} />
                    <span className="truncate flex-1">{tab.label}</span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-mono">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-slate-200 px-3 py-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setLegalModalTab('terms');
                }}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                社内利用規程
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setLegalModalTab('privacy');
                }}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                プライバシー
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setLegalModalTab('support');
                }}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                社内窓口
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <MemberModal
        member={selectedMember}
        isCreating={isCreatingMember}
        canEdit={canEdit}
        allMembers={members}
        onClose={() => {
          setSelectedMember(null);
          setIsCreatingMember(false);
        }}
        onSaveMember={handleSaveMember}
        onDeleteMember={handleDeleteMember}
      />
      <DocumentViewerModal isOpen={isDocModalOpen} onClose={() => setIsDocModalOpen(false)} />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <LegalSupportModal
        isOpen={legalModalTab !== null}
        initialTab={legalModalTab || 'terms'}
        onClose={() => setLegalModalTab(null)}
        user={user}
        mySupportTickets={mySupportTickets}
        onSubmitSupportTicket={async (category, subject, message) => {
          if (!user || !user.emailVerified) {
            throw new Error('メール確認済みアカウントでのログインが必要です。');
          }
          return submitSupportTicket(category, subject, message, user);
        }}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />
      <WorkflowTemplatesModal
        isOpen={isWorkflowModalOpen}
        onClose={() => setIsWorkflowModalOpen(false)}
        actorUid={docActorUid}
        actorName={docActorName}
        actorRole={isExpenseCloudConnected ? currentRole : 'admin'}
        isManager={isExpenseCloudConnected ? isWorkspaceAdmin : true}
        workspaceId={isExpenseCloudConnected ? activeWorkspaceId : 'local'}
        onSaveAsDocument={async (partialDoc) => {
          const id = makeDocumentId('wf');
          const approver = accessList.find((a) => a.role === 'admin' && a.uid !== docActorUid);
          const fullDoc: ApprovalDocument = {
            id,
            workspaceId: isExpenseCloudConnected ? activeWorkspaceId : 'local',
            docType: partialDoc.docType || 'application',
            title: partialDoc.title || '新規申請',
            issuerOrRecipient: partialDoc.issuerOrRecipient || '社内申請',
            issueDate: partialDoc.issueDate || new Date().toISOString().slice(0, 10),
            amountInclTax: partialDoc.amountInclTax,
            summary: partialDoc.summary || '',
            applicantUid: docActorUid,
            applicantName: docActorName,
            department: partialDoc.department || '総務・管理',
            project: partialDoc.project || '社内共通',
            approverUid: approver?.uid || 'local_reviewer',
            approverName: approver?.displayName || '統括管理者',
            priority: partialDoc.priority || 'normal',
            status: 'submitted',
            attachments: [],
            extractionSource: 'manual',
            history: [],
          };
          if (isExpenseCloudConnected && user) {
            await createOrUpdateApprovalDocumentWithChunks({
              workspaceId: activeWorkspaceId,
              doc: fullDoc,
              isNew: true,
              targetStatus: 'submitted',
              chunksToWrite: [],
              removedAttachmentIds: [],
              actorUid: user.uid,
              actorName,
            });
          } else {
            const nowIso = new Date().toISOString();
            const history = appendDocumentHistory([], {
              action: 'submitted',
              actorUid: docActorUid,
              actorName: docActorName,
              at: nowIso,
            });
            setLocalApprovalDocs((prev) => [
              { ...fullDoc, history, createdAt: nowIso, updatedAt: nowIso },
              ...prev,
            ]);
          }
          setActiveTab('documents');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
