import type {
ApprovalDocument,
AttendanceCorrectionRequest,
AttendanceRecord,
ExpenseRecord,
WebLead,
} from '../types/cloud';
import type { ActiveTab} from './tabOrder';
import { jstDateKey, summarizeLeads, summarizeMonthExpenses, summarizePending} from './dashboard';

/**
* P2 (AI連携・自動化) helpers.
* Everything here runs on data already displayed to the signed-in user
* (permission-filtered upstream). No external API, no billing, no mutation:
* approval / data changes are never executed from chat — they require the
* explicit confirmation flow on each screen.
*/

export interface P2Data {
attendance: AttendanceRecord[];
corrections: AttendanceCorrectionRequest[];
docs: ApprovalDocument[];
expenses: ExpenseRecord[];
leads: WebLead[];
myUid?: string;
today?: string;
}

const yen = (n: number) => `¥${Math.round(n).toLocaleString()}`;
const hours = (minutes: number) => `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}m`;

function shiftDate(date: string, days: number): string {
const [y, m, d] = date.split('-').map(Number);
return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Worked minutes in [from, to] (breaks deducted). uid limits to one person. */
export function workedMinutes(
records: AttendanceRecord[],
from: string,
to: string,
uid?: string
): { minutes: number; days: number; people: number} {
const byUserDay = new Map<string, AttendanceRecord[]>();
for (const r of records) {
if (r.punchDate < from || r.punchDate > to) continue;
if (uid && r.userUid!== uid) continue;
const key = `${r.userUid}|${r.punchDate}`;
const list = byUserDay.get(key)?? [];
list.push(r);
byUserDay.set(key, list);
}
let minutes = 0;
const days = new Set<string>();
const people = new Set<string>();
for (const [key, list] of byUserDay) {
list.sort((a, b) => a.punchTime.localeCompare(b.punchTime));
let start: number | null = null;
let breakStart: number | null = null;
let dayMinutes = 0;
for (const r of list) {
const t = Date.parse(r.punchTime);
if (Number.isNaN(t)) continue;
if (r.punchType === 'clock_in') start = t;
else if (r.punchType === 'break_start') breakStart = t;
else if (r.punchType === 'break_end' && start!== null && breakStart!== null) {
start += t - breakStart;
breakStart = null;
} else if (r.punchType === 'clock_out' && start!== null) {
dayMinutes += Math.max(0, Math.round((t - start) / 60000));
start = null;
}
}
if (dayMinutes > 0) {
minutes += dayMinutes;
days.add(key.split('|')[1]);
people.add(key.split('|')[0]);
}
}
return { minutes, days: days.size, people: people.size};
}

export interface ApprovalQueueItem {
id: string;
kind: 'document' | 'expense' | 'correction';
title: string;
sub: string;
stage: 'submitted' | 'returned';
tab: ActiveTab;
}

/** Unified approval queue: 申請 → 確認 → 承認 → 記録 (pending + returned). */
export function buildApprovalQueue(data: P2Data): {
items: ApprovalQueueItem[];
submitted: number;
returned: number;
recorded: number;
} {
const items: ApprovalQueueItem[] = [];
for (const d of data.docs) {
if (d.status === 'submitted' || d.status === 'returned' || d.status === 'rejected') {
items.push({
id: `doc-${d.id}`,
kind: 'document',
title: d.title,
sub: `${d.applicantName} / ${d.issueDate}${d.amountInclTax? ` / ${yen(d.amountInclTax)}`: ''}`,
stage: d.status === 'submitted'? 'submitted': 'returned',
tab: 'documents',
});
}
}
for (const e of data.expenses) {
if (e.status === 'submitted' || e.status === 'rejected') {
items.push({
id: `exp-${e.id}`,
kind: 'expense',
title: e.vendorName || e.summary,
sub: `${e.applicantName} / ${e.issueDate} / ${yen(e.totalInclTax)}`,
stage: e.status === 'submitted'? 'submitted': 'returned',
tab: 'expenses',
});
}
}
for (const c of data.corrections) {
if (c.status === 'pending' || c.status === 'rejected') {
items.push({
id: `cor-${c.id}`,
kind: 'correction',
title: `${c.userName} / ${c.targetDate}`,
sub: c.reason,
stage: c.status === 'pending'? 'submitted': 'returned',
tab: 'attendance',
});
}
}
const recorded =
data.docs.filter((d) => d.status === 'approved').length +
data.expenses.filter((e) => e.status === 'approved' || e.status === 'paid').length +
data.corrections.filter((c) => c.status === 'approved').length;
return {
items,
submitted: items.filter((i) => i.stage === 'submitted').length,
returned: items.filter((i) => i.stage === 'returned').length,
recorded,
};
}

export interface MonthlyReport {
month: string;
work: { minutes: number; days: number; people: number};
expenses: ReturnType<typeof summarizeMonthExpenses>;
expenseByCategory: Array<{ label: string; count: number; totalJpy: number}>;
leads: ReturnType<typeof summarizeLeads>;
pending: ReturnType<typeof summarizePending>;
approvedDocs: number;
textJa: string;
textEn: string;
csv: string;
}

function csvCell(value: unknown): string {
const raw = String(value?? '').replace(/\r\n|\r|\n/g, ' ');
const neutralized = /^[=+\-@\t]/.test(raw)? `'${raw}`: raw;
return `"${neutralized.replace(/"/g, '""')}"`;
}

/** Monthly report (attendance / leads / expenses) from displayed data only. */
export function buildMonthlyReport(data: P2Data, month: string): MonthlyReport {
const from = `${month}-01`;
const [y, m] = month.split('-').map(Number);
const to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
const work = workedMinutes(data.attendance, from, to);
const expenses = summarizeMonthExpenses(data.expenses, month);
const catMap = new Map<string, { count: number; totalJpy: number}>();
for (const e of data.expenses) {
if (!(e.issueDate || '').startsWith(month)) continue;
if (e.status === 'cancelled' || e.status === 'draft' || e.status === 'rejected') continue;
const key = e.accountCategory || '未分類';
const cur = catMap.get(key)?? { count: 0, totalJpy: 0};
cur.count += 1;
cur.totalJpy += Math.max(0, e.totalInclTax || 0);
catMap.set(key, cur);
}
const expenseByCategory = [...catMap.entries()]
.map(([label, v]) => ({ label,...v}))
.sort((a, b) => b.totalJpy - a.totalJpy);
const leads = summarizeLeads(data.leads);
const pending = summarizePending(data.docs, data.expenses, data.corrections);
const approvedDocs = data.docs.filter(
(d) => d.status === 'approved' && (d.issueDate || '').startsWith(month)
).length;

const catJa = expenseByCategory.length
? expenseByCategory.map((c) => `${c.label} ${yen(c.totalJpy)}（${c.count}件）`).join('、')
: 'なし';
const catEn = expenseByCategory.length
? expenseByCategory.map((c) => `${c.label} ${yen(c.totalJpy)} (${c.count})`).join(', ')
: 'none';
const textJa = [
`${month} 月次レポート（表示中データの集計）`,
`勤怠：勤務 ${hours(work.minutes)}／${work.days}日／${work.people}名`,
`経費：${expenses.count}件・合計 ${yen(expenses.totalJpy)}（申請中 ${yen(expenses.submittedJpy)}・承認済 ${yen(expenses.approvedJpy)}・支払済 ${yen(expenses.paidJpy)}）`,
`勘定科目別：${catJa}`,
`案件：進行中 ${leads.active}件・見込 ${yen(leads.activeBudgetJpy)}・社長Go待ち ${leads.presidentGo}件・受注 ${leads.won}件`,
`承認：承認待ち ${pending.total}件（書類${pending.documents}・経費${pending.expenses}・勤怠修正${pending.corrections}）／当月承認済み書類 ${approvedDocs}件`,
].join('\n');
const textEn = [
`[Monthly report ${month}] (from displayed data)`,
`Attendance: ${hours(work.minutes)} / ${work.days} day(s) / ${work.people} people`,
`Expenses: ${expenses.count} item(s), total ${yen(expenses.totalJpy)} (submitted ${yen(expenses.submittedJpy)} / approved ${yen(expenses.approvedJpy)} / paid ${yen(expenses.paidJpy)})`,
`By category: ${catEn}`,
`Leads: ${leads.active} active, pipeline ${yen(leads.activeBudgetJpy)}, President Go ${leads.presidentGo}, won ${leads.won}`,
`Approvals: ${pending.total} pending (docs ${pending.documents} / expenses ${pending.expenses} / corrections ${pending.corrections}), approved docs this month ${approvedDocs}`,
].join('\n');

const rows: Array<Array<string | number>> = [
['月次レポート / Monthly report', month],
['勤務時間（分）/ Work minutes', work.minutes],
['勤務日数 / Work days', work.days],
['勤務人数 / People', work.people],
['経費件数 / Expense count', expenses.count],
['経費合計（円）/ Expense total JPY', expenses.totalJpy],
['申請中（円）/ Submitted JPY', expenses.submittedJpy],
['承認済（円）/ Approved JPY', expenses.approvedJpy],
['支払済（円）/ Paid JPY', expenses.paidJpy],
...expenseByCategory.map((c) => [`勘定科目: ${c.label}`, c.totalJpy, c.count]),
['進行中案件 / Active leads', leads.active],
['見込額（円）/ Pipeline JPY', leads.activeBudgetJpy],
['社長Go待ち / President Go', leads.presidentGo],
['受注 / Won', leads.won],
['承認待ち合計 / Pending total', pending.total],
['当月承認済み書類 / Approved docs', approvedDocs],
];
const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');

return { month, work, expenses, expenseByCategory, leads, pending, approvedDocs, textJa, textEn, csv};
}

const CATEGORY_RULES: Array<{ category: string; pattern: RegExp}> = [
{ category: '外注費', pattern: /(印刷|デザイン|制作|外注|委託|開発|編集)/},
{ category: '旅費交通費', pattern: /(タクシー|JR|地下鉄|新幹線|航空|交通|駐車場|高速|ガソリン|Suica|乗車|バス|ホテル|宿泊)/i},
{ category: '消耗品費', pattern: /(コピー用紙|文具|インク|封筒|事務用品|消耗品|Amazon|ホームセンター)/i},
{ category: '会議費', pattern: /(お茶|コーヒー|カフェ|菓子|飲料|会議|弁当)/},
{ category: '通信費', pattern: /(通信|携帯|インターネット|Wi-?Fi|サーバー|ドメイン|クラウド|電話)/i},
{ category: '広告宣伝費', pattern: /(広告|宣伝|チラシ|SNS広告|PR)/},
{ category: '水道光熱費', pattern: /(電気|ガス|水道|光熱)/},
{ category: '新聞図書費', pattern: /(書籍|新聞|雑誌|図書|本)/},
{ category: '支払手数料', pattern: /(振込手数料|手数料)/},
{ category: '地代家賃', pattern: /(家賃|賃料|レンタルスペース|会議室)/},
{ category: '接待交際費', pattern: /(接待|贈答|お中元|お歳暮|会食)/},
];

/**
* Expense category suggestion: same-vendor history first, then keywords.
* Suggestion only — the user confirms on the review screen.
*/
export function suggestExpenseCategory(input: {
vendorName?: string;
summary?: string;
existing: ExpenseRecord[];
excludeId?: string;
}): { category: string; reasonJa: string; reasonEn: string} | null {
const vendor = (input.vendorName || '').trim();
if (vendor) {
const counts = new Map<string, number>();
for (const e of input.existing) {
if (e.id === input.excludeId || e.status === 'cancelled') continue;
if ((e.vendorName || '').trim()!== vendor ||!e.accountCategory) continue;
counts.set(e.accountCategory, (counts.get(e.accountCategory)?? 0) + 1);
}
const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
if (top) {
return {
category: top[0],
reasonJa: `同じ支払先の過去${top[1]}件が「${top[0]}」です`,
reasonEn: `${top[1]} past item(s) from this vendor used "${top[0]}"`,
};
}
}
const text = `${vendor} ${input.summary || ''}`;
for (const rule of CATEGORY_RULES) {
if (rule.pattern.test(text)) {
return {
category: rule.category,
reasonJa: `内容のキーワードから「${rule.category}」が候補です`,
reasonEn: `Keyword match suggests "${rule.category}"`,
};
}
}
return null;
}

const MUTATION_PATTERN =
/(承認して|却下して|差し戻して|削除して|変更して|修正して|登録して|送信して|支払って|approve|reject|delete|remove|change|update|pay)/i;

/**
* Jennifer data Q&A over displayed data. Returns null for non-data questions
* (caller falls back to the existing local-answer server). Never mutates.
*/
export function answerJenniferDataQuestion(
question: string,
data: P2Data,
lang: 'ja' | 'en' = 'ja'
): string | null {
const q = (question || '').trim();
if (!q) return null;
const en = lang === 'en' || (/^[ -~]+$/.test(q) && /[a-z]/i.test(q));
const today = data.today || jstDateKey();
const month = today.slice(0, 7);
const scopeJa = '（表示中のデータ範囲で集計しています）';
const scopeEn = '(aggregated from the data currently displayed to you)';

if (MUTATION_PATTERN.test(q) && /(承認|却下|差し戻|削除|変更|修正|登録|送信|支払|approve|reject|delete|remove|change|update|pay)/i.test(q)) {
// Only guard when it also references business data; generic how-to goes to server.
if (/(申請|書類|経費|勤怠|案件|データ|expense|document|attendance|lead|request)/i.test(q)) {
return en
? 'I cannot approve, reject, or change data from chat. Please open the relevant screen, check the item, and confirm explicitly there. I can list or summarize it here if you ask.'
: 'チャットからは承認・却下・データ変更はできません。該当画面で内容を確認して、明示的に確定してください。ここでは一覧・集計ならお答えできます。';
}
}

if (/(勤務時間|勤怠|働いた|work(ing)? hours|attendance)/i.test(q)) {
const mine = data.myUid
? workedMinutes(data.attendance, `${month}-01`, today, data.myUid)
: null;
const all = workedMinutes(data.attendance, `${month}-01`, today);
if (en) {
return [
`Work hours for ${month} ${scopeEn}:`,
mine? `- You: ${hours(mine.minutes)} over ${mine.days} day(s)`: null,
`- Everyone displayed: ${hours(all.minutes)} over ${all.days} day(s), ${all.people} people`,
'Breaks are deducted; days without a clock-out are not counted.',
]
.filter(Boolean)
.join('\n');
}
return [
`${month} の勤務時間です${scopeJa}。`,
mine? `・あなた：${hours(mine.minutes)}／${mine.days}日`: null,
`・表示中の全員：${hours(all.minutes)}／${all.days}日／${all.people}名`,
'休憩は差し引いています。退勤打刻がない日は集計に入りません。',
]
.filter(Boolean)
.join('\n');
}

if (/(未承認|承認待ち|pending|awaiting approval|unapproved)/i.test(q)) {
const queue = buildApprovalQueue(data);
const pendingItems = queue.items.filter((i) => i.stage === 'submitted');
const lines = pendingItems.slice(0, 10).map((i) => `・${i.title}（${i.sub}）`);
if (en) {
return [
`${pendingItems.length} item(s) awaiting approval ${scopeEn}:`,
...(lines.length? lines: ['- none']),
pendingItems.length > 10? `...and ${pendingItems.length - 10} more`: null,
'To approve, open each screen and confirm explicitly.',
]
.filter(Boolean)
.join('\n');
}
return [
`未承認は ${pendingItems.length}件です${scopeJa}。`,
...(lines.length? lines: ['・ありません']),
pendingItems.length > 10? `…ほか${pendingItems.length - 10}件`: null,
'承認は各画面で内容を確認して確定してください。',
]
.filter(Boolean)
.join('\n');
}

if (/(経費|expense)/i.test(q) && /(集計|合計|いくら|total|summary|how much|今月|this month)/i.test(q)) {
const report = buildMonthlyReport(data, month);
return en
? `${month} expenses ${scopeEn}:\n${report.textEn.split('\n').slice(2, 4).join('\n')}`
: `${month} の経費集計です${scopeJa}。\n${report.textJa.split('\n').slice(2, 4).join('\n')}`;
}

if (/(案件|lead|pipeline)/i.test(q) && /(進行中|まとめ|一覧|active|summary|list)/i.test(q)) {
const active = data.leads.filter((l) => l.status!== 'won' && l.status!== 'lost');
const summary = summarizeLeads(data.leads);
const lines = active
.slice(0, 10)
.map((l) => `・${l.projectName}（${l.clientName}／${yen(l.budgetJpy)}／${l.status}）`);
if (en) {
return [
`${summary.active} active lead(s), pipeline ${yen(summary.activeBudgetJpy)}, President Go ${summary.presidentGo} ${scopeEn}:`,
...(lines.length? lines: ['- none']),
].join('\n');
}
return [
`進行中のWeb案件は ${summary.active}件、見込 ${yen(summary.activeBudgetJpy)}、社長Go待ち ${summary.presidentGo}件です${scopeJa}。`,
...(lines.length? lines: ['・ありません']),
].join('\n');
}

if (/(レポート|report)/i.test(q)) {
if (/(月次|今月|monthly|this month)/i.test(q)) {
const report = buildMonthlyReport(data, month);
return en? report.textEn: report.textJa;
}
// Weekly report (default for 今週 / weekly).
const from = shiftDate(today, -6);
const work = workedMinutes(data.attendance, from, today, data.myUid);
const weekExpenses = data.expenses.filter(
(e) => e.issueDate >= from && e.issueDate <= today && e.status!== 'cancelled' && e.status!== 'draft'
);
const weekTotal = weekExpenses.reduce((s, e) => s + Math.max(0, e.totalInclTax || 0), 0);
const pending = summarizePending(data.docs, data.expenses, data.corrections);
const leads = summarizeLeads(data.leads);
if (en) {
return [
`[Weekly report ${from} - ${today}] ${scopeEn}`,
`Work: ${hours(work.minutes)} over ${work.days} day(s)${data.myUid? ' (you)': ''}`,
`Expenses: ${weekExpenses.length} item(s), ${yen(weekTotal)}`,
`Pending approvals: ${pending.total}`,
`Active leads: ${leads.active}, pipeline ${yen(leads.activeBudgetJpy)}, President Go ${leads.presidentGo}`,
].join('\n');
}
return [
`今週の業務レポート ${from}〜${today}${scopeJa}`,
`勤務：${hours(work.minutes)}／${work.days}日${data.myUid? '（あなた）': ''}`,
`経費：${weekExpenses.length}件・${yen(weekTotal)}`,
`承認待ち：${pending.total}件`,
`進行中案件：${leads.active}件・見込 ${yen(leads.activeBudgetJpy)}・社長Go待ち ${leads.presidentGo}件`,
].join('\n');
}

return null;
}
