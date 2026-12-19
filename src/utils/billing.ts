import type { OrgMember } from '../data/orgChartData';
import { BLUEPRINT_CONSTRAINTS, type PlanTier, type WorkspaceRole } from '../types/cloud';

export const INTERNAL_SEAT_LIMIT = 500;
export const INTERNAL_MODE_LABEL = '社内利用専用';

/**
 * Legacy compatibility helper: normalizes any existing Firestore planTier value
 * ('free', 'paid', 'internal', or undefined) to 'internal' without losing data or permissions.
 */
export function normalizeToInternalMode(_legacyPlanTier?: PlanTier | string | null): 'internal' {
  return 'internal';
}

export function resolveEffectiveRole(
  userProfileRole: WorkspaceRole | undefined,
  workspaceAccessRole: WorkspaceRole | undefined
): WorkspaceRole {
  if (userProfileRole === 'admin' || workspaceAccessRole === 'admin') {
    return 'admin';
  }
  if (userProfileRole === 'editor' || workspaceAccessRole === 'editor') {
    return 'editor';
  }
  return 'viewer';
}

/**
 * Retained strictly for legacy call-site compatibility. Always resolves to 'internal'.
 */
export function resolveEffectivePlanTier(
  _userPlanTier?: PlanTier | undefined,
  _workspacePlanTier?: PlanTier | undefined
): 'internal' {
  return 'internal';
}

export function getSeatLimitForInternal(_explicitLimit?: number): number {
  return INTERNAL_SEAT_LIMIT;
}

export function canAddOrgNode(
  currentCount: number,
  explicitLimit?: number
): {
  allowed: boolean;
  limit: number;
  remaining: number;
  reason?: string;
} {
  const limit =
    explicitLimit && explicitLimit > 0
      ? Math.max(INTERNAL_SEAT_LIMIT, explicitLimit)
      : INTERNAL_SEAT_LIMIT;
  const remaining = Math.max(0, limit - currentCount);
  if (currentCount >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      reason: `社内組織図の登録上限（${limit}名）に達しています。不要なノードを整理するか、システム管理者へご相談ください。`,
    };
  }
  return {
    allowed: true,
    limit,
    remaining,
  };
}

export type WorkspaceAction = 'view' | 'edit_org' | 'manage_roles';

export function canRolePerform(role: WorkspaceRole, action: WorkspaceAction): boolean {
  if (role === 'admin') return true;
  if (role === 'editor') {
    return action === 'view' || action === 'edit_org';
  }
  return action === 'view';
}

export function getRoleLabel(role: WorkspaceRole): string {
  switch (role) {
    case 'admin':
      return '管理者';
    case 'editor':
      return '編集者';
    case 'viewer':
      return '閲覧者';
  }
}

export function getPlanLabel(_planTier?: PlanTier | string | null): string {
  return INTERNAL_MODE_LABEL;
}

export function formatAccountRoleSummary(
  globalRole: WorkspaceRole | undefined,
  workspaceRole: WorkspaceRole | undefined
): string {
  if (globalRole === 'admin') {
    return 'システム管理者';
  }
  if (workspaceRole === 'admin') {
    return 'WS管理者（一般メンバー）';
  }
  return getRoleLabel(resolveEffectiveRole(globalRole, workspaceRole));
}

const VALID_ROLE_TYPES: OrgMember['roleType'][] = [
  'leadership',
  'planning',
  'technical',
  'admin',
  'sales',
  'research',
  'rnd',
  'dev',
  'docs',
  'execution',
  'audit',
];

const VALID_CATEGORIES: OrgMember['category'][] = [
  'executive',
  'ai-core',
  'support',
  'operations',
  'audit',
];

export function sanitizeOrgMemberForFirestore(
  member: OrgMember,
  sortOrder: number,
  actorUid: string
): {
  id: string;
  name: string;
  title: string;
  roleType: OrgMember['roleType'];
  category: OrgMember['category'];
  modelOrTool: string;
  summary: string;
  details: string[];
  permissions: string[];
  reportsTo: string;
  avatarColor: string;
  sortOrder: number;
  updatedBy: string;
} {
  const safeId = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(member.id)
    ? member.id.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : `member_${Date.now()}`;
  const safeActor = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(actorUid)
    ? actorUid.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : 'unknown_user';

  return {
    id: safeId,
    name: (member.name || 'Unnamed').trim().slice(0, BLUEPRINT_CONSTRAINTS.MEMBER_NAME_MAX) || 'Unnamed',
    title: (member.title || 'Member').trim().slice(0, BLUEPRINT_CONSTRAINTS.MEMBER_TITLE_MAX) || 'Member',
    roleType: VALID_ROLE_TYPES.includes(member.roleType) ? member.roleType : 'execution',
    category: VALID_CATEGORIES.includes(member.category) ? member.category : 'operations',
    modelOrTool:
      (member.modelOrTool || 'General').trim().slice(0, BLUEPRINT_CONSTRAINTS.MODEL_TOOL_MAX) || 'General',
    summary: (member.summary || 'No summary').trim().slice(0, BLUEPRINT_CONSTRAINTS.SUMMARY_MAX) || 'No summary',
    details: (Array.isArray(member.details) ? member.details : [])
      .map((d) => String(d).trim().slice(0, 240))
      .filter(Boolean)
      .slice(0, BLUEPRINT_CONSTRAINTS.ARRAY_MAX),
    permissions: (Array.isArray(member.permissions) ? member.permissions : [])
      .map((p) => String(p).trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, BLUEPRINT_CONSTRAINTS.ARRAY_MAX),
    reportsTo: (member.reportsTo || '').trim().slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX),
    avatarColor:
      (member.avatarColor || 'bg-slate-800 text-white').trim().slice(0, BLUEPRINT_CONSTRAINTS.AVATAR_COLOR_MAX) ||
      'bg-slate-800 text-white',
    sortOrder: Math.max(0, Math.min(10000, Math.round(sortOrder))),
    updatedBy: safeActor,
  };
}
