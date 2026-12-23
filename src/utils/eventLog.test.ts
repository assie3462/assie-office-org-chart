import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEventLogCopyText,
  formatMetadataRows,
  sanitizeEventLogDetail,
  sanitizeEventLogValue,
} from './eventLog';

test('sanitizeEventLogValue redacts secrets, tokens, API keys, and masks emails', () => {
  const raw = {
    action: 'update',
    apiKey: 'secret-value',
    access_token: 'tok_123',
    passwordHash: 'abc',
    contactEmail: 'alice@example.com',
    nested: {
      authorization: 'Bearer xyz',
      note: '連絡先: bob.smith@company.jp',
    },
  };
  const safe = sanitizeEventLogValue(raw) as Record<string, unknown>;
  assert.equal(safe.apiKey, '[非表示]');
  assert.equal(safe.access_token, '[非表示]');
  assert.equal(safe.passwordHash, '[非表示]');
  assert.equal(safe.contactEmail, 'a***@example.com');
  const nested = safe.nested as Record<string, unknown>;
  assert.equal(nested.authorization, '[非表示]');
  assert.equal(nested.note, '連絡先: b***@company.jp');
});

test('sanitizeEventLogDetail normalizes ASSIE brand text and keeps IDs', () => {
  const safe = sanitizeEventLogDetail({
    id: 'log_01',
    sourceLabel: '監査ログ',
    occurredAt: '2026-12-19 10:00',
    eventType: '組織図更新',
    actor: '山田 太郎',
    workspace: 'ASSIE Productions - Fukuoka',
    summary: 'ASSIE の組織図を更新しました。',
    metadata: { source: 'cloud', token: 'hidden' },
  });
  assert.equal(safe.workspace, '［ assie ，Productions - Fukuoka ．］');
  assert.equal(safe.summary, 'assie , の組織図を更新しました。');
  assert.equal((safe.metadata as Record<string, unknown>).token, '[非表示]');
});

test('formatMetadataRows and buildEventLogCopyText output safe structured text', () => {
  const detail = {
    id: 'evt_99',
    sourceLabel: '稼働モニター',
    occurredAt: '2026-12-19 10:05:00',
    eventType: '承認ゲート',
    status: '完了',
    actor: 'Neon',
    targetLabel: '組織全体',
    summary: '点検完了',
    relatedIds: [{ label: '受付番号', value: 'DOC-123' }],
    metadata: { engine: 'internal', apiKey: 'must-hide' },
  };
  const rows = formatMetadataRows(detail.metadata);
  assert.deepEqual(rows, [
    { key: 'engine', value: 'internal' },
    { key: 'apiKey', value: '[非表示]' },
  ]);
  const copy = buildEventLogCopyText(detail);
  assert.ok(copy.includes('ログID: evt_99'));
  assert.ok(copy.includes('受付番号=DOC-123'));
  assert.ok(copy.includes('[非表示]'));
  assert.ok(!copy.includes('must-hide'));
});

test('sanitizeEventLogDetail preserves generated documents safely and includes them in copy text', () => {
  const safe = sanitizeEventLogDetail({
    id: 'evt_doc_1',
    sourceLabel: '稼働モニター',
    occurredAt: '2026-12-22 12:00:00',
    eventType: '完了',
    actor: 'Jenny（調査）',
    summary: 'リストを更新しました。',
    document: {
      title: 'ASSIE 調査リスト',
      docType: '調査レポート',
      createdBy: 'Jenny（調査）',
      createdAt: '2026-12-22 12:00:00',
      statusLabel: '社内確認用',
      sections: [
        { heading: '対象', body: '連絡先 test@example.com を含む調査メモ' },
        { heading: '', body: '   ' },
      ],
      note: 'ASSIE 社内用',
    },
  });
  assert.ok(safe.document);
  assert.equal(safe.document.title, 'assie , 調査リスト');
  assert.equal(safe.document.sections.length, 1);
  assert.equal(safe.document.sections[0].body, '連絡先 t***@example.com を含む調査メモ');
  assert.equal(safe.document.note, 'assie , 社内用');

  const copy = buildEventLogCopyText(safe);
  assert.ok(copy.includes('--- 生成された書類 ---'));
  assert.ok(copy.includes('■ assie , 調査リスト'));
  assert.ok(copy.includes('【対象】'));
  assert.ok(copy.includes('t***@example.com'));
  assert.ok(!copy.includes('test@example.com'));
});
