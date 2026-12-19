import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExpenseReport,
  buildExpenseReportCsv,
  buildExpensesCsv,
  computeExpenseTotals,
  defaultPaymentStatusForDocType,
  detectDuplicateExpense,
  filterExpenses,
  formatExpenseReceiptNumber,
  getExpensePermissions,
  isValidInvoiceNumber,
  normalizeAmount,
  normalizeDateString,
  normalizeExtractedExpense,
  normalizeInvoiceNumber,
  recalculateTaxFromTotal,
  validateExpenseRecord,
} from './expense';
import type { ExpenseRecord } from '../types/cloud';

function makeSample(overrides: Partial<ExpenseRecord> = {}): ExpenseRecord {
  const base = normalizeExtractedExpense(
    {
      docType: 'receipt',
      issueDate: '2026-12-10',
      vendorName: '博多ステーショナリー株式会社',
      invoiceNumber: 'T1234567890123',
      subtotalExclTax: 1000,
      taxAmount: 100,
      taxRateType: '10',
      totalInclTax: 1100,
      currency: 'JPY',
      paymentMethod: 'card',
      accountCategory: '消耗品費',
      department: '制作・開発',
      project: 'fukuoka.website',
      summary: 'コピー用紙購入',
      extractionSource: 'gemini',
      confidenceFlags: {
        issueDate: 'high',
        vendorName: 'high',
        totalInclTax: 'high',
      },
    },
    'u_alice',
    'Alice',
    'ws_1',
    { imageHash: 'abc123hash', imageFileName: 'receipt.jpg', imageSizeBytes: 20480 }
  );
  return { ...base, ...overrides };
}

test('normalizes dates, currency amounts, and qualified invoice numbers', () => {
  assert.equal(normalizeDateString('2026年12月5日'), '2026-12-05');
  assert.equal(normalizeDateString('2026/1/9'), '2026-01-09');
  assert.equal(normalizeDateString('not-a-date'), '');
  assert.equal(normalizeAmount('¥12,345円'), 12345);
  assert.equal(normalizeAmount(-500), 0);
  assert.equal(normalizeInvoiceNumber('t 1234567890123'), 'T1234567890123');
  assert.equal(isValidInvoiceNumber('T1234567890123'), true);
  assert.equal(isValidInvoiceNumber('T12345'), false);
  assert.equal(defaultPaymentStatusForDocType('invoice'), 'unpaid');
  assert.equal(defaultPaymentStatusForDocType('receipt'), 'paid');
  assert.equal(defaultPaymentStatusForDocType('slip'), 'paid');
});

test('recalculates tax from tax-included totals accurately', () => {
  assert.deepEqual(recalculateTaxFromTotal(1100, '10'), {
    subtotalExclTax: 1000,
    taxAmount: 100,
  });
  assert.deepEqual(recalculateTaxFromTotal(1080, '8'), {
    subtotalExclTax: 1000,
    taxAmount: 80,
  });
  assert.deepEqual(recalculateTaxFromTotal(5000, 'exempt'), {
    subtotalExclTax: 5000,
    taxAmount: 0,
  });
});

test('detects validation warnings for mismatches, bad invoice numbers, and missing invoice due date', () => {
  const rec = makeSample({
    docType: 'invoice',
    dueDate: undefined,
    invoiceNumber: 'T999',
    subtotalExclTax: 1000,
    taxAmount: 100,
    totalInclTax: 1500,
    lineItems: [{ name: '印刷代', qty: 1, unitPrice: 900, amount: 900, taxRate: '10' }],
  });
  const warnings = validateExpenseRecord(rec);
  assert.ok(warnings.some((w) => w.includes('金額不整合')));
  assert.ok(warnings.some((w) => w.includes('明細合計')));
  assert.ok(warnings.some((w) => w.includes('インボイス登録番号')));
  assert.ok(warnings.some((w) => w.includes('支払期限')));
});

test('detects duplicates by SHA-256 hash or normalized date+amount+vendor while ignoring cancelled', () => {
  const existing = makeSample({ id: 'exp_1', status: 'submitted', imageHash: 'hash_same' });
  const cancelled = makeSample({ id: 'exp_2', status: 'cancelled', imageHash: 'hash_cancelled' });

  const dupHash = detectDuplicateExpense(
    { id: 'exp_new', imageHash: 'hash_same', issueDate: '2026-12-20', totalInclTax: 9999, vendorName: '別会社' },
    [existing, cancelled]
  );
  assert.equal(dupHash?.reason, 'hash');
  assert.equal(dupHash?.duplicate.id, 'exp_1');

  const dupFields = detectDuplicateExpense(
    { id: 'exp_new2', imageHash: 'diff_hash', issueDate: '2026-12-10', totalInclTax: 1100, vendorName: '（株）博多ステーショナリー' },
    [existing, cancelled]
  );
  assert.equal(dupFields?.reason, 'fields');

  const notDupCancelled = detectDuplicateExpense(
    { id: 'exp_new3', imageHash: 'hash_cancelled', issueDate: '2026-12-01', totalInclTax: 500, vendorName: '別店' },
    [cancelled]
  );
  assert.equal(notDupCancelled, null);
});

