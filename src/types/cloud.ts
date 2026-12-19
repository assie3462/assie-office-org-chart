export type WorkspaceRole = 'admin' | 'editor' | 'viewer';
/** Internal-only app mode; 'free' and 'paid' are retained solely for backward-compatible reads of legacy Firestore documents. */
export type PlanTier = 'internal' | 'free' | 'paid';
/** Legacy type retained strictly for read compatibility with archived pre-internal upgradeRecords. */
export type UpgradeRequestStatus = 'pending' | 'approved' | 'rejected';
export type SupportCategory =
  | 'inquiry'
  | 'cancellation'
  | 'privacy_request'
  | 'bug_other'
  /** Legacy values retained strictly for displaying archived support tickets. */
  | 'paid_consultation'
  | 'tokusho_disclosure';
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
  UPGRADE_DECISION_REASON_MAX: 300,
  LEGAL_VERSION_MAX: 40,
  SUPPORT_NUMBER_MAX: 40,
  SUPPORT_SUBJECT_MAX: 140,
  SUPPORT_MESSAGE_MAX: 1000,
  SUPPORT_REPLY_MAX: 1000,
  SUPPORT_EFFECTIVE_NOTE_MAX: 140,
  EXPENSE_VENDOR_MAX: 140,
  EXPENSE_INVOICE_NUM_MAX: 20,
  EXPENSE_SUMMARY_MAX: 300,
  EXPENSE_DEPT_MAX: 80,
  EXPENSE_PROJECT_MAX: 120,
  EXPENSE_CATEGORY_MAX: 80,
  EXPENSE_HASH_MAX: 80,
  EXPENSE_FILENAME_MAX: 160,
  EXPENSE_REASON_MAX: 300,
  EXPENSE_AMOUNT_MAX: 100_000_000,
  EXPENSE_ITEMS_MAX: 20,
  EXPENSE_WARNINGS_MAX: 20,
  REPORT_TITLE_MAX: 140,
  REPORT_SUMMARY_MAX: 3000,
  REPORT_NOTES_MAX: 1500,
  REPORT_SOURCE_IDS_MAX: 100,
} as const;

export type ExpenseDocType = 'invoice' | 'receipt' | 'slip' | 'other';
export type ExpenseTaxRateType = '10' | '8' | 'mixed' | 'exempt' | 'unknown';
export type ExpenseCurrency = 'JPY' | 'USD' | 'EUR' | 'OTHER';
export type ExpensePaymentMethod =
  | 'cash'
  | 'card'
  | 'bank_transfer'
  | 'e_money'
  | 'unpaid'
  | 'other';
export type ExpensePaymentStatus = 'unpaid' | 'scheduled' | 'paid';
export type ExpenseStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'paid'
  | 'cancelled';
export type ExpenseConfidenceLevel = 'high' | 'medium' | 'low';
export type ExpenseExtractionSource = 'gemini' | 'manual' | 'fallback_manual';

export interface ExpenseLineItem {
  name: string;
  qty: number;
  unitPrice: number;
  amount: number;
  taxRate: '10' | '8' | 'exempt' | 'unknown';
}

