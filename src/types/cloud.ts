export type WorkspaceRole = 'admin' | 'editor' | 'viewer';
export type PlanTier = 'free' | 'paid';
export type UpgradeRequestStatus = 'pending' | 'approved' | 'rejected';
export type SupportCategory =
  | 'inquiry'
  | 'paid_consultation'
  | 'cancellation'
  | 'privacy_request'
  | 'bug_other';
export type SupportTicketStatus = 'received' | 'in_review' | 'resolved';

export type LeadChannel =
  | 'fukuoka_web'
  | 'crowdsourcing'
  | 'referral'
  | 'sns_outreach'
  | 'direct_sales';
export type LeadStatus =
  | 'new_lead'
  | 'hearing'
  | 'proposal'
  | 'president_go'
  | 'won'
  | 'lost';

export const BLUEPRINT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX: 128,
  WORKSPACE_NAME_MAX: 120,
  USER_NAME_MAX: 120,
  EMAIL_MAX: 200,
  MEMBER_NAME_MAX: 100,
  MEMBER_TITLE_MAX: 140,
  MODEL_TOOL_MAX: 120,
  SUMMARY_MAX: 500,
  AVATAR_COLOR_MAX: 80,
  ARRAY_MAX: 20,
  AUDIT_ACTION_MAX: 80,
  AUDIT_DETAILS_MAX: 300,
  LEAD_PROJECT_MAX: 140,
  LEAD_CLIENT_MAX: 120,
  LEAD_NOTES_MAX: 500,
  LEAD_BUDGET_MAX: 100_000_000,
  UPGRADE_ORG_MAX: 140,
  UPGRADE_NOTE_MAX: 500,
  LEGAL_VERSION_MAX: 40,
  SUPPORT_NUMBER_MAX: 40,
  SUPPORT_SUBJECT_MAX: 140,
  SUPPORT_MESSAGE_MAX: 1000,
  SUPPORT_EFFECTIVE_NOTE_MAX: 140,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  planTier: PlanTier;
  defaultWorkspaceId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UpgradeRequest {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  workspaceId: string;
  workspaceName: string;
  organizationName: string;
  note: string;
  status: UpgradeRequestStatus;
  agreedToTerms?: boolean;
  termsVersion?: string;
  privacyVersion?: string;
  agreedAt?: unknown;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  uid: string;
  email: string;
  displayName: string;
  category: SupportCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  effectiveDateNote?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  planTier: PlanTier;
  seatLimit: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceAccess {
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  inviteCode?: string;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceInvite {
  code: string;
  workspaceId: string;
  workspaceName: string;
  email: string;
  role: WorkspaceRole;
  createdBy: string;
  createdAt?: unknown;
}

export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  joinedAt?: unknown;
}

export interface WebLead {
  id: string;
  projectName: string;
  clientName: string;
  channel: LeadChannel;
  budgetJpy: number;
  status: LeadStatus;
  assigneeId: string;
  notes: string;
  updatedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetName: string;
  details: string;
  createdAt?: unknown;
}
