import type {
  ApprovalDocument,
  DocumentAttachmentMeta,
  DocumentHistoryEntry,
  DocumentImageChunk,
  ExpenseRecord,
  WorkspaceRole,
} from '../types/cloud';

export const DOC_ATTACHMENT_LIMITS = {
  CHUNK_CHAR_SIZE: 100_000,
  MAX_FILES_PER_DOC: 5,
  MAX_COMPRESSED_BYTES_PER_FILE: 300_000,
  MAX_TOTAL_COMPRESSED_BYTES: 800_000,
  MAX_CHUNKS_PER_ATTACHMENT: 4,
} as const;

export const APPROVAL_DOC_TYPE_LABELS = {
  invoice: '請求書', application: '申請書', receipt: '領収書',
  estimate: '見積書', contract: '契約書', withholding: '源泉徴収票', resume: '履歴書', career: '職務経歴書', license: '資格証', other: 'その他',
} as const;
export const APPROVAL_DOC_STATUS_LABELS = {
  draft: '下書き', submitted: '承認待ち', approved: '承認済み',
  returned: '差戻し', rejected: '却下', cancelled: '取消',
} as const;
export const APPROVAL_DOC_PRIORITY_LABELS = {
  low: '低', normal: '通常', high: '高', urgent: '至急',
} as const;
export const APPROVAL_DOC_HISTORY_LABELS = {
  created: '作成', submitted: '申請', resubmitted: '再申請',
  approved: '承認', returned: '差戻し', rejected: '却下',
  cancelled: '取消', linked_expense: '経費連携',
} as const;

