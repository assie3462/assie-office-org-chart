import { normalizeDisplayText } from './brand';
import {
  BLUEPRINT_CONSTRAINTS,
  type ExpenseConfidenceLevel,
  type ExpenseCurrency,
  type ExpenseDocType,
  type ExpenseExtractionSource,
  type ExpenseLineItem,
  type ExpensePaymentMethod,
  type ExpensePaymentStatus,
  type ExpenseRecord,
  type ExpenseReport,
  type ExpenseReportBreakdownRow,
  type ExpenseStatus,
  type ExpenseTaxRateType,
  type WorkspaceRole,
} from '../types/cloud';

export const EXPENSE_DOC_TYPE_LABELS: Record<ExpenseDocType, string> = {
  invoice: '請求書',
  receipt: '領収書',
  slip: 'レシート',
  other: 'その他証憑',
};

export const EXPENSE_TAX_RATE_LABELS: Record<ExpenseTaxRateType, string> = {
  '10': '10%（標準）',
  '8': '8%（軽減）',
  mixed: '混在（8% / 10%）',
  exempt: '非課税・対象外',
  unknown: '要確認',
};

export const EXPENSE_PAYMENT_METHOD_LABELS: Record<ExpensePaymentMethod, string> = {
  cash: '現金',
  card: 'クレジットカード',
  bank_transfer: '銀行振込',
  e_money: '電子マネー / QR',
  unpaid: '未払（請求書）',
  other: 'その他',
};

export const EXPENSE_PAYMENT_STATUS_LABELS: Record<ExpensePaymentStatus, string> = {
  unpaid: '未払',
  scheduled: '支払予定',
  paid: '支払済',
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, string> = {
  draft: '下書き',
  submitted: '申請中',
  approved: '承認済',
  rejected: '差戻し',
  paid: '支払済',
  cancelled: '取消済',
};

export const EXPENSE_ACCOUNT_CATEGORIES = [
  '旅費交通費',
  '消耗品費',
  '通信費',
  '会議費',
  '接待交際費',
  '外注費',
  '地代家賃',
  '水道光熱費',
  '広告宣伝費',
  '新聞図書費',
  '支払手数料',
  '雑費',
] as const;

export const EXPENSE_DEPARTMENTS = [
  '経営・統括',
  '企画・司令',
  '制作・開発',
  '営業・マーケティング',
  '事務・経理',
  '研究開発',
  'その他',
] as const;

export const EXPENSE_PROJECTS = [
  'fukuoka.website',
  '医療・福祉Web制作',
  'SaaS開発',
  '動画スタジオ',
  '社内共通',
  'その他',
] as const;

export const EXPENSE_HIGH_AMOUNT_THRESHOLD_JPY = 50000;
export const INVOICE_NUMBER_REGEX = /^T\d{13}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const VALID_DOC_TYPES: ExpenseDocType[] = ['invoice', 'receipt', 'slip', 'other'];
const VALID_TAX_TYPES: ExpenseTaxRateType[] = ['10', '8', 'mixed', 'exempt', 'unknown'];
const VALID_CURRENCIES: ExpenseCurrency[] = ['JPY', 'USD', 'EUR', 'OTHER'];
const VALID_PAY_METHODS: ExpensePaymentMethod[] = [
  'cash',
  'card',
  'bank_transfer',
  'e_money',
  'unpaid',
  'other',
];
const VALID_PAY_STATUSES: ExpensePaymentStatus[] = ['unpaid', 'scheduled', 'paid'];
const VALID_STATUSES: ExpenseStatus[] = [
  'draft',
  'submitted',
  'approved',
  'rejected',
  'paid',
  'cancelled',
];

export function normalizeDateString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (ISO_DATE_REGEX.test(trimmed)) return trimmed;
  // Convert 2026年12月19日 or 2026/12/19 or 2026.12.19
  const m = trimmed.match(/(\d{4})\s*[年/\-.]\s*(\d{1,2})\s*[月/\-.]\s*(\d{1,2})/);
  if (!m) return '';
  const yyyy = m[1];
  const mm = m[2].padStart(2, '0');
  const dd = m[3].padStart(2, '0');
  const mo = Number(mm);
  const da = Number(dd);
  if (mo < 1 || mo > 12 || da < 1 || da > 31) return '';
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizeAmount(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(BLUEPRINT_CONSTRAINTS.EXPENSE_AMOUNT_MAX, Math.round(raw)));
  }
  if (typeof raw === 'string') {
    const digits = raw.replace(/[¥￥,\s円]/g, '').replace(/[^\d.-]/g, '');
    const parsed = Number(digits);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(BLUEPRINT_CONSTRAINTS.EXPENSE_AMOUNT_MAX, Math.round(parsed)));
    }
  }
  return 0;
}

export function normalizeInvoiceNumber(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const compact = raw.toUpperCase().replace(/[\s\-ー]/g, '');
  if (!compact) return '';
  if (INVOICE_NUMBER_REGEX.test(compact)) return compact;
  const match = compact.match(/T?\d{13}/);
  if (match) {
    return match[0].startsWith('T') ? match[0] : `T${match[0]}`;
  }
  return compact.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_INVOICE_NUM_MAX);
}

