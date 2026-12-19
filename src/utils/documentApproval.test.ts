import test from 'node:test';
import assert from 'node:assert/strict';
import type { ApprovalDocument, ExpenseRecord } from '../types/cloud';
import {
  buildExpensePrefillFromDocument,
  countInboxPending,
  DOC_ATTACHMENT_LIMITS,
  filterAndSortApprovalDocuments,
  findDuplicateDocumentHash,
  findDuplicateExpenseForDocument,
  getDocumentPermissions,
  isDocumentOverdue,
  parseDocumentTypeFromOcrText,
  reassembleDataUrlFromChunks,
  splitDataUrlIntoChunks,
  validateAttachmentBatch,
} from './documentApproval';

function makeDoc(overrides: Partial<ApprovalDocument> = {}): ApprovalDocument {
  return {
    id: 'doc_1',
    workspaceId: 'ws_1',
    docType: 'invoice',
    title: 'パンフレット印刷請求書',
    issuerOrRecipient: '福岡印刷株式会社',
    issueDate: '2026-12-10',
    dueDate: '2026-12-25',
    amountInclTax: 33000,
    taxAmount: 3000,
    summary: 'テスト摘要',
    applicantUid: 'user_a',
    applicantName: '申請者A',
    department: '制作・開発',
    project: '医療・福祉Web制作',
    approverUid: 'admin_b',
    approverName: '管理者B',
    priority: 'normal',
    status: 'submitted',
    attachments: [
      {
        id: 'att_1',
        fileName: 'inv.jpg',
        mimeType: 'image/jpeg',
        originalSizeBytes: 500000,
        compressedSizeBytes: 120000,
        sha256Hash: 'hash_abc123',
        chunkCount: 1,
        width: 1200,
        height: 1600,
      },
    ],
    extractionSource: 'tesseract',
    confidenceFlags: {},
    history: [],
    ...overrides,
  };
}

test('splitDataUrlIntoChunks and reassembleDataUrlFromChunks round-trip cleanly and detect missing chunks', () => {
  const fakeDataUrl = 'data:image/jpeg;base64,' + 'A'.repeat(250_000);
  const chunks = splitDataUrlIntoChunks('doc_1', 'att_1', fakeDataUrl, 100_000);
  assert.equal(chunks.length, 3);
  assert.equal(reassembleDataUrlFromChunks(chunks, 'att_1'), fakeDataUrl);

  assert.throws(() => reassembleDataUrlFromChunks(chunks.slice(0, 2), 'att_1'), /欠損/);
  assert.throws(
    () =>
      splitDataUrlIntoChunks(
        'doc_1',
        'att_huge',
        'X'.repeat(DOC_ATTACHMENT_LIMITS.CHUNK_CHAR_SIZE * 5)
      ),
    /上限/
  );
});

test('validateAttachmentBatch enforces Spark-free per-file count, per-file size, and total size caps', () => {
  const ok = validateAttachmentBatch([], [150_000, 150_000]);
  assert.equal(ok.allowed, true);
  assert.equal(ok.totalBytes, 300_000);

  const tooBigSingle = validateAttachmentBatch([], [350_000]);
  assert.equal(tooBigSingle.allowed, false);

  const tooMany = validateAttachmentBatch(
    [1, 2, 3, 4].map((i) => ({
      id: `a${i}`,
      fileName: `f${i}.jpg`,
      mimeType: 'image/jpeg',
      originalSizeBytes: 100_000,
      compressedSizeBytes: 50_000,
      sha256Hash: `h${i}`,
      chunkCount: 1,
      width: 1200,
      height: 1600,
    })),
    [50_000, 50_000]
  );
  assert.equal(tooMany.allowed, false);

  const tooHeavyTotal = validateAttachmentBatch(
    [1, 2, 3].map((i) => ({
      id: `a${i}`,
      fileName: `f${i}.jpg`,
      mimeType: 'image/jpeg',
      originalSizeBytes: 500_000,
      compressedSizeBytes: 280_000,
      sha256Hash: `h${i}`,
      chunkCount: 2,
      width: 1200,
      height: 1600,
    })),
    [120_000]
  );
  assert.equal(tooHeavyTotal.allowed, false);
});

test('getDocumentPermissions enforces strict self-approval ban even for global admins', () => {
  const selfSubmitted = makeDoc({ applicantUid: 'admin_self', approverUid: 'admin_self' });
  const permsSelf = getDocumentPermissions(selfSubmitted, 'admin_self', 'admin', 'admin', false);
  assert.equal(permsSelf.canApprove, false);
  assert.equal(permsSelf.canReturnOrReject, false);
  assert.equal(permsSelf.isSelfApprovalBlocked, true);

  const otherSubmitted = makeDoc({ applicantUid: 'user_a', approverUid: 'admin_b' });
  const permsReviewer = getDocumentPermissions(otherSubmitted, 'admin_b', 'viewer', 'admin', false);
  assert.equal(permsReviewer.canApprove, true);
  assert.equal(permsReviewer.canReturnOrReject, true);

  const permsViewer = getDocumentPermissions(otherSubmitted, 'user_c', 'viewer', 'viewer', false);
  assert.equal(permsViewer.canApprove, false);
  assert.equal(permsViewer.canEdit, false);

  const approvedInvoice = makeDoc({ status: 'approved', docType: 'invoice', applicantUid: 'user_a' });
  const permsHandOff = getDocumentPermissions(approvedInvoice, 'user_a', 'viewer', 'viewer', false);
  assert.equal(permsHandOff.canHandOffToExpense, true);

  const alreadyLinked = makeDoc({ status: 'approved', docType: 'invoice', linkedExpenseId: 'exp_99' });
  assert.equal(
    getDocumentPermissions(alreadyLinked, 'user_a', 'viewer', 'viewer', false).canHandOffToExpense,
    false
  );
});

