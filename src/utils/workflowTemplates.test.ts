import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTransportationItem,
  parseIcCardCsv,
  evaluateApprovalRoute,
  generateZenginTransferCsv,
  type PaymentScheduleRecord,
} from './workflowTemplates';

describe('Workflow Templates and Routing', () => {
  test('calculates transportation round trip and commuter deduction', () => {
    // Single trip: 500, deduction 200 -> 300
    const single = calculateTransportationItem(500, false, 200);
    assert.strictEqual(single.grossAmount, 500);
    assert.strictEqual(single.netAmount, 300);

    // Round trip: 500 * 2 = 1000, deduction 200 -> 800
    const round = calculateTransportationItem(500, true, 200);
    assert.strictEqual(round.grossAmount, 1000);
    assert.strictEqual(round.netAmount, 800);
  });

  test('parses IC card CSV data accurately', () => {
    const csv = `利用日,乗車駅,降車駅,金額
2026/04/01,博多,天神,210
2026/04/02,博多,薬院,260`;

    const parsed = parseIcCardCsv(csv);
    assert.strictEqual(parsed.length, 2);
    assert.strictEqual(parsed[0].routeFrom, '博多');
    assert.strictEqual(parsed[0].routeTo, '天神');
    assert.strictEqual(parsed[0].fareAmountJpy, 210);
    assert.strictEqual(parsed[1].fareAmountJpy, 260);
  });

  test('enforces strict self-approval ban and threshold admin routing', () => {
    // 1. Self approval blocked
    const selfCheck = evaluateApprovalRoute({
      templateType: 'expense',
      amountJpy: 10000,
      applicantUid: 'user_1',
      actorUid: 'user_1',
      actorRole: 'admin',
      isManager: true,
    });
    assert.strictEqual(selfCheck.isSelfApprovalBlocked, true);
    assert.strictEqual(selfCheck.canApprove, false);
    assert.ok(selfCheck.reason?.includes('自己承認'));

    // 2. High amount (>= 50,000) requires top admin
    const normalManagerHighAmount = evaluateApprovalRoute({
      templateType: 'expense',
      amountJpy: 60000,
      applicantUid: 'user_2',
      actorUid: 'user_3',
      actorRole: 'editor',
      isManager: true,
    });
    assert.strictEqual(normalManagerHighAmount.needsTopAdmin, true);
    assert.strictEqual(normalManagerHighAmount.canApprove, false);

    // 3. Admin can approve high amount
    const adminHighAmount = evaluateApprovalRoute({
      templateType: 'expense',
      amountJpy: 60000,
      applicantUid: 'user_2',
      actorUid: 'admin_1',
      actorRole: 'admin',
      isManager: true,
    });
    assert.strictEqual(adminHighAmount.canApprove, true);
  });

  test('generates standard Zengin transfer CSV', () => {
    const payments: PaymentScheduleRecord[] = [
      {
        id: 'PAY-001',
        title: '4月度交通費',
        recipientName: '福岡 太郎',
        amountJpy: 12500,
        scheduledPayDate: '2026-04-25',
        paymentMethod: 'bank_transfer',
        bankCodeMasked: '福岡銀行(0177) 博多支店 口座(***1234)',
        isPaid: false,
      },
    ];

    const csv = generateZenginTransferCsv(payments);
    assert.ok(csv.includes('レコード区分,振込指定日'));
    assert.ok(csv.includes('20260425'));
    assert.ok(csv.includes('福岡 太郎'));
    assert.ok(csv.includes('12500'));
  });
});