export function isValidInvoiceNumber(value: string): boolean {
  if (!value) return true; // optional field
  return INVOICE_NUMBER_REGEX.test(value.trim());
}

export function defaultPaymentStatusForDocType(docType: ExpenseDocType): ExpensePaymentStatus {
  return docType === 'invoice' ? 'unpaid' : 'paid';
}

export function recalculateTaxFromTotal(
  totalInclTax: number,
  taxRateType: ExpenseTaxRateType
): { subtotalExclTax: number; taxAmount: number } {
  const total = normalizeAmount(totalInclTax);
  if (total <= 0 || taxRateType === 'exempt') {
    return { subtotalExclTax: total, taxAmount: 0 };
  }
  if (taxRateType === '8') {
    const subtotal = Math.round(total / 1.08);
    return { subtotalExclTax: subtotal, taxAmount: total - subtotal };
  }
  if (taxRateType === '10') {
    const subtotal = Math.round(total / 1.1);
    return { subtotalExclTax: subtotal, taxAmount: total - subtotal };
  }
  // mixed / unknown cannot be reliably auto-split from total alone
  return { subtotalExclTax: total, taxAmount: 0 };
}

export interface NormalizedExpenseInput {
  docType?: unknown;
  issueDate?: unknown;
  dueDate?: unknown;
  vendorName?: unknown;
  invoiceNumber?: unknown;
  lineItems?: unknown;
  subtotalExclTax?: unknown;
  taxAmount?: unknown;
  taxRateType?: unknown;
  subtotal8?: unknown;
  tax8Amount?: unknown;
  subtotal10?: unknown;
  tax10Amount?: unknown;
  totalInclTax?: unknown;
  currency?: unknown;
  paymentMethod?: unknown;
  paymentStatus?: unknown;
  accountCategory?: unknown;
  department?: unknown;
  project?: unknown;
  summary?: unknown;
  confidenceFlags?: unknown;
  extractionSource?: ExpenseExtractionSource;
}

export function normalizeLineItems(raw: unknown): ExpenseLineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_ITEMS_MAX)
    .map((item) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const qtyRaw = Number(rec.qty);
      const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(10000, qtyRaw) : 1;
      const unitPrice = normalizeAmount(rec.unitPrice);
      const amount = normalizeAmount(rec.amount) || Math.round(qty * unitPrice);
      const tr = String(rec.taxRate || 'unknown');
      const taxRate: ExpenseLineItem['taxRate'] =
        tr === '10' || tr === '8' || tr === 'exempt' ? tr : 'unknown';
      return {
        name: String(rec.name || '').trim().slice(0, 120) || '明細品目',
        qty,
        unitPrice,
        amount,
        taxRate,
      };
    })
    .filter((item) => item.name.length > 0);
}

