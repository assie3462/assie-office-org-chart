import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerJenniferDataQuestion,
  buildApprovalQueue,
  buildMonthlyReport,
  suggestExpenseCategory,
  workedMinutes,
  type P2Data,
} from './p2Automation';
import type {
  ApprovalDocument,
  AttendanceRecord,
  ExpenseRecord,
  WebLead,
} from '../types/cloud';

const punch = (punchType: AttendanceRecord['punchType'], time: string, uid = 'me') =>
  ({
    id: `${uid}-${punchType}-${time}`,
    workspaceId: 'w',
    userUid: uid,
    userName: uid,
    punchType,
    punchTime: `2026-12-20T${time}:00+09:00`,
    punchDate: '2026-12-20',
    authMethod: 'login',
    locationConsent: false,
  }) as AttendanceRecord;

const expense = (partial: Partial<ExpenseRecord>) =>
  ({
    id: `e-${Math.random()}`,
    vendorName: 'テスト商店',
    summary: '備品',
    applicantName: 'あっしぃ ,',
    accountCategory: '消耗品費',
    status: 'paid',
    totalInclTax: 1000,
    issueDate: '2026-12-05',
    ...partial,
  }) as ExpenseRecord;

const data: P2Data = {
  attendance: [
    punch('clock_in', '09:00'),
    punch('break_start', '12:00'),
    punch('break_end', '13:00'),
    punch('clock_out', '17:00'),
  ],
  corrections: [{ status: 'pending', userName: 'me', targetDate: '2026-12-19', reason: '押し忘れ' } as never],
  docs: [
    { id: 'd1', title: '見積書', applicantName: 'あっしぃ ,', issueDate: '2026-12-10', amountInclTax: 50000, status: 'submitted' },
    { id: 'd2', title: '契約書', applicantName: 'あっしぃ ,', issueDate: '2026-12-11', status: 'approved' },
  ] as ApprovalDocument[],
  expenses: [
    expense({ status: 'submitted', totalInclTax: 3000, vendorName: 'JR九州', accountCategory: '旅費交通費' }),
    expense({ status: 'paid', totalInclTax: 2000 }),
  ],
  leads: [
    { id: 'l1', projectName: 'ホームページ制作', clientName: 'テスト法人', notes: '', status: 'hearing', budgetJpy: 180000 },
    { id: 'l2', projectName: '保守', clientName: '別法人', notes: '', status: 'won', budgetJpy: 50000 },
  ] as WebLead[],
  myUid: 'me',
  today: '2026-12-20',
};

describe('p2 automation', () => {
  test('worked minutes deduct breaks and scope by uid', () => {
    assert.strictEqual(workedMinutes(data.attendance, '2026-12-01', '2026-12-20', 'me').minutes, 420);
    assert.strictEqual(workedMinutes(data.attendance, '2026-12-01', '2026-12-20', 'other').minutes, 0);
  });

  test('approval queue unifies pending and recorded', () => {
    const q = buildApprovalQueue(data);
    assert.strictEqual(q.submitted, 3);
    assert.strictEqual(q.recorded, 2);
  });

  test('monthly report aggregates and csv escapes', () => {
    const r = buildMonthlyReport(data, '2026-12');
    assert.strictEqual(r.expenses.totalJpy, 5000);
    assert.strictEqual(r.work.minutes, 420);
    assert.match(r.textJa, /月次レポート/);
    assert.match(r.csv, /経費合計/);
  });

  test('category suggestion prefers vendor history, then keywords', () => {
    const byHistory = suggestExpenseCategory({ vendorName: 'JR九州', existing: data.expenses });
    assert.strictEqual(byHistory?.category, '旅費交通費');
    const byKeyword = suggestExpenseCategory({ vendorName: '駅前タクシー', existing: [] });
    assert.strictEqual(byKeyword?.category, '旅費交通費');
    assert.strictEqual(suggestExpenseCategory({ vendorName: '不明', existing: [] }), null);
  });

  test('jennifer answers data questions and refuses mutation', () => {
    assert.match(answerJenniferDataQuestion('今月の勤務時間を教えて', data) || '', /7h00m/);
    assert.match(answerJenniferDataQuestion('未承認の申請を一覧表示して', data) || '', /3件/);
    assert.match(answerJenniferDataQuestion('今月の経費を集計して', data) || '', /¥5,000/);
    assert.match(answerJenniferDataQuestion('進行中のWeb案件をまとめて', data) || '', /1件/);
    assert.match(answerJenniferDataQuestion('今週の業務レポートを作成して', data) || '', /業務レポート/);
    assert.match(answerJenniferDataQuestion('この経費を承認して', data) || '', /できません/);
    assert.strictEqual(answerJenniferDataQuestion('APIとは何？', data), null);
  });
});