test('filters, overdue flags, inbox counts, and due-date sorting work accurately', () => {
  const docs = [
    makeDoc({ id: 'd_late', dueDate: '2026-12-10', priority: 'normal', status: 'submitted', approverUid: 'admin_b' }),
    makeDoc({ id: 'd_soon', dueDate: '2026-12-20', priority: 'urgent', status: 'submitted', approverUid: 'admin_b' }),
    makeDoc({ id: 'd_nodue', dueDate: undefined, priority: 'low', status: 'draft', applicantUid: 'user_a' }),
    makeDoc({ id: 'd_done', dueDate: '2026-12-01', status: 'approved', approverUid: 'admin_b' }),
  ];

  assert.equal(isDocumentOverdue(docs[0], '2026-12-19'), true);
  assert.equal(isDocumentOverdue(docs[3], '2026-12-19'), false);
  assert.equal(countInboxPending(docs, 'admin_b', true), 2);

  const inbox = filterAndSortApprovalDocuments(docs, {
    view: 'inbox',
    actorUid: 'admin_b',
    isManager: true,
    searchQuery: '',
    docType: 'all',
    status: 'all',
    department: 'all',
    dateFrom: '',
    dateTo: '',
    overdueOnly: false,
    todayIso: '2026-12-19',
  });
  assert.deepEqual(
    inbox.map((d) => d.id),
    ['d_late', 'd_soon']
  );

  const overdueOnly = filterAndSortApprovalDocuments(docs, {
    view: 'all',
    actorUid: 'admin_b',
    isManager: true,
    searchQuery: '',
    docType: 'all',
    status: 'all',
    department: 'all',
    dateFrom: '',
    dateTo: '',
    overdueOnly: true,
    todayIso: '2026-12-19',
  });
  assert.deepEqual(
    overdueOnly.map((d) => d.id),
    ['d_late']
  );

  // Non-manager cannot list 'all'
  const allAsViewer = filterAndSortApprovalDocuments(docs, {
    view: 'all',
    actorUid: 'user_c',
    isManager: false,
    searchQuery: '',
    docType: 'all',
    status: 'all',
    department: 'all',
    dateFrom: '',
    dateTo: '',
    overdueOnly: false,
    todayIso: '2026-12-19',
  });
  assert.equal(allAsViewer.length, 0);
});

test('detects duplicate expense records and duplicate document hashes and builds safe prefill', () => {
  const doc = makeDoc();
  const expenses: ExpenseRecord[] = [
    {
      id: 'exp_dup',
      workspaceId: 'ws_1',
      applicantUid: 'user_a',
      applicantName: '申請者A',
      docType: 'invoice',
      issueDate: '2026-12-10',
      vendorName: '福岡印刷株式会社',
      lineItems: [],
      subtotalExclTax: 30000,
      taxAmount: 3000,
      taxRateType: '10',
      totalInclTax: 33000,
      currency: 'JPY',
      paymentMethod: 'bank_transfer',
      paymentStatus: 'unpaid',
      accountCategory: '外注費',
      department: '制作・開発',
      project: '医療・福祉Web制作',
      summary: '既存登録',
      status: 'submitted',
      extractionSource: 'manual',
      imageHash: 'hash_abc123',
      confidenceFlags: {},
      validationWarnings: [],
    },
  ];
  assert.equal(findDuplicateExpenseForDocument(doc, expenses)?.id, 'exp_dup');
  assert.equal(findDuplicateDocumentHash('hash_abc123', [doc], 'other_doc')?.id, 'doc_1');
  assert.equal(findDuplicateDocumentHash('hash_abc123', [doc], 'doc_1'), null);

  assert.equal(parseDocumentTypeFromOcrText('社内備品購入申請書'), 'application');
  assert.equal(parseDocumentTypeFromOcrText('御見積書'), 'estimate');
  assert.equal(parseDocumentTypeFromOcrText('業務委託契約書'), 'contract');
  assert.equal(parseDocumentTypeFromOcrText('御請求書'), 'invoice');

  const prefill = buildExpensePrefillFromDocument(doc, 'user_a', '申請者A');
  assert.equal(prefill.totalInclTax, 33000);
  assert.equal(prefill.imageHash, 'hash_abc123');
});
