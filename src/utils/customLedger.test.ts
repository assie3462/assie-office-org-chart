import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultLedgerTemplates,
  evaluateCalculatedField,
  generateRecordChanges,
  exportLedgerRecordsToCsv,
  parseLedgerRecordsFromCsv,
  checkLedgerPermissions,
  syncApprovalDocToLedger,
} from './customLedger';
import type { LedgerApp, LedgerRecord, ApprovalDocument } from '../types/cloud';

describe('Custom Ledger Utilities', () => {
  test('creates 4 default templates with required fields', () => {
    const templates = createDefaultLedgerTemplates('ws_test', 'u1', 'Admin');
    assert.strictEqual(templates.length, 4);
    assert.strictEqual(templates[0].title, '顧客台帳');
    assert.strictEqual(templates[1].title, '案件・商談台帳');
    assert.strictEqual(templates[2].title, '備品・固定資産台帳');
    assert.strictEqual(templates[3].title, '問い合わせ台帳');
  });

  test('evaluates calculated field formulas safely', () => {
    const values = {
      unit_price: 1500,
      qty: 3,
      tax_rate: 0.1,
    };

    // Subtotal: 1500 * 3 = 4500
    const subtotal = evaluateCalculatedField('unit_price * qty', values);
    assert.strictEqual(subtotal, 4500);

    // Total incl tax: (1500 * 3) + 450 = 4950
    const total = evaluateCalculatedField('unit_price * qty + 450', values);
    assert.strictEqual(total, 4950);

    // Invalid expression returns 0 safely without error
    const invalid = evaluateCalculatedField('alert("hack")', values);
    assert.strictEqual(invalid, 0);
  });

  test('generates record change history audit entry', () => {
    const fields = [
      { id: 'f1', code: 'company_name', label: '企業名', type: 'single_line_text' as const, required: true },
      { id: 'f2', code: 'status', label: '状態', type: 'select' as const, required: false },
    ];
    const oldValues = { company_name: '株式会社旧名', status: 'prospect' };
    const newValues = { company_name: '株式会社新名', status: 'prospect' };

    const diff = generateRecordChanges(fields, oldValues, newValues, 'rec1', 'app1', 'ws1', 'u1', 'Admin');
    assert.ok(diff);
    assert.strictEqual(diff.changes.length, 1);
    assert.strictEqual(diff.changes[0].fieldKey, 'company_name');
    assert.strictEqual(diff.changes[0].fromValue, '株式会社旧名');
    assert.strictEqual(diff.changes[0].toValue, '株式会社新名');
  });

  test('exports and parses ledger records CSV', () => {
    const templates = createDefaultLedgerTemplates('ws_test', 'u1', 'Admin');
    const app = templates[0]; // 顧客台帳

    const records: LedgerRecord[] = [
      {
        id: 'r1',
        appId: app.id,
        workspaceId: 'ws_test',
        recordNumber: 1,
        title: 'テスト株式会社',
        status: 'active',
        assigneeName: '担当者A',
        values: {
          company_name: 'テスト株式会社',
          contact_person: '佐藤',
          email: 'sato@example.com',
        },
        createdByUid: 'u1',
        createdByName: 'Admin',
      },
    ];

    const csv = exportLedgerRecordsToCsv(app, records);
    assert.ok(csv.includes('レコード番号,タイトル,ステータス'));
    assert.ok(csv.includes('テスト株式会社'));

    const parsed = parseLedgerRecordsFromCsv(app, csv, 'u2', 'User2');
    assert.strictEqual(parsed.length, 1);
    assert.strictEqual(parsed[0].title, 'テスト株式会社');
    assert.strictEqual(parsed[0].values?.['company_name'], 'テスト株式会社');
  });

  test('evaluates role-based permissions per ledger app', () => {
    const app: LedgerApp = {
      id: 'app_secret',
      workspaceId: 'ws1',
      code: 'SECRET',
      title: '機密台帳',
      description: '管理者のみ編集可能',
      icon: 'Lock',
      color: '#ef4444',
      fields: [],
      statuses: [{ key: 'open', label: '受付', color: '#10b981' }],
      permissions: {
        viewRoles: ['admin', 'editor'],
        editRoles: ['admin'],
        adminRoles: ['admin'],
      },
      createdByUid: 'u1',
      createdByName: 'Admin',
    };

    const adminPerm = checkLedgerPermissions(app, 'admin');
    assert.strictEqual(adminPerm.canManage, true);
    assert.strictEqual(adminPerm.canEdit, true);
    assert.strictEqual(adminPerm.canView, true);

    const viewerPerm = checkLedgerPermissions(app, 'viewer');
    assert.strictEqual(viewerPerm.canManage, false);
    assert.strictEqual(viewerPerm.canEdit, false);
    assert.strictEqual(viewerPerm.canView, false);
  });

  test('syncs approval doc to deals ledger preserving source reference', () => {
    const templates = createDefaultLedgerTemplates('ws_test', 'u1', 'Admin');
    const dealsApp = templates[1];

    const doc: ApprovalDocument = {
      id: 'doc_123',
      workspaceId: 'ws_test',
      docType: 'invoice',
      title: 'Webサイトリニューアル案件',
      issuerOrRecipient: 'クライアントX',
      issueDate: '2026-04-01',
      dueDate: '2026-04-30',
      amountInclTax: 550000,
      department: 'Web開発',
      project: 'リニューアル',
      priority: 'normal',
      status: 'approved',
      summary: '全額納品完了',
      applicantUid: 'u_app',
      applicantName: '申請者',
      approverUid: 'u_mgr',
      approverName: '承認者',
      attachments: [],
      history: [],
    };

    const synced = syncApprovalDocToLedger(doc, dealsApp, 'u1', 'Admin');
    assert.strictEqual(synced.appId, dealsApp.id);
    assert.strictEqual(synced.status, 'won');
    assert.strictEqual(synced.values?.['budget_jpy'], 550000);
    assert.strictEqual(synced.sourceRef?.type, 'approval_doc');
    assert.strictEqual(synced.sourceRef?.id, 'doc_123');
  });
});
