import type {
  ApprovalDocument,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  ExpenseRecord,
  WebLead,
} from '../types/cloud';
import type { ActiveTab } from './tabOrder';

/** JST date key (YYYY-MM-DD) for a Date. */
export function jstDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export interface TodayAttendanceSummary {
  working: number;
  onBreak: number;
  finished: number;
  punchedUsers: number;
  /** Latest punch type of the current user today, if any. */
  myLatest: AttendanceRecord['punchType'] | null;
}

export function summarizeTodayAttendance(
  records: AttendanceRecord[],
  today: string,
  myUid?: string
): TodayAttendanceSummary {
  const latestByUser = new Map<string, AttendanceRecord>();
  for (const r of records) {
    if (r.punchDate !== today) continue;
    const prev = latestByUser.get(r.userUid);
    if (!prev || r.punchTime > prev.punchTime) latestByUser.set(r.userUid, r);
  }
  let working = 0;
  let onBreak = 0;
  let finished = 0;
  for (const r of latestByUser.values()) {
    if (r.punchType === 'clock_in' || r.punchType === 'break_end') working += 1;
    else if (r.punchType === 'break_start') onBreak += 1;
    else finished += 1;
  }
  return {
    working,
    onBreak,
    finished,
    punchedUsers: latestByUser.size,
    myLatest: myUid ? (latestByUser.get(myUid)?.punchType ?? null) : null,
  };
}

export interface PendingSummary {
  documents: number;
  expenses: number;
  corrections: number;
  total: number;
}

export function summarizePending(
  docs: ApprovalDocument[],
  expenses: ExpenseRecord[],
  corrections: AttendanceCorrectionRequest[]
): PendingSummary {
  const documents = docs.filter((d) => d.status === 'submitted').length;
  const expenseCount = expenses.filter((e) => e.status === 'submitted').length;
  const correctionCount = corrections.filter((c) => c.status === 'pending').length;
  return {
    documents,
    expenses: expenseCount,
    corrections: correctionCount,
    total: documents + expenseCount + correctionCount,
  };
}

export interface LeadSummary {
  active: number;
  activeBudgetJpy: number;
  presidentGo: number;
  won: number;
  byStatus: Array<{ status: WebLead['status']; count: number }>;
}

const LEAD_STATUSES: WebLead['status'][] = [
  'new_lead',
  'hearing',
  'proposal',
  'president_go',
  'won',
  'lost',
];

export function summarizeLeads(leads: WebLead[]): LeadSummary {
  const byStatus = LEAD_STATUSES.map((status) => ({
    status,
    count: leads.filter((l) => l.status === status).length,
  }));
  const activeLeads = leads.filter((l) => l.status !== 'won' && l.status !== 'lost');
  return {
    active: activeLeads.length,
    activeBudgetJpy: activeLeads.reduce((sum, l) => sum + Math.max(0, l.budgetJpy || 0), 0),
    presidentGo: leads.filter((l) => l.status === 'president_go').length,
    won: leads.filter((l) => l.status === 'won').length,
    byStatus,
  };
}

export interface MonthExpenseSummary {
  count: number;
  submittedJpy: number;
  approvedJpy: number;
  paidJpy: number;
  totalJpy: number;
}

/** Expenses issued in the given YYYY-MM month (cancelled/draft excluded from totals). */
export function summarizeMonthExpenses(
  expenses: ExpenseRecord[],
  month: string
): MonthExpenseSummary {
  const inMonth = expenses.filter((e) => (e.issueDate || '').startsWith(month));
  const sum = (statuses: ExpenseRecord['status'][]) =>
    inMonth
      .filter((e) => statuses.includes(e.status))
      .reduce((acc, e) => acc + Math.max(0, e.totalInclTax || 0), 0);
  const submittedJpy = sum(['submitted']);
  const approvedJpy = sum(['approved']);
  const paidJpy = sum(['paid']);
  return {
    count: inMonth.filter((e) => e.status !== 'cancelled').length,
    submittedJpy,
    approvedJpy,
    paidJpy,
    totalJpy: submittedJpy + approvedJpy + paidJpy,
  };
}