test('enforces strict role separation and blocks WS admin self-approval', () => {
  const ownSubmitted = makeSample({ applicantUid: 'u_ws_admin', status: 'submitted' });
  const otherSubmitted = makeSample({ applicantUid: 'u_other', status: 'submitted' });

  // Viewer cannot approve
  const viewerPerms = getExpensePermissions(otherSubmitted, 'u_viewer', 'viewer', 'viewer');
  assert.equal(viewerPerms.canApproveOrReject, false);
  assert.equal(viewerPerms.canMarkPaid, false);

  // WS Admin CANNOT self-approve
  const wsSelf = getExpensePermissions(ownSubmitted, 'u_ws_admin', 'viewer', 'admin');
  assert.equal(wsSelf.canApproveOrReject, false);
  assert.equal(wsSelf.canCancel, true);
  assert.ok(wsSelf.selfApprovalBlockedReason?.includes('自己承認できません'));

  // WS Admin CAN approve others
  const wsOther = getExpensePermissions(otherSubmitted, 'u_ws_admin', 'viewer', 'admin');
  assert.equal(wsOther.canApproveOrReject, true);

  // Global Admin can approve own with internal-control warning
  const globalSelf = getExpensePermissions(ownSubmitted, 'u_ws_admin', 'admin', 'admin');
  assert.equal(globalSelf.canApproveOrReject, true);
  assert.ok(globalSelf.selfApprovalBlockedReason?.includes('内部統制上'));

  // Approved -> paid only by approver (not WS admin self)
  const ownApproved = makeSample({ applicantUid: 'u_ws_admin', status: 'approved' });
  assert.equal(getExpensePermissions(ownApproved, 'u_ws_admin', 'viewer', 'admin').canMarkPaid, false);
  assert.equal(getExpensePermissions(ownApproved, 'u_ws_admin', 'admin', 'admin').canMarkPaid, true);
  assert.equal(getExpensePermissions(ownApproved, 'u_other_admin', 'viewer', 'admin').canMarkPaid, true);
});

test('filters expenses, computes totals, and builds zero-fabrication achievement reports', () => {
  const prevItem = makeSample({
    id: 'exp_prev',
    issueDate: '2026-11-15',
    totalInclTax: 2000,
    subtotalExclTax: 1818,
    taxAmount: 182,
    status: 'paid',
    paymentStatus: 'paid',
  });
  const currHigh = makeSample({
    id: 'exp_curr1',
    issueDate: '2026-12-05',
    vendorName: '福岡印刷',
    accountCategory: '外注費',
    totalInclTax: 55000,
    subtotalExclTax: 50000,
    taxAmount: 5000,
    docType: 'invoice',
    dueDate: '2026-12-10',
    paymentStatus: 'unpaid',
    status: 'approved',
  });
  const currCancel = makeSample({
    id: 'exp_cancel',
    issueDate: '2026-12-06',
    totalInclTax: 99999,
    status: 'cancelled',
  });

  const filtered = filterExpenses([prevItem, currHigh, currCancel], {
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    searchQuery: '福岡',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'exp_curr1');

  const totals = computeExpenseTotals([currHigh, currCancel]);
  assert.equal(totals.count, 1);
  assert.equal(totals.totalInclTax, 55000);
  assert.equal(totals.unpaidTotal, 55000);
  assert.equal(totals.paidTotal, 0);

  const report = buildExpenseReport([prevItem, currHigh, currCancel], {
    workspaceId: 'ws_1',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    createdBy: 'u_alice',
    createdByName: 'Alice',
    todayIso: '2026-12-19',
  });
  assert.equal(report.expenseCount, 1);
  assert.equal(report.totalInclTax, 55000);
  assert.equal(report.prevPeriodTotalInclTax, 2000);
  assert.equal(report.prevPeriodDiffPct, 2650);
  assert.ok(report.highlights.some((h) => h.includes('高額支出')));
  assert.ok(report.highlights.some((h) => h.includes('支払期限超過')));
  assert.deepEqual(report.sourceExpenseIds, ['exp_curr1']);

  const emptyReport = buildExpenseReport([], {
    workspaceId: 'ws_1',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    createdBy: 'u_alice',
    createdByName: 'Alice',
  });
  assert.equal(emptyReport.expenseCount, 0);
  assert.equal(emptyReport.prevPeriodTotalInclTax, null);
  assert.equal(emptyReport.prevPeriodDiffPct, null);
  assert.ok(emptyReport.autoSummary.includes('0件'));
});

test('neutralizes CSV formula injection in expense and report exports', () => {
  const malicious = makeSample({
    id: 'exp_csv1',
    vendorName: '=SUM(A1:A2)',
    summary: '@CMD|calc',
  });
  const csv = buildExpensesCsv([malicious]);
  assert.ok(csv.includes('"\'=SUM(A1:A2)"'));
  assert.ok(csv.includes('"\'@CMD|calc"'));
  assert.ok(csv.includes(formatExpenseReceiptNumber('exp_csv1')));

  const rep = buildExpenseReport([malicious], {
    workspaceId: 'ws_1',
    title: '+malicious_title',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    createdBy: 'u_alice',
    createdByName: 'Alice',
  });
  const repCsv = buildExpenseReportCsv(rep);
  assert.ok(repCsv.includes('"\'+malicious_title"'));
});
