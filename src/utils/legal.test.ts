import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { SupportTicket } from '../types/cloud';
import {
  buildSupportMailtoHref,
  buildSupportTicketNumber,
  buildSupportTicketsCsv,
  filterSupportTickets,
  formatFirestoreDateTime,
  INTERNAL_SUPPORT_CATEGORIES,
  LEGAL_DOCUMENT_VERSION,
  LEGAL_REVISION_DATE,
  SUPPORT_BODY_TEMPLATES,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_SUBJECT_TEMPLATES,
} from './legal';

test('internal legal metadata uses 2026-12-19 internal version and removes tokusho/paid copy', () => {
  assert.equal(LEGAL_REVISION_DATE, '2026-12-19');
  assert.equal(LEGAL_DOCUMENT_VERSION, 'v2026.12.19-internal');

  const modalSrc = fs.readFileSync('src/components/LegalSupportModal.tsx', 'utf8');
  assert.doesNotMatch(modalSrc, /特定商取引法表記/);
  assert.doesNotMatch(modalSrc, /280,000|4,800/);
  assert.doesNotMatch(modalSrc, /092-000-0000|福岡市〇〇/);
  assert.doesNotMatch(modalSrc, /営業日以内/);
});

test('internal support categories exclude retired paid/tokusho categories while keeping legacy display labels', () => {
  assert.deepEqual(INTERNAL_SUPPORT_CATEGORIES, [
    'inquiry',
    'privacy_request',
    'cancellation',
    'bug_other',
  ]);
  assert.ok(SUPPORT_CATEGORY_LABELS.paid_consultation);
  assert.ok(SUPPORT_CATEGORY_LABELS.tokusho_disclosure);

  const num = buildSupportTicketNumber(new Date('2026-12-19T05:00:00Z'), 'ab12');
  assert.match(num, /^INQ-20261219-AB12$/);

  const href = buildSupportMailtoHref(
    'inquiry',
    SUPPORT_SUBJECT_TEMPLATES.inquiry,
    SUPPORT_BODY_TEMPLATES.inquiry
  );
  assert.ok(href.startsWith('mailto:asi.tomoa@gmail.com?subject='));
});

test('formatFirestoreDateTime formats timestamp objects cleanly', () => {
  assert.equal(formatFirestoreDateTime(undefined), '—');
  const formatted = formatFirestoreDateTime({ seconds: 1797400000, nanoseconds: 0 });
  assert.match(formatted, /2026/);
});

test('filterSupportTickets and buildSupportTicketsCsv handle internal categories, replies, and escaping safely', () => {
  const tickets: SupportTicket[] = [
    {
      id: 'inq_1',
      ticketNumber: 'INQ-20261219-ABCD',
      uid: 'u1',
      email: 'member1@example.jp',
      displayName: '社内メンバーA',
      category: 'privacy_request',
      subject: '登録情報の確認依頼',
      message: '+開示を希望します',
      status: 'resolved',
      replyMessage: '社内確認の結果をメールで送付しました。',
      repliedAt: { seconds: 1797403600, nanoseconds: 0 },
      createdAt: { seconds: 1797400000, nanoseconds: 0 },
    },
    {
      id: 'inq_2',
      ticketNumber: 'INQ-20261219-EFGH',
      uid: 'u2',
      email: 'member2@example.jp',
      displayName: '社内メンバーB',
      category: 'cancellation',
      subject: '利用停止申請',
      message: '異動のためアカウント停止を希望',
      status: 'received',
      createdAt: { seconds: 1797400000, nanoseconds: 0 },
    },
  ];

  assert.equal(filterSupportTickets(tickets, '', 'privacy_request', 'all').length, 1);
  assert.equal(filterSupportTickets(tickets, '利用停止申請', 'all', 'received').length, 1);

  const csv = buildSupportTicketsCsv(tickets);
  assert.ok(csv.includes('管理者回答'));
  assert.ok(csv.includes(`"'+開示を希望します"`));
  assert.ok(csv.includes('社内確認の結果をメールで送付しました。'));
});