/** Last `months` monthly expense totals (oldest first) for a bar chart. */
export function monthlyExpenseSeries(
  expenses: ExpenseRecord[],
  today: string,
  months = 6
): Array<{ month: string; totalJpy: number }> {
  const [y, m] = today.split('-').map(Number);
  const series: Array<{ month: string; totalJpy: number }> = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    series.push({ month, totalJpy: summarizeMonthExpenses(expenses, month).totalJpy });
  }
  return series;
}

/** Worked minutes per day for the last `days` days (clock_in→clock_out minus breaks). */
export function dailyWorkMinutes(
  records: AttendanceRecord[],
  today: string,
  days = 7
): Array<{ date: string; minutes: number }> {
  const [y, m, d] = today.split('-').map(Number);
  const result: Array<{ date: string; minutes: number }> = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dateObj = new Date(Date.UTC(y, m - 1, d - i));
    const date = dateObj.toISOString().slice(0, 10);
    const dayRecords = records
      .filter((r) => r.punchDate === date)
      .sort((a, b) => a.punchTime.localeCompare(b.punchTime));
    // Sum per user so multiple people do not merge into one span.
    const byUser = new Map<string, AttendanceRecord[]>();
    for (const r of dayRecords) {
      const list = byUser.get(r.userUid) ?? [];
      list.push(r);
      byUser.set(r.userUid, list);
    }
    let minutes = 0;
    for (const list of byUser.values()) {
      let start: number | null = null;
      let breakStart: number | null = null;
      for (const r of list) {
        const t = Date.parse(r.punchTime);
        if (Number.isNaN(t)) continue;
        if (r.punchType === 'clock_in') start = t;
        else if (r.punchType === 'break_start') breakStart = t;
        else if (r.punchType === 'break_end' && start !== null && breakStart !== null) {
          start += t - breakStart;
          breakStart = null;
        } else if (r.punchType === 'clock_out' && start !== null) {
          minutes += Math.max(0, Math.round((t - start) / 60000));
          start = null;
        }
      }
    }
    result.push({ date, minutes });
  }
  return result;
}

export interface AppNotification {
  id: string;
  kind: 'approval' | 'returned' | 'correction' | 'lead' | 'punch';
  labelJa: string;
  labelEn: string;
  tab: ActiveTab;
}

/** In-app notifications derived from current data only (no external sending). */
export function buildNotifications(input: {
  docs: ApprovalDocument[];
  expenses: ExpenseRecord[];
  corrections: AttendanceCorrectionRequest[];
  leads: WebLead[];
  attendance: AttendanceRecord[];
  today: string;
  myUid?: string;
}): AppNotification[] {
  const notes: AppNotification[] = [];
  const pending = summarizePending(input.docs, input.expenses, input.corrections);
  if (pending.documents > 0) {
    notes.push({
      id: 'docs-pending',
      kind: 'approval',
      labelJa: `承認待ちの書類が${pending.documents}件あります`,
      labelEn: `${pending.documents} document(s) awaiting approval`,
      tab: 'documents',
    });
  }
  if (pending.expenses > 0) {
    notes.push({
      id: 'expenses-pending',
      kind: 'approval',
      labelJa: `承認待ちの経費が${pending.expenses}件あります`,
      labelEn: `${pending.expenses} expense(s) awaiting approval`,
      tab: 'expenses',
    });
  }
  if (pending.corrections > 0) {
    notes.push({
      id: 'corrections-pending',
      kind: 'correction',
      labelJa: `勤怠修正の申請が${pending.corrections}件あります`,
      labelEn: `${pending.corrections} attendance correction request(s)`,
      tab: 'attendance',
    });
  }
  const returned =
    input.docs.filter((d) => d.status === 'returned' || d.status === 'rejected').length +
    input.expenses.filter((e) => e.status === 'rejected').length;
  if (returned > 0) {
    notes.push({
      id: 'returned',
      kind: 'returned',
      labelJa: `差戻し・却下が${returned}件あります。内容を確認してください`,
      labelEn: `${returned} returned/rejected item(s). Please check`,
      tab: 'documents',
    });
  }
  const presidentGo = input.leads.filter((l) => l.status === 'president_go').length;
  if (presidentGo > 0) {
    notes.push({
      id: 'president-go',
      kind: 'lead',
      labelJa: `社長Go待ちのWeb案件が${presidentGo}件あります`,
      labelEn: `${presidentGo} web lead(s) awaiting President Go`,
      tab: 'leads',
    });
  }
  if (input.myUid) {
    const mine = summarizeTodayAttendance(input.attendance, input.today, input.myUid);
    if (mine.myLatest === null) {
      notes.push({
        id: 'punch-missing',
        kind: 'punch',
        labelJa: '今日の出勤打刻がまだありません',
        labelEn: 'No clock-in punch yet today',
        tab: 'attendance',
      });
    } else if (mine.myLatest === 'break_start') {
      notes.push({
        id: 'break-open',
        kind: 'punch',
        labelJa: '休憩中です。戻ったら休憩終了を押してください',
        labelEn: 'On break. Tap break end when you return',
        tab: 'attendance',
      });
    }
  }
  return notes;
}