export function normalizeExtractedExpense(
  raw: NormalizedExpenseInput,
  fallbackApplicantUid: string,
  fallbackApplicantName: string,
  workspaceId: string,
  imageMeta?: {
    imageHash?: string;
    imageFileName?: string;
    imageSizeBytes?: number;
  }
): ExpenseRecord {
  const docTypeRaw = String(raw.docType || 'receipt');
  const docType: ExpenseDocType = VALID_DOC_TYPES.includes(docTypeRaw as ExpenseDocType)
    ? (docTypeRaw as ExpenseDocType)
    : 'other';

  const taxRateRaw = String(raw.taxRateType || 'unknown');
  const taxRateType: ExpenseTaxRateType = VALID_TAX_TYPES.includes(taxRateRaw as ExpenseTaxRateType)
    ? (taxRateRaw as ExpenseTaxRateType)
    : 'unknown';

  const currencyRaw = String(raw.currency || 'JPY').toUpperCase();
  const currency: ExpenseCurrency = VALID_CURRENCIES.includes(currencyRaw as ExpenseCurrency)
    ? (currencyRaw as ExpenseCurrency)
    : 'JPY';

  const payMethodRaw = String(raw.paymentMethod || (docType === 'invoice' ? 'unpaid' : 'cash'));
  const paymentMethod: ExpensePaymentMethod = VALID_PAY_METHODS.includes(
    payMethodRaw as ExpensePaymentMethod
  )
    ? (payMethodRaw as ExpensePaymentMethod)
    : docType === 'invoice'
      ? 'unpaid'
      : 'other';

  const payStatusRaw = String(raw.paymentStatus || '');
  const paymentStatus: ExpensePaymentStatus = VALID_PAY_STATUSES.includes(
    payStatusRaw as ExpensePaymentStatus
  )
    ? (payStatusRaw as ExpensePaymentStatus)
    : defaultPaymentStatusForDocType(docType);

  const issueDate = normalizeDateString(raw.issueDate);
  const dueDate = normalizeDateString(raw.dueDate);
  const vendorName = String(raw.vendorName || '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_VENDOR_MAX);
  const invoiceNumber = normalizeInvoiceNumber(raw.invoiceNumber);
  const lineItems = normalizeLineItems(raw.lineItems);

  let totalInclTax = normalizeAmount(raw.totalInclTax);
  let subtotalExclTax = normalizeAmount(raw.subtotalExclTax);
  let taxAmount = normalizeAmount(raw.taxAmount);
  const subtotal8 = normalizeAmount(raw.subtotal8);
  const tax8Amount = normalizeAmount(raw.tax8Amount);
  const subtotal10 = normalizeAmount(raw.subtotal10);
  const tax10Amount = normalizeAmount(raw.tax10Amount);

  if (totalInclTax === 0 && subtotalExclTax > 0) {
    totalInclTax = subtotalExclTax + taxAmount;
  }
  if (subtotalExclTax === 0 && taxAmount === 0 && totalInclTax > 0 && (taxRateType === '8' || taxRateType === '10' || taxRateType === 'exempt')) {
    const calc = recalculateTaxFromTotal(totalInclTax, taxRateType);
    subtotalExclTax = calc.subtotalExclTax;
    taxAmount = calc.taxAmount;
  }

  const confidenceFlags: Record<string, ExpenseConfidenceLevel> = {};
  if (raw.confidenceFlags && typeof raw.confidenceFlags === 'object') {
    const entries = Object.entries(raw.confidenceFlags as Record<string, unknown>);
    for (const [key, val] of entries.slice(0, 20)) {
      if (val === 'high' || val === 'medium' || val === 'low') {
        confidenceFlags[key] = val;
      }
    }
  }
  // Automatically flag missing critical fields as low confidence
  if (!issueDate) confidenceFlags.issueDate = 'low';
  if (!vendorName) confidenceFlags.vendorName = 'low';
  if (totalInclTax <= 0) confidenceFlags.totalInclTax = 'low';
  if (invoiceNumber && !isValidInvoiceNumber(invoiceNumber)) confidenceFlags.invoiceNumber = 'low';
  if (taxRateType === 'unknown') confidenceFlags.taxRateType = 'low';

  const accountCategory = String(raw.accountCategory || '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_CATEGORY_MAX) || '雑費';
  const department = String(raw.department || '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_DEPT_MAX) || '経営・統括';
  const project = String(raw.project || '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_PROJECT_MAX) || '社内共通';
  const summary = String(raw.summary || '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_SUMMARY_MAX);

  const nowId = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`.replace(
    /[^a-zA-Z0-9_\-]/g,
    '_'
  );

  const record: ExpenseRecord = {
    id: nowId,
    workspaceId: workspaceId || 'local',
    applicantUid: fallbackApplicantUid || 'local_user',
    applicantName: (fallbackApplicantName || '申請者').slice(0, BLUEPRINT_CONSTRAINTS.USER_NAME_MAX),
    docType,
    issueDate,
    dueDate: dueDate || undefined,
    vendorName,
    invoiceNumber: invoiceNumber || undefined,
    lineItems,
    subtotalExclTax,
    taxAmount,
    taxRateType,
    subtotal8: subtotal8 > 0 ? subtotal8 : undefined,
    tax8Amount: tax8Amount > 0 ? tax8Amount : undefined,
    subtotal10: subtotal10 > 0 ? subtotal10 : undefined,
    tax10Amount: tax10Amount > 0 ? tax10Amount : undefined,
    totalInclTax,
    currency,
    paymentMethod,
    paymentStatus,
    accountCategory,
    department,
    project,
    summary,
    status: 'draft',
    extractionSource: raw.extractionSource || 'manual',
    imageHash: imageMeta?.imageHash?.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_HASH_MAX),
    imageFileName: imageMeta?.imageFileName?.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_FILENAME_MAX),
    imageSizeBytes: imageMeta?.imageSizeBytes,
    confidenceFlags,
    validationWarnings: [],
  };

  record.validationWarnings = validateExpenseRecord(record);
  return record;
}

export function validateExpenseRecord(expense: ExpenseRecord): string[] {
  const warnings: string[] = [];

  if (!expense.issueDate || !ISO_DATE_REGEX.test(expense.issueDate)) {
    warnings.push('発行日（YYYY-MM-DD）が未入力または形式不正です。');
  }
  if (!expense.vendorName.trim()) {
    warnings.push('支払先・発行者名が未入力です。');
  }
  if (expense.totalInclTax <= 0) {
    warnings.push('税込合計金額は1円以上で入力してください。');
  }
  if (
    expense.totalInclTax > 0 &&
    (expense.subtotalExclTax > 0 || expense.taxAmount > 0) &&
    expense.subtotalExclTax + expense.taxAmount !== expense.totalInclTax
  ) {
    const diff = expense.totalInclTax - (expense.subtotalExclTax + expense.taxAmount);
    warnings.push(
      `金額不整合：税抜額（¥${expense.subtotalExclTax.toLocaleString()}）＋消費税（¥${expense.taxAmount.toLocaleString()}）≠ 税込合計（¥${expense.totalInclTax.toLocaleString()}）［差額 ¥${diff.toLocaleString()}］`
    );
  }
  if (expense.lineItems.length > 0 && expense.totalInclTax > 0) {
    const itemsSum = expense.lineItems.reduce((acc, item) => acc + item.amount, 0);
    if (
      itemsSum > 0 &&
      itemsSum !== expense.totalInclTax &&
      itemsSum !== expense.subtotalExclTax
    ) {
      warnings.push(
        `明細合計（¥${itemsSum.toLocaleString()}）が税抜額・税込合計のいずれとも一致していません。`
      );
    }
  }
  if (expense.invoiceNumber && !isValidInvoiceNumber(expense.invoiceNumber)) {
    warnings.push(
      `インボイス登録番号（${expense.invoiceNumber}）は「T＋数字13桁」の形式にしてください。`
    );
  }
  if (expense.docType === 'invoice' && !expense.dueDate) {
    warnings.push('請求書の場合、支払期限の入力を推奨します。');
  }
  if (expense.taxRateType === 'unknown') {
    warnings.push('税率区分（8% / 10% / 混在 / 非課税）を確認してください。');
  }

  return warnings.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_WARNINGS_MAX);
}

export function normalizeVendorKey(vendor: string): string {
  return vendor
    .toLowerCase()
    .replace(/[\s　]/g, '')
    .replace(/(株式会社|有限会社|合同会社|医療法人|社会福祉法人|\(株\)|（株）|㈱)/g, '');
}

export function detectDuplicateExpense(
  candidate: Pick<ExpenseRecord, 'id' | 'imageHash' | 'issueDate' | 'totalInclTax' | 'vendorName'>,
  existingList: ExpenseRecord[]
): { duplicate: ExpenseRecord; reason: 'hash' | 'fields' } | null {
  const candidateVendor = normalizeVendorKey(candidate.vendorName);
  for (const item of existingList) {
    if (item.id === candidate.id || item.status === 'cancelled') continue;
    if (candidate.imageHash && item.imageHash && candidate.imageHash === item.imageHash) {
      return { duplicate: item, reason: 'hash' };
    }
    if (
      candidate.issueDate &&
      item.issueDate === candidate.issueDate &&
      candidate.totalInclTax > 0 &&
      item.totalInclTax === candidate.totalInclTax &&
      candidateVendor.length > 0 &&
      normalizeVendorKey(item.vendorName) === candidateVendor
    ) {
      return { duplicate: item, reason: 'fields' };
    }
  }
  return null;
}

export function formatExpenseReceiptNumber(id: string): string {
  const clean = (id || '').replace(/^exp_/, '').replace(/[^a-zA-Z0-9]/g, '');
  const tail = clean.slice(-8).toUpperCase();
  return `EXP-${tail || 'DRAFT'}`;
}

export interface ExpensePermissions {
  canEditContent: boolean;
  canSubmit: boolean;
  canCancel: boolean;
  canApproveOrReject: boolean;
  canMarkPaid: boolean;
  selfApprovalBlockedReason?: string;
}

export function getExpensePermissions(
  expense: Pick<ExpenseRecord, 'applicantUid' | 'status'>,
  actorUid: string,
  globalRole: WorkspaceRole | undefined,
  workspaceRole: WorkspaceRole | undefined
): ExpensePermissions {
  const isCreator = Boolean(actorUid && expense.applicantUid === actorUid);
  const isGlobalAdmin = globalRole === 'admin';
  const isWsAdmin = workspaceRole === 'admin';
  const isApproverRole = isGlobalAdmin || isWsAdmin;

  const canEditContent = isCreator && (expense.status === 'draft' || expense.status === 'rejected');
  const canSubmit = isCreator && (expense.status === 'draft' || expense.status === 'rejected');
  const canCancel =
    isCreator &&
    (expense.status === 'draft' || expense.status === 'submitted' || expense.status === 'rejected');

  let canApproveOrReject = false;
  let selfApprovalBlockedReason: string | undefined;

  if (expense.status === 'submitted') {
    if (isGlobalAdmin) {
      if (isCreator) {
        selfApprovalBlockedReason =
          '内部統制上、本人申請の自己承認は他の管理者による確認を推奨します（システム全体管理者権限のため承認操作自体は可能ですが監査ログに記録されます）。';
      }
      canApproveOrReject = true;
    } else if (isWsAdmin) {
      if (isCreator) {
        canApproveOrReject = false;
        selfApprovalBlockedReason =
          'WS管理者は自分の申請を自己承認できません。別のWS管理者またはシステム全体管理者の承認が必要です。';
      } else {
        canApproveOrReject = true;
      }
    }
  }

  const canMarkPaid =
    expense.status === 'approved' &&
    (isGlobalAdmin || (isWsAdmin && !isCreator));

  return {
    canEditContent,
    canSubmit,
    canCancel,
    canApproveOrReject,
    canMarkPaid,
    selfApprovalBlockedReason,
  };
}

export function sanitizeExpenseForFirestore(
  expense: ExpenseRecord,
  workspaceId: string,
  actorUid: string
): Omit<ExpenseRecord, 'createdAt' | 'updatedAt' | 'approvedAt' | 'paidAt'> {
  const safeId = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(expense.id)
    ? expense.id.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : `exp_${Date.now()}`;
  const safeStatus: ExpenseStatus = VALID_STATUSES.includes(expense.status)
    ? expense.status
    : 'draft';
  const safeDocType: ExpenseDocType = VALID_DOC_TYPES.includes(expense.docType)
    ? expense.docType
    : 'other';
  const safeTaxType: ExpenseTaxRateType = VALID_TAX_TYPES.includes(expense.taxRateType)
    ? expense.taxRateType
    : 'unknown';
  const safeCurrency: ExpenseCurrency = VALID_CURRENCIES.includes(expense.currency)
    ? expense.currency
    : 'JPY';
  const safePayMethod: ExpensePaymentMethod = VALID_PAY_METHODS.includes(expense.paymentMethod)
    ? expense.paymentMethod
    : 'other';
  const safePayStatus: ExpensePaymentStatus = VALID_PAY_STATUSES.includes(expense.paymentStatus)
    ? expense.paymentStatus
    : defaultPaymentStatusForDocType(safeDocType);

  const sanitized: Omit<ExpenseRecord, 'createdAt' | 'updatedAt' | 'approvedAt' | 'paidAt'> = {
    id: safeId,
    workspaceId: workspaceId.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX),
    applicantUid: (expense.applicantUid || actorUid).slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX),
    applicantName: (expense.applicantName || '申請者').trim().slice(0, BLUEPRINT_CONSTRAINTS.USER_NAME_MAX) || '申請者',
    docType: safeDocType,
    issueDate: normalizeDateString(expense.issueDate) || new Date().toISOString().slice(0, 10),
    vendorName: (expense.vendorName || '未設定').trim().slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_VENDOR_MAX) || '未設定',
    lineItems: normalizeLineItems(expense.lineItems),
    subtotalExclTax: normalizeAmount(expense.subtotalExclTax),
    taxAmount: normalizeAmount(expense.taxAmount),
    taxRateType: safeTaxType,
    totalInclTax: normalizeAmount(expense.totalInclTax),
    currency: safeCurrency,
    paymentMethod: safePayMethod,
    paymentStatus: safePayStatus,
    accountCategory: (expense.accountCategory || '雑費').trim().slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_CATEGORY_MAX) || '雑費',
    department: (expense.department || '経営・統括').trim().slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_DEPT_MAX) || '経営・統括',
    project: (expense.project || '社内共通').trim().slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_PROJECT_MAX) || '社内共通',
    summary: (expense.summary || '').trim().slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_SUMMARY_MAX),
    status: safeStatus,
    extractionSource:
      expense.extractionSource === 'gemini' || expense.extractionSource === 'fallback_manual'
        ? expense.extractionSource
        : 'manual',
    confidenceFlags: Object.fromEntries(
      Object.entries(expense.confidenceFlags || {})
        .slice(0, 20)
        .filter(([, v]) => v === 'high' || v === 'medium' || v === 'low')
    ),
    validationWarnings: validateExpenseRecord(expense).slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_WARNINGS_MAX),
  };

  if (expense.dueDate && ISO_DATE_REGEX.test(expense.dueDate)) sanitized.dueDate = expense.dueDate;
  if (expense.invoiceNumber) {
    sanitized.invoiceNumber = expense.invoiceNumber.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_INVOICE_NUM_MAX);
  }
  if (typeof expense.subtotal8 === 'number' && expense.subtotal8 >= 0) {
    sanitized.subtotal8 = normalizeAmount(expense.subtotal8);
  }
  if (typeof expense.tax8Amount === 'number' && expense.tax8Amount >= 0) {
    sanitized.tax8Amount = normalizeAmount(expense.tax8Amount);
  }
  if (typeof expense.subtotal10 === 'number' && expense.subtotal10 >= 0) {
    sanitized.subtotal10 = normalizeAmount(expense.subtotal10);
  }
  if (typeof expense.tax10Amount === 'number' && expense.tax10Amount >= 0) {
    sanitized.tax10Amount = normalizeAmount(expense.tax10Amount);
  }
  if (expense.imageHash) {
    sanitized.imageHash = expense.imageHash.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_HASH_MAX);
  }
  if (expense.imageFileName) {
    sanitized.imageFileName = expense.imageFileName.slice(0, BLUEPRINT_CONSTRAINTS.EXPENSE_FILENAME_MAX);
  }
  if (typeof expense.imageSizeBytes === 'number' && expense.imageSizeBytes >= 0) {
    sanitized.imageSizeBytes = Math.round(expense.imageSizeBytes);
  }
  if (expense.duplicateOfId) {
    sanitized.duplicateOfId = expense.duplicateOfId.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX);
  }

  return sanitized;
}

export interface ExpenseFilterParams {
  searchQuery?: string;
  dateFrom?: string;
  dateTo?: string;
  department?: string;
  accountCategory?: string;
  project?: string;
  status?: 'all' | ExpenseStatus;
  applicantName?: string;
}

export function filterExpenses(list: ExpenseRecord[], params: ExpenseFilterParams): ExpenseRecord[] {
  const q = (params.searchQuery || '').trim().toLowerCase();
  return list.filter((item) => {
    if (params.status && params.status !== 'all' && item.status !== params.status) return false;
    if (params.department && params.department !== 'all' && item.department !== params.department) {
      return false;
    }
    if (
      params.accountCategory &&
      params.accountCategory !== 'all' &&
      item.accountCategory !== params.accountCategory
    ) {
      return false;
    }
    if (params.project && params.project !== 'all' && item.project !== params.project) return false;
    if (
      params.applicantName &&
      params.applicantName !== 'all' &&
      item.applicantName !== params.applicantName
    ) {
      return false;
    }
    if (params.dateFrom && item.issueDate < params.dateFrom) return false;
    if (params.dateTo && item.issueDate > params.dateTo) return false;
    if (!q) return true;
    const receiptNo = formatExpenseReceiptNumber(item.id).toLowerCase();
    return (
      receiptNo.includes(q) ||
      item.vendorName.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.accountCategory.toLowerCase().includes(q) ||
      item.applicantName.toLowerCase().includes(q) ||
      item.department.toLowerCase().includes(q) ||
      item.project.toLowerCase().includes(q) ||
      (item.invoiceNumber || '').toLowerCase().includes(q)
    );
  });
}

export function computeExpenseTotals(list: ExpenseRecord[]): {
  count: number;
  totalInclTax: number;
  subtotalExclTax: number;
  taxAmount: number;
  unpaidTotal: number;
  paidTotal: number;
} {
  let totalInclTax = 0;
  let subtotalExclTax = 0;
  let taxAmount = 0;
  let unpaidTotal = 0;
  let paidTotal = 0;

  for (const item of list) {
    if (item.status === 'cancelled') continue;
    totalInclTax += item.totalInclTax;
    subtotalExclTax += item.subtotalExclTax;
    taxAmount += item.taxAmount;
    if (item.status === 'paid' || item.paymentStatus === 'paid') {
      paidTotal += item.totalInclTax;
    } else {
      unpaidTotal += item.totalInclTax;
    }
  }

  return {
    count: list.filter((x) => x.status !== 'cancelled').length,
    totalInclTax,
    subtotalExclTax,
    taxAmount,
    unpaidTotal,
    paidTotal,
  };
}

function groupBreakdown(
  items: ExpenseRecord[],
  keyFn: (e: ExpenseRecord) => string
): ExpenseReportBreakdownRow[] {
  const map = new Map<string, ExpenseReportBreakdownRow>();
  for (const item of items) {
    const label = keyFn(item) || '未分類';
    const prev = map.get(label) || {
      label,
      count: 0,
      totalInclTax: 0,
      subtotalExclTax: 0,
      taxAmount: 0,
    };
    prev.count += 1;
    prev.totalInclTax += item.totalInclTax;
    prev.subtotalExclTax += item.subtotalExclTax;
    prev.taxAmount += item.taxAmount;
    map.set(label, prev);
  }
  return Array.from(map.values()).sort((a, b) => b.totalInclTax - a.totalInclTax);
}

export function shiftDateDays(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function buildExpenseReport(
  allExpenses: ExpenseRecord[],
  options: {
    workspaceId: string;
    title?: string;
    periodStart: string;
    periodEnd: string;
    departmentFilter?: string;
    projectFilter?: string;
    applicantFilter?: string;
    createdBy: string;
    createdByName: string;
    todayIso?: string;
  }
): ExpenseReport {
  const dept = options.departmentFilter || 'all';
  const proj = options.projectFilter || 'all';
  const appl = options.applicantFilter || 'all';
  const today = options.todayIso || new Date().toISOString().slice(0, 10);

  const periodItems = filterExpenses(allExpenses, {
    dateFrom: options.periodStart,
    dateTo: options.periodEnd,
    department: dept,
    project: proj,
    applicantName: appl,
  }).filter((e) => e.status !== 'cancelled');

  // Compute equal-length previous period comparison strictly from real data
  const startMs = Date.parse(`${options.periodStart}T00:00:00Z`);
  const endMs = Date.parse(`${options.periodEnd}T00:00:00Z`);
  const spanDays =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
      ? Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1)
      : 30;
  const prevEnd = shiftDateDays(options.periodStart, -1);
  const prevStart = shiftDateDays(prevEnd, -(spanDays - 1));

  const prevItems = filterExpenses(allExpenses, {
    dateFrom: prevStart,
    dateTo: prevEnd,
    department: dept,
    project: proj,
    applicantName: appl,
  }).filter((e) => e.status !== 'cancelled');

  const totals = computeExpenseTotals(periodItems);
  const prevTotals = computeExpenseTotals(prevItems);
  const hasPrevData = prevItems.length > 0;
  const prevPeriodTotalInclTax = hasPrevData ? prevTotals.totalInclTax : null;
  const prevPeriodDiffPct =
    hasPrevData && prevTotals.totalInclTax > 0
      ? Math.round(((totals.totalInclTax - prevTotals.totalInclTax) / prevTotals.totalInclTax) * 1000) /
        10
      : null;

  const statusCounts: Record<ExpenseStatus, number> = {
    draft: 0,
    submitted: 0,
    approved: 0,
    rejected: 0,
    paid: 0,
    cancelled: 0,
  };
  for (const item of allExpenses) {
    if (
      item.issueDate >= options.periodStart &&
      item.issueDate <= options.periodEnd &&
      (dept === 'all' || item.department === dept) &&
      (proj === 'all' || item.project === proj) &&
      (appl === 'all' || item.applicantName === appl)
    ) {
      statusCounts[item.status] += 1;
    }
  }

  const byCategory = groupBreakdown(periodItems, (e) => e.accountCategory);
  const byDepartment = groupBreakdown(periodItems, (e) => e.department);
  const byMonth = groupBreakdown(periodItems, (e) => (e.issueDate || '').slice(0, 7) || '日付未設定').sort(
    (a, b) => a.label.localeCompare(b.label)
  );
  const topVendors = groupBreakdown(periodItems, (e) => e.vendorName).slice(0, 10);

  const highlights: string[] = [];
  const highAmountItems = periodItems.filter(
    (e) => e.totalInclTax >= EXPENSE_HIGH_AMOUNT_THRESHOLD_JPY
  );
  if (highAmountItems.length > 0) {
    highlights.push(
      `高額支出（¥${EXPENSE_HIGH_AMOUNT_THRESHOLD_JPY.toLocaleString()}以上）: ${highAmountItems.length}件（計 ¥${highAmountItems
        .reduce((a, b) => a + b.totalInclTax, 0)
        .toLocaleString()}）`
    );
  }
  const rejectedItems = periodItems.filter((e) => e.status === 'rejected');
  if (rejectedItems.length > 0) {
    highlights.push(`差戻し中の精算: ${rejectedItems.length}件（理由確認・再提出が必要）`);
  }
  const overdueItems = periodItems.filter(
    (e) =>
      e.dueDate &&
      e.dueDate < today &&
      e.status !== 'paid' &&
      e.paymentStatus !== 'paid'
  );
  if (overdueItems.length > 0) {
    highlights.push(
      `支払期限超過の未払請求書: ${overdueItems.length}件（計 ¥${overdueItems
        .reduce((a, b) => a + b.totalInclTax, 0)
        .toLocaleString()}）`
    );
  }
  const dupItems = periodItems.filter((e) => Boolean(e.duplicateOfId));
  if (dupItems.length > 0) {
    highlights.push(`重複疑いフラグ付の証憑: ${dupItems.length}件`);
  }
  const mismatchItems = periodItems.filter((e) =>
    e.validationWarnings.some((w) => w.includes('金額不整合'))
  );
  if (mismatchItems.length > 0) {
    highlights.push(`金額不整合の注意件数: ${mismatchItems.length}件`);
  }
  if (highlights.length === 0 && periodItems.length > 0) {
    highlights.push('特筆すべき高額支出・差戻し・支払期限超過・重複疑いは検出されていません。');
  }

  const autoSummaryLines: string[] = [];
  if (periodItems.length === 0) {
    autoSummaryLines.push(
      `対象期間（${options.periodStart} 〜 ${options.periodEnd}）に該当する精算実績データはありません（件数0件・金額¥0）。`
    );
  } else {
    autoSummaryLines.push(
      `対象期間（${options.periodStart} 〜 ${options.periodEnd}）の有効精算件数は ${totals.count}件、税込合計は ¥${totals.totalInclTax.toLocaleString()}（税抜 ¥${totals.subtotalExclTax.toLocaleString()} / 消費税 ¥${totals.taxAmount.toLocaleString()}）です。`
    );
    if (byCategory[0]) {
      autoSummaryLines.push(
        `最大勘定科目は「${byCategory[0].label}」（¥${byCategory[0].totalInclTax.toLocaleString()} / ${byCategory[0].count}件）です。`
      );
    }
    if (topVendors[0]) {
      autoSummaryLines.push(
        `最大支払先は「${topVendors[0].label}」（¥${topVendors[0].totalInclTax.toLocaleString()} / ${topVendors[0].count}件）です。`
      );
    }
    if (prevPeriodDiffPct !== null && prevPeriodTotalInclTax !== null) {
      const sign = prevPeriodDiffPct >= 0 ? '+' : '';
      autoSummaryLines.push(
        `直前の同期間（${prevStart} 〜 ${prevEnd}・¥${prevPeriodTotalInclTax.toLocaleString()}）比で ${sign}${prevPeriodDiffPct}% となりました。`
      );
    } else {
      autoSummaryLines.push(
        `直前の同期間（${prevStart} 〜 ${prevEnd}）に比較対象データがないため、前期間比は算出対象外です。`
      );
    }
    autoSummaryLines.push(
      `承認・支払状況：承認済 ${statusCounts.approved}件 / 支払済 ${statusCounts.paid}件 / 申請中 ${statusCounts.submitted}件 / 下書き ${statusCounts.draft}件 / 差戻し ${statusCounts.rejected}件。`
    );
  }

  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`.replace(
    /[^a-zA-Z0-9_\-]/g,
    '_'
  );

  return {
    id: reportId,
    workspaceId: options.workspaceId,
    title:
      (options.title || '').trim().slice(0, BLUEPRINT_CONSTRAINTS.REPORT_TITLE_MAX) ||
      `経費精算実績報告書（${options.periodStart}〜${options.periodEnd}）`,
    periodStart: options.periodStart,
    periodEnd: options.periodEnd,
    departmentFilter: dept,
    projectFilter: proj,
    applicantFilter: appl,
    expenseCount: totals.count,
    totalInclTax: totals.totalInclTax,
    subtotalExclTax: totals.subtotalExclTax,
    taxAmount: totals.taxAmount,
    prevPeriodTotalInclTax,
    prevPeriodDiffPct,
    byCategory,
    byDepartment,
    byMonth,
    topVendors,
    statusCounts,
    highlights,
    autoSummary: autoSummaryLines.join('\n').slice(0, BLUEPRINT_CONSTRAINTS.REPORT_SUMMARY_MAX),
    manualNotes: '',
    sourceExpenseIds: periodItems.slice(0, BLUEPRINT_CONSTRAINTS.REPORT_SOURCE_IDS_MAX).map((e) => e.id),
    sourceExpenseCount: periodItems.length,
    createdBy: options.createdBy,
    createdByName: options.createdByName,
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = normalizeDisplayText(String(value ?? '').replace(/\r\n|\r|\n/g, ' '));
  const neutralized = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildExpensesCsv(list: ExpenseRecord[]): string {
  const header = [
    '受付番号',
    'ステータス',
    '支払状況',
    '書類種別',
    '発行日',
    '支払期限',
    '支払先・発行者',
    'インボイス登録番号',
    '税抜額',
    '消費税額',
    '税率区分',
    '税込合計',
    '通貨',
    '支払方法',
    '勘定科目',
    '部門',
    'プロジェクト',
    '申請者',
    '摘要',
    '読取手段',
    '画像ハッシュ(SHA-256)',
    '承認者',
    '差戻し理由',
  ];
  const rows = list.map((e) =>
    [
      formatExpenseReceiptNumber(e.id),
      EXPENSE_STATUS_LABELS[e.status],
      EXPENSE_PAYMENT_STATUS_LABELS[e.paymentStatus],
      EXPENSE_DOC_TYPE_LABELS[e.docType],
      e.issueDate,
      e.dueDate || '—',
      e.vendorName,
      e.invoiceNumber || '—',
      e.subtotalExclTax,
      e.taxAmount,
      EXPENSE_TAX_RATE_LABELS[e.taxRateType],
      e.totalInclTax,
      e.currency,
      EXPENSE_PAYMENT_METHOD_LABELS[e.paymentMethod],
      e.accountCategory,
      e.department,
      e.project,
      e.applicantName,
      e.summary,
      e.extractionSource === 'gemini' ? 'Gemini画像読取' : e.extractionSource === 'fallback_manual' ? 'フォールバック手入力' : '手入力',
      e.imageHash || '—',
      e.approvedByName || e.approvedBy || '—',
      e.rejectionReason || '—',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function buildExpenseReportCsv(report: ExpenseReport): string {
  const lines: string[] = [];
  lines.push(['項目', '内容'].map(escapeCsvCell).join(','));
  lines.push(['タイトル', report.title].map(escapeCsvCell).join(','));
  lines.push(['対象期間', `${report.periodStart} 〜 ${report.periodEnd}`].map(escapeCsvCell).join(','));
  lines.push(['部門フィルタ', report.departmentFilter === 'all' ? '全部門' : report.departmentFilter].map(escapeCsvCell).join(','));
  lines.push(['プロジェクトフィルタ', report.projectFilter === 'all' ? '全プロジェクト' : report.projectFilter].map(escapeCsvCell).join(','));
  lines.push(['申請者フィルタ', report.applicantFilter === 'all' ? '全申請者' : report.applicantFilter].map(escapeCsvCell).join(','));
  lines.push(['有効件数', report.expenseCount].map(escapeCsvCell).join(','));
  lines.push(['税込合計', report.totalInclTax].map(escapeCsvCell).join(','));
  lines.push(['税抜合計', report.subtotalExclTax].map(escapeCsvCell).join(','));
  lines.push(['消費税合計', report.taxAmount].map(escapeCsvCell).join(','));
  lines.push(['前期間比(%)', report.prevPeriodDiffPct !== null ? `${report.prevPeriodDiffPct}%` : '比較対象なし'].map(escapeCsvCell).join(','));
  lines.push('');
  lines.push(['勘定科目別', '件数', '税抜額', '消費税額', '税込合計'].map(escapeCsvCell).join(','));
  for (const row of report.byCategory) {
    lines.push([row.label, row.count, row.subtotalExclTax, row.taxAmount, row.totalInclTax].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push(['部門別', '件数', '税抜額', '消費税額', '税込合計'].map(escapeCsvCell).join(','));
  for (const row of report.byDepartment) {
    lines.push([row.label, row.count, row.subtotalExclTax, row.taxAmount, row.totalInclTax].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push(['主要支払先', '件数', '税抜額', '消費税額', '税込合計'].map(escapeCsvCell).join(','));
  for (const row of report.topVendors) {
    lines.push([row.label, row.count, row.subtotalExclTax, row.taxAmount, row.totalInclTax].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push(['要約文', report.autoSummary].map(escapeCsvCell).join(','));
  if (report.manualNotes) {
    lines.push(['所見・補足', report.manualNotes].map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}