export interface ExpenseRecord {
  id: string;
  workspaceId: string;
  applicantUid: string;
  applicantName: string;
  docType: ExpenseDocType;
  issueDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  vendorName: string;
  invoiceNumber?: string; // T + 13 digits
  lineItems: ExpenseLineItem[];
  subtotalExclTax: number;
  taxAmount: number;
  taxRateType: ExpenseTaxRateType;
  subtotal8?: number;
  tax8Amount?: number;
  subtotal10?: number;
  tax10Amount?: number;
  totalInclTax: number;
  currency: ExpenseCurrency;
  paymentMethod: ExpensePaymentMethod;
  paymentStatus: ExpensePaymentStatus;
  accountCategory: string;
  department: string;
  project: string;
  summary: string;
  status: ExpenseStatus;
  extractionSource: ExpenseExtractionSource;
  imageHash?: string;
  imageFileName?: string;
  imageSizeBytes?: number;
  confidenceFlags: Record<string, ExpenseConfidenceLevel>;
  validationWarnings: string[];
  duplicateOfId?: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: unknown;
  rejectionReason?: string;
  paidAt?: unknown;
  paidBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseReportBreakdownRow {
  label: string;
  count: number;
  totalInclTax: number;
  subtotalExclTax: number;
  taxAmount: number;
}

export interface ExpenseReport {
  id: string;
  workspaceId: string;
  title: string;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  departmentFilter: string;
  projectFilter: string;
  applicantFilter: string;
  expenseCount: number;
  totalInclTax: number;
  subtotalExclTax: number;
  taxAmount: number;
  prevPeriodTotalInclTax: number | null;
  prevPeriodDiffPct: number | null;
  byCategory: ExpenseReportBreakdownRow[];
  byDepartment: ExpenseReportBreakdownRow[];
  byMonth: ExpenseReportBreakdownRow[];
  topVendors: ExpenseReportBreakdownRow[];
  statusCounts: Record<ExpenseStatus, number>;
  highlights: string[];
  autoSummary: string;
  manualNotes: string;
  sourceExpenseIds: string[];
  sourceExpenseCount: number;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  planTier: PlanTier;
  defaultWorkspaceId?: string;
  tabOrder?: string[];
  tabPinned?: boolean;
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
  reviewedAt?: unknown;
  decisionReason?: string;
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
  replyMessage?: string;
  repliedAt?: unknown;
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

// --- Document Attachment & Approval ---
export type ApprovalDocType =
  | 'invoice'
  | 'application'
  | 'receipt'
  | 'estimate'
  | 'contract'
  | 'other';
export type ApprovalDocPriority = 'low' | 'normal' | 'high' | 'urgent';
export type ApprovalDocStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'cancelled';
export type DocumentHistoryAction =
  | 'created'
  | 'submitted'
  | 'resubmitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'cancelled'
  | 'linked_expense';

export interface DocumentAttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  sha256Hash: string;
  chunkCount: number;
  width: number;
  height: number;
  thumbnailBase64?: string;
}

export interface DocumentHistoryEntry {
  action: DocumentHistoryAction;
  actorUid: string;
  actorName: string;
  reason?: string;
  at: string;
}

export interface DocumentImageChunk {
  id: string;
  documentId: string;
  attachmentId: string;
  chunkIndex: number;
  totalChunks: number;
  data: string;
}

export interface ApprovalDocument {
  id: string;
  workspaceId: string;
  docType: ApprovalDocType;
  invoiceDirection?: 'payable' | 'receivable';
  title: string;
  issuerOrRecipient: string;
  issueDate: string;
  dueDate?: string;
  amountInclTax?: number;
  taxAmount?: number;
  taxBreakdown?: { reduced8?: number; standard10?: number };
  invoiceNumber?: string;
  summary: string;
  applicantUid: string;
  applicantName: string;
  department: string;
  project: string;
  approverUid: string;
  approverName: string;
  priority: ApprovalDocPriority;
  status: ApprovalDocStatus;
  attachments: DocumentAttachmentMeta[];
  extractionSource?: 'gemini' | 'tesseract' | 'manual';
  confidenceFlags?: Record<string, ExpenseConfidenceLevel>;
  history: DocumentHistoryEntry[];
  decisionReason?: string;
  decidedBy?: string;
  decidedByName?: string;
  decidedAt?: unknown;
  linkedExpenseId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Tax Accounting & Factoring ---
export type AccountingEntityKind = 'corporation' | 'sole_proprietor';
export type TaxRateCategory = 'standard_10' | 'reduced_8' | 'exempt' | 'non_taxable';

export interface JournalEntry {
  id: string;
  workspaceId: string;
  entryDate: string;
  debitAccount: string;
  debitSubAccount?: string;
  debitAmount: number;
  creditAccount: string;
  creditSubAccount?: string;
  creditAmount: number;
  taxCategory: TaxRateCategory;
  taxAmount?: number;
  description: string;
  partnerName?: string;
  voucherNumber?: string;
  sourceExpenseId?: string;
  sourceDocId?: string;
  entityKind: AccountingEntityKind;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrialBalanceRow {
  accountCode: string;
  accountName: string;
  category: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  debitTotal: number;
  creditTotal: number;
  balanceDebit: number;
  balanceCredit: number;
}

export type FactoringStatus =
  | 'candidate'
  | 'preparing'
  | 'submitted'
  | 'approved'
  | 'deposited'
  | 'rejected'
  | 'cancelled';

export interface FactoringRecord {
  id: string;
  workspaceId: string;
  sourceInvoiceId: string;
  invoiceNumber: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  invoiceAmount: number;
  estimatedFeeRatePercent: number;
  estimatedFeeAmount: number;
  estimatedDepositAmount: number;
  status: FactoringStatus;
  depositedAt?: string;
  actualDepositAmount?: number;
  actualFeeAmount?: number;
  isJournalCreated?: boolean;
  notes?: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Custom No-Code Ledger (kintone-style) ---
export type LedgerFieldType =
  | 'single_line_text'
  | 'multi_line_text'
  | 'number'
  | 'currency'
  | 'date'
  | 'select'
  | 'assignee'
  | 'calculated'
  | 'link';

export interface LedgerField {
  id: string;
  code: string;
  label: string;
  type: LedgerFieldType;
  required: boolean;
  defaultValue?: unknown;
  calculationFormula?: string;
  options?: string[];
}

export interface LedgerStatusOption {
  key: string;
  label: string;
  color: string;
  isFinal?: boolean;
}

export interface LedgerApp {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  recordsCount?: number;
  statuses: LedgerStatusOption[];
  permissions: {
    viewRoles: WorkspaceRole[];
    editRoles: WorkspaceRole[];
    adminRoles: WorkspaceRole[];
  };
  fields: LedgerField[];
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerRecord {
  id: string;
  appId: string;
  workspaceId: string;
  recordNumber: number;
  title: string;
  status: string;
  assigneeUid?: string;
  assigneeName?: string;
  values: Record<string, unknown>;
  sourceRef?: {
    type: string;
    id: string;
    label: string;
  };
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerHistoryEntry {
  id: string;
  recordId: string;
  appId: string;
  workspaceId: string;
  actorUid: string;
  actorName: string;
  changes: Array<{
    fieldKey: string;
    fieldLabel: string;
    fromValue: unknown;
    toValue: unknown;
  }>;
  createdAt?: unknown;
}

export interface LedgerComment {
  id: string;
  recordId: string;
  appId: string;
  workspaceId: string;
  authorUid: string;
  authorName: string;
  body: string;
  createdAt?: unknown;
}

export interface KintoneSyncConfig {
  enabled: boolean;
  subdomain: string;
  appId: string;
  hasApiToken?: boolean;
  updatedAt?: unknown;
}

// --- Attendance Management (Zero Cloud Face Storage) ---
export type AttendancePunchType = 'clock_in' | 'clock_out' | 'break_start' | 'break_end';
export type AttendanceAuthMethod = 'login' | 'webauthn_biometric' | 'camera_face_local';

export interface AttendanceRecord {
  id: string;
  workspaceId: string;
  userUid: string;
  userName: string;
  userEmail?: string;
  punchType: AttendancePunchType;
  punchTime: string;
  punchDate: string;
  authMethod: AttendanceAuthMethod;
  note?: string;
  locationConsent: boolean;
  latitude?: number;
  longitude?: number;
  createdAt?: unknown;
}

export interface AttendanceCorrectionRequest {
  id: string;
  workspaceId: string;
  userUid: string;
  userName: string;
  targetDate: string;
  proposedPunchType: AttendancePunchType;
  proposedTime: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  decidedByUid?: string;
  decidedByName?: string;
  decisionReason?: string;
  decidedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceWorkConfig {
  standardWorkMinutes: number;
  standardBreakMinutes: number;
  overtimeThresholdMinutes: number;
  roundPunchMinutes: number;
}