export interface SearchHit {
  id: string;
  kind: 'document' | 'expense' | 'lead' | 'member';
  title: string;
  sub: string;
  tab: ActiveTab;
}

/** Cross-screen keyword search (documents / expenses / leads / members). */
export function searchAll(input: {
  query: string;
  docs: ApprovalDocument[];
  expenses: ExpenseRecord[];
  leads: WebLead[];
  members: Array<{ id: string; name: string; title?: string; role?: string }>;
  kind?: SearchHit['kind'] | 'all';
  limit?: number;
}): SearchHit[] {
  const q = input.query.trim().toLocaleLowerCase();
  if (!q) return [];
  const kind = input.kind ?? 'all';
  const hits: SearchHit[] = [];
  const match = (...fields: Array<string | undefined>) =>
    fields.some((f) => (f || '').toLocaleLowerCase().includes(q));
  if (kind === 'all' || kind === 'document') {
    for (const d of input.docs) {
      if (match(d.title, d.issuerOrRecipient, d.applicantName, d.project, d.invoiceNumber)) {
        hits.push({
          id: `doc-${d.id}`,
          kind: 'document',
          title: d.title,
          sub: `${d.issuerOrRecipient} / ${d.status}`,
          tab: 'documents',
        });
      }
    }
  }
  if (kind === 'all' || kind === 'expense') {
    for (const e of input.expenses) {
      if (match(e.vendorName, e.summary, e.applicantName, e.project, e.accountCategory)) {
        hits.push({
          id: `exp-${e.id}`,
          kind: 'expense',
          title: e.vendorName || e.summary,
          sub: `¥${(e.totalInclTax || 0).toLocaleString()} / ${e.status}`,
          tab: 'expenses',
        });
      }
    }
  }
  if (kind === 'all' || kind === 'lead') {
    for (const l of input.leads) {
      if (match(l.projectName, l.clientName, l.notes)) {
        hits.push({
          id: `lead-${l.id}`,
          kind: 'lead',
          title: l.projectName,
          sub: `${l.clientName} / ${l.status}`,
          tab: 'leads',
        });
      }
    }
  }
  if (kind === 'all' || kind === 'member') {
    for (const m of input.members) {
      if (match(m.name, m.title, m.role)) {
        hits.push({
          id: `member-${m.id}`,
          kind: 'member',
          title: m.name,
          sub: m.title || m.role || '',
          tab: 'org-chart',
        });
      }
    }
  }
  return hits.slice(0, input.limit ?? 30);
}