export type DocumentListView = 'inbox' | 'mine' | 'all';
export interface DocumentFilterOptions {
  view: DocumentListView;
  actorUid: string;
  isManager: boolean;
  searchQuery: string;
  docType: string;
  status: string;
  department: string;
  dateFrom: string;
  dateTo: string;
  overdueOnly: boolean;
  todayIso?: string;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDocumentReceiptNumber(id: string): string {
  const safe = String(id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase();
  return safe ? `DOC-${safe}` : 'DOC-UNKNOWN';
}

export function makeDocumentId(prefix = 'doc'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function splitDataUrlIntoChunks(
  documentId: string,
  attachmentId: string,
  dataUrl: string,
  chunkSize = DOC_ATTACHMENT_LIMITS.CHUNK_CHAR_SIZE
): DocumentImageChunk[] {
  if (!dataUrl || !Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new Error('画像データまたは分割サイズが不正です。');
  }
  const total = Math.ceil(dataUrl.length / chunkSize);
  if (total > DOC_ATTACHMENT_LIMITS.MAX_CHUNKS_PER_ATTACHMENT) {
    throw new Error('添付画像の分割数が上限を超えています。');
  }
  return Array.from({ length: total }, (_, chunkIndex) => ({
    id: `${attachmentId}_${chunkIndex}`,
    documentId,
    attachmentId,
    chunkIndex,
    totalChunks: total,
    data: dataUrl.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize),
  }));
}

export function reassembleDataUrlFromChunks(chunks: DocumentImageChunk[], attachmentId: string): string {
  const selected = chunks.filter((c) => c.attachmentId === attachmentId).sort((a, b) => a.chunkIndex - b.chunkIndex);
  if (!selected.length) throw new Error('画像チャンクが見つかりません。');
  const expected = selected[0].totalChunks;
  if (selected.length !== expected || selected.some((c, i) => c.chunkIndex !== i || c.totalChunks !== expected)) {
    throw new Error('画像チャンクに欠損があります。');
  }
  return selected.map((c) => c.data).join('');
}

export function validateAttachmentBatch(
  existing: DocumentAttachmentMeta[],
  incomingSizes: number[]
): { allowed: boolean; totalBytes: number; reason?: string } {
  const totalCount = existing.length + incomingSizes.length;
  const totalBytes = existing.reduce((sum, item) => sum + (item.compressedSizeBytes || 0), 0) +
    incomingSizes.reduce((sum, size) => sum + (Number.isFinite(size) ? size : 0), 0);
  if (totalCount > DOC_ATTACHMENT_LIMITS.MAX_FILES_PER_DOC) {
    return { allowed: false, totalBytes, reason: `添付は1件につき最大${DOC_ATTACHMENT_LIMITS.MAX_FILES_PER_DOC}枚です。` };
  }
  if (incomingSizes.some((size) => !Number.isFinite(size) || size < 0 || size > DOC_ATTACHMENT_LIMITS.MAX_COMPRESSED_BYTES_PER_FILE)) {
    return { allowed: false, totalBytes, reason: `画像1枚の圧縮後サイズは最大${formatBytes(DOC_ATTACHMENT_LIMITS.MAX_COMPRESSED_BYTES_PER_FILE)}です。` };
  }
  if (totalBytes > DOC_ATTACHMENT_LIMITS.MAX_TOTAL_COMPRESSED_BYTES) {
    return { allowed: false, totalBytes, reason: `添付合計は最大${formatBytes(DOC_ATTACHMENT_LIMITS.MAX_TOTAL_COMPRESSED_BYTES)}です。` };
  }
  return { allowed: true, totalBytes };
}

export function isDocumentOverdue(doc: ApprovalDocument, todayIso = new Date().toISOString().slice(0, 10)): boolean {
  return doc.status === 'submitted' && Boolean(doc.dueDate && doc.dueDate < todayIso);
}

export function countInboxPending(docs: ApprovalDocument[], actorUid: string, isManager: boolean): number {
  return docs.filter((doc) => doc.status === 'submitted' && (isManager || doc.approverUid === actorUid)).length;
}

export function filterAndSortApprovalDocuments(docs: ApprovalDocument[], options: DocumentFilterOptions): ApprovalDocument[] {
  const query = options.searchQuery.trim().toLocaleLowerCase();
  return docs.filter((doc) => {
    if (options.view === 'inbox' && !(doc.status === 'submitted' && (options.isManager || doc.approverUid === options.actorUid))) return false;
    if (options.view === 'mine' && doc.applicantUid !== options.actorUid) return false;
    if (options.view === 'all' && !options.isManager) return false;
    if (options.docType !== 'all' && doc.docType !== options.docType) return false;
    if (options.status !== 'all' && doc.status !== options.status) return false;
    if (options.department !== 'all' && doc.department !== options.department) return false;
    if (options.dateFrom && doc.issueDate < options.dateFrom) return false;
    if (options.dateTo && doc.issueDate > options.dateTo) return false;
    if (options.overdueOnly && !isDocumentOverdue(doc, options.todayIso || new Date().toISOString().slice(0, 10))) return false;
    if (query && ![doc.title, doc.issuerOrRecipient, doc.applicantName, doc.department, doc.project, doc.invoiceNumber || ''].some((v) => v.toLocaleLowerCase().includes(query))) return false;
    return true;
  }).sort((a, b) => {
    const ad = a.dueDate || '9999-12-31';
    const bd = b.dueDate || '9999-12-31';
    return ad.localeCompare(bd) || a.issueDate.localeCompare(b.issueDate);
  });
}

export function getDocumentPermissions(
  doc: ApprovalDocument,
  actorUid: string,
  workspaceRole: WorkspaceRole | undefined = 'viewer',
  globalRole: WorkspaceRole | undefined = 'viewer',
  isLocalPreview = false
) {
  const isManager = workspaceRole === 'admin' || globalRole === 'admin';
  const isApplicant = doc.applicantUid === actorUid;
  const isSelfApprovalBlocked = isApplicant && doc.status === 'submitted';
  const canApprove = doc.status === 'submitted' && !isSelfApprovalBlocked &&
    (isManager || doc.approverUid === actorUid);
  const canReturnOrReject = canApprove;
  const canEdit = (isApplicant || isManager) && ['draft', 'returned'].includes(doc.status);
  const canCancel = isApplicant && ['draft', 'submitted', 'returned'].includes(doc.status);
  const canHandOffToExpense = doc.status === 'approved' && doc.docType === 'invoice' && !doc.linkedExpenseId;
  return { canApprove, canReturnOrReject, canEdit, canCancel, canHandOffToExpense, isSelfApprovalBlocked };
}

export function findDuplicateExpenseForDocument(doc: ApprovalDocument, expenses: ExpenseRecord[]): ExpenseRecord | null {
  return expenses.find((expense) =>
    expense.workspaceId === doc.workspaceId &&
    ((doc.attachments || []).some((att) => Boolean(att.sha256Hash) && att.sha256Hash === expense.imageHash) ||
      (expense.vendorName === doc.issuerOrRecipient && expense.issueDate === doc.issueDate &&
       typeof doc.amountInclTax === 'number' && expense.totalInclTax === doc.amountInclTax))
  ) || null;
}

export function findDuplicateDocumentHash(hash: string, docs: ApprovalDocument[], excludeDocId?: string): ApprovalDocument | null {
  if (!hash) return null;
  return docs.find((doc) => doc.id !== excludeDocId && doc.attachments?.some((att) => att.sha256Hash === hash)) || null;
}

export function parseDocumentTypeFromOcrText(text: string): ApprovalDocument['docType'] {
  const value = text.replace(/\s/g, '');
  if (/源泉徴収票/.test(value)) return 'withholding';
  if (/職務経歴書/.test(value)) return 'career';
  if (/履歴書/.test(value)) return 'resume';
  if (/資格証|免許証|合格証|修了証|認定証/.test(value)) return 'license';
  if (/請求書|御請求/.test(value)) return 'invoice';
  if (/見積書|御見積/.test(value)) return 'estimate';
  if (/領収書|領収証/.test(value)) return 'receipt';
  if (/契約書|業務委託契約/.test(value)) return 'contract';
  if (/申請書|購入申請/.test(value)) return 'application';
  return 'other';
}

export function buildExpensePrefillFromDocument(doc: ApprovalDocument, actorUid: string, actorName: string): Partial<ExpenseRecord> {
  return {
    id: `exp_${doc.id}`,
    workspaceId: doc.workspaceId,
    applicantUid: actorUid,
    applicantName: actorName,
    docType: doc.docType === 'invoice' ? 'invoice' : 'other',
    issueDate: doc.issueDate,
    vendorName: doc.issuerOrRecipient,
    lineItems: [],
    subtotalExclTax: Math.max(0, (doc.amountInclTax || 0) - (doc.taxAmount || 0)),
    taxAmount: doc.taxAmount || 0,
    taxRateType: 'unknown',
    totalInclTax: doc.amountInclTax || 0,
    currency: 'JPY',
    paymentMethod: 'unpaid',
    paymentStatus: 'unpaid',
    accountCategory: '',
    department: doc.department,
    project: doc.project,
    summary: doc.summary,
    status: 'draft',
    extractionSource: 'manual',
    imageHash: doc.attachments?.[0]?.sha256Hash,
    imageFileName: doc.attachments?.[0]?.fileName,
    imageSizeBytes: doc.attachments?.[0]?.compressedSizeBytes,
    confidenceFlags: {},
    validationWarnings: [],
  };
}

export function appendDocumentHistory(
  history: DocumentHistoryEntry[],
  entry: DocumentHistoryEntry
): DocumentHistoryEntry[] {
  return [...(history || []), entry];
}
