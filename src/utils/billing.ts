import type { OrgMember } from '../data/orgChartData';
import { BLUEPRINT_CONSTRAINTS, type PlanTier, type WorkspaceRole } from '../types/cloud';

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  audience: string;
  monthlyPriceJpy: number;
  seatLimit: number;
  features: string[];
  restrictions: string[];
}

export const PLAN_DEFINITIONS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: '無料プラン（Free）',
    audience: '小規模チーム・検証・閲覧運用向け',
    monthlyPriceJpy: 0,
    seatLimit: 15,
    features: [
      '組織図メンバー上限 15名まで',
      'Firebase Auth（メール / Googleログイン）',
      '組織図のクラウド保存・読込（編集者以上）',
      '変更履歴（監査ログ）最新5件表示',
      'ワークスペース 1枠まで',
    ],
    restrictions: [
      '組織図のCSV一括エクスポート（有料限定）',
      'AIエージェントタスク個別委任（有料限定）',
      '複数ワークスペース作成（有料限定）',
      '監査ログ全件閲覧（有料限定）',
    ],
  },
  paid: {
    id: 'paid',
    name: '有料プラン（Paid）',
    audience: '複数部署・本格収益化運用向け（管理者フラグ承認制）',
    monthlyPriceJpy: 4800,
    seatLimit: 500,
    features: [
      '組織図メンバー上限 500名まで拡張',
      '組織図のCSV一括エクスポート解禁',
      'AIエージェントタスク個別委任（フル利用）',
      '複数ワークスペース作成・チーム招待',
      '変更履歴（監査ログ）全件フル閲覧',
    ],
    restrictions: [],
  },
};

export type PaidFeatureKey =
  | 'csv_export'
  | 'multi_workspace'
  | 'full_audit_log'
  | 'agent_delegation'
  | 'unlimited_seats';

export const PAID_FEATURE_LABELS: Record<PaidFeatureKey, string> = {
  csv_export: '組織図CSVエクスポート',
  multi_workspace: '複数ワークスペース作成',
  full_audit_log: '変更履歴（監査ログ）全件閲覧',
  agent_delegation: 'AIエージェントタスク委任実行',
  unlimited_seats: '16名以上（最大500名）の組織ノード追加',
};

export function canUsePaidFeature(planTier: PlanTier, _feature: PaidFeatureKey): boolean {
  return planTier === 'paid';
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

export function resolveEffectivePlanTier(
  userPlanTier: PlanTier | undefined,
  workspacePlanTier: PlanTier | undefined
): PlanTier {
  return userPlanTier === 'paid' || workspacePlanTier === 'paid' ? 'paid' : 'free';
}

export function getSeatLimitForPlan(planTier: PlanTier): number {
  return PLAN_DEFINITIONS[planTier].seatLimit;
}

export function canAddOrgNode(
  planTier: PlanTier,
  currentCount: number,
  explicitLimit?: number
): {
  allowed: boolean;
  limit: number;
  remaining: number;
  reason?: string;
} {
  const planCap = getSeatLimitForPlan(planTier);
  const limit =
    planTier === 'paid' && explicitLimit && explicitLimit > 0
      ? Math.max(planCap, explicitLimit)
      : planCap;
  const remaining = Math.max(0, limit - currentCount);
  if (currentCount >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      reason: `現在のプラン上限（${limit}名）に達しています。「有料プラン」へ申し込むと最大500名まで拡張できます。`,
    };
  }
  return {
    allowed: true,
    limit,
    remaining,
  };
}

export type WorkspaceAction = 'view' | 'edit_org' | 'manage_roles' | 'manage_billing';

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

export function getPlanLabel(planTier: PlanTier): string {
  return planTier === 'paid' ? '有料プラン' : '無料プラン';
}

export function formatAccountRoleSummary(
  globalRole: WorkspaceRole | undefined,
  workspaceRole: WorkspaceRole | undefined
): string {
  if (globalRole === 'admin') {
    return 'システム管理者';
  }
  if (workspaceRole === 'admin') {
    return 'WS管理者（一般ユーザー）';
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
