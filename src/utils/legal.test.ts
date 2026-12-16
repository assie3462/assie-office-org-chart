import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildSupportMailtoHref,
  buildSupportTicketNumber,
  CANONICAL_PRICING,
  formatFirestoreDateTime,
  LEGAL_DOCUMENT_VERSION,
  LEGAL_REVISION_DATE,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_SUBJECT_TEMPLATES,
  UNCONFIRMED_LEGAL_DISCLOSURES,
} from './legal';

test('legal metadata specifies P0 version and 2026-12-16 revision date consistently', () => {
  assert.equal(LEGAL_REVISION_DATE, '2026-12-16');
  assert.match(LEGAL_DOCUMENT_VERSION, /^v2026\.12\.16/);
  assert.ok(UNCONFIRMED_LEGAL_DISCLOSURES.length >= 4);
});

test('canonical pricing matches existing WebDesignPipeline and Billing figures without 280,000 mismatch', () => {
  assert.equal(CANONICAL_PRICING.saasFreeMonthlyJpy, 0);
  assert.equal(CANONICAL_PRICING.saasPaidMonthlyJpy, 4800);
  assert.equal(CANONICAL_PRICING.webLightPackJpy, 180000);
  assert.equal(CANONICAL_PRICING.webStandardPackJpy, 350000);

  const modalSrc = fs.readFileSync('src/components/LegalSupportModal.tsx', 'utf8');
  assert.doesNotMatch(modalSrc, /280,000/);
  assert.doesNotMatch(modalSrc, /092-000-0000|福岡市〇〇/);
});

test('support ticket helpers generate clean receipt numbers and mailto URLs', () => {
  const num = buildSupportTicketNumber(new Date('2026-12-16T05:00:00Z'), 'ab12');
  assert.match(num, /^SUP-2026121[56]-AB12$/);

  const href = buildSupportMailtoHref(
    'cancellation',
    SUPPORT_SUBJECT_TEMPLATES.cancellation,
    'テスト本文'
  );
  assert.ok(href.startsWith('mailto:asi.tomoa@gmail.com?subject='));
  assert.equal(Object.keys(SUPPORT_CATEGORY_LABELS).length, 5);
});

test('formatFirestoreDateTime handles seconds, Dates, and missing values safely', () => {
  assert.equal(formatFirestoreDateTime(undefined), '記録中...');
  const formatted = formatFirestoreDateTime({ seconds: 1797400000, nanoseconds: 0 });
  assert.match(formatted, /2026/);
});
