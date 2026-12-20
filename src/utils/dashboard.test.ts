import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNotifications,
  dailyWorkMinutes,
  monthlyExpenseSeries,
  searchAll,
  summarizeLeads,
  summarizeMonthExpenses,
  summarizePending,
  summarizeTodayAttendance,
} from './dashboard';
import type {
  ApprovalDocument,
  AttendanceRecord,
  ExpenseRecord,
  WebLead,
} from '../types/cloud';

const punch = (
  userUid: string,
  punchType: AttendanceRecord['punchType'],
  time: string
): AttendanceRecord =>
  ({
    id: `${userUid}-${punchType}-${time}`,
    workspaceId: 'w',
    userUid,
    userName: userUid,
    punchType,
    punchTime: `2026-12-20T${time}:00+09:00`,
    punchDate: '2026-12-20',
    authMethod: 'login',
    locationConsent: false,
  }) as AttendanceRecord;

const expense = (status: ExpenseRecord['status'], total: number, issueDate = '2026-12-05') =>
  ({
    id: `e-${status}-${total}-${issueDate}`,
    vendorName: 'テスト商店',
    summary: '備品',
    applicantName: 'あっしぃ ,',
    project: '',
    accountCategory: '消耗品費',
    status,
    totalInclTax: total,
    issueDate,
  }) as ExpenseRecord;

const lead = (status: WebLead['status'], budgetJpy: number) =>
  ({
    id: `l-${status}-${budgetJpy}`,
    projectName: 'ホームページ制作',
    clientName: 'テスト法人',
    notes: '',
    status,
    budgetJpy,
  }) as WebLead;

describe('dashboard summaries', () => {
  test('today attendance counts latest punch per user', () => {
    const records = [
      punch('a', 'clock_in', '09:00'),
      punch('b', 'clock_in', '09:00'),
      punch('b', 'break_start', '12:00'),
      punch('c', 'clock_in', '09:00'),
      punch('c', 'clock_out', '17:00'),
    ];
    const s = summarizeTodayAttendance(records, '2026-12-20', 'a');
    assert.deepStrictEqual(
      [s.working, s.onBreak, s.finished, s.myLatest],
      [1, 1, 1, 'clock_in']
    );
  });

  test('pending, leads, month expenses', () => {
    const docs = [{ status: 'submitted' }, { status: 'approved' }] as ApprovalDocument[];
    const pending = summarizePending(docs, [expense('submitted', 100)], [
      { status: 'pending' } as never,
    ]);
    assert.strictEqual(pending.total, 3);

    const leads = summarizeLeads([lead('hearing', 100000), lead('won', 50000), lead('lost', 1)]);
    assert.strictEqual(leads.active, 1);
    assert.strictEqual(leads.activeBudgetJpy, 100000);

    const month = summarizeMonthExpenses(
      [expense('submitted', 1000), expense('paid', 2000), expense('cancelled', 9999)],
      '2026-12'
    );
    assert.strictEqual(month.totalJpy, 3000);
  });

  test('series and work minutes', () => {
    const series = monthlyExpenseSeries([expense('paid', 500, '2026-11-01')], '2026-12-20', 2);
    assert.deepStrictEqual(series, [
      { month: '2026-11', totalJpy: 500 },
      { month: '2026-12', totalJpy: 0 },
    ]);
    const work = dailyWorkMinutes(
      [
        punch('a', 'clock_in', '09:00'),
        punch('a', 'break_start', '12:00'),
        punch('a', 'break_end', '13:00'),
        punch('a', 'clock_out', '17:00'),
      ],
      '2026-12-20',
      1
    );
    assert.strictEqual(work[0].minutes, 420);
  });

  test('notifications and search', () => {
    const notes = buildNotifications({
      docs: [{ status: 'submitted' }] as ApprovalDocument[],
      expenses: [],
      corrections: [],
      leads: [lead('president_go', 1)],
      attendance: [],
      today: '2026-12-20',
      myUid: 'me',
    });
    assert.strictEqual(notes.length, 3);
    const hits = searchAll({
      query: 'テスト',
      docs: [],
      expenses: [expense('paid', 100)],
      leads: [lead('hearing', 1)],
      members: [{ id: 'm1', name: 'テスト担当', title: '営業' }],
    });
    assert.strictEqual(hits.length, 3);
    assert.strictEqual(searchAll({ query: ' ', docs: [], expenses: [], leads: [], members: [] }).length, 0);
  });
});
