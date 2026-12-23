import React, { useMemo, useState } from 'react';
import { Bell, Bot, BriefcaseBusiness, Clock, Download, FileCheck2, Printer, ReceiptJapaneseYen, Search } from 'lucide-react';
import { useLanguage } from '../i18n';
import type {
  ApprovalDocument,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  ExpenseRecord,
  WebLead,
} from '../types/cloud';
import type { ActiveTab } from '../utils/tabOrder';
import {
  buildNotifications,
  dailyWorkMinutes,
  jstDateKey,
  monthlyExpenseSeries,
  searchAll,
  summarizeLeads,
  summarizeMonthExpenses,
  summarizePending,
  summarizeTodayAttendance,
  type SearchHit,
} from '../utils/dashboard';
import { buildApprovalQueue, buildMonthlyReport } from '../utils/p2Automation';

interface DashboardPanelProps {
  attendance: AttendanceRecord[];
  corrections: AttendanceCorrectionRequest[];
  docs: ApprovalDocument[];
  expenses: ExpenseRecord[];
  leads: WebLead[];
  members: Array<{ id: string; name: string; title?: string; role?: string }>;
  myUid?: string;
  onNavigateTab: (tab: ActiveTab) => void;
}

const yen = (n: number) => `¥${Math.round(n).toLocaleString()}`;

function Bars({
  data,
  format,
}: {
  data: Array<{ label: string; value: number }>;
  format: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5 h-24" role="img" aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}>
      {data.map((d) => (
        <div key={d.label} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1 h-full">
          <span className="text-[9px] text-slate-400 truncate w-full text-center">{d.value > 0 ? format(d.value) : ''}</span>
          <div
            className="w-full max-w-[28px] rounded-t bg-emerald-500/80"
            style={{ height: `${Math.max(3, (d.value / max) * 64)}px` }}
          />
          <span className="text-[9px] text-slate-500 truncate w-full text-center">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export const DashboardPanel: React.FC<DashboardPanelProps> = ({
  attendance,
  corrections,
  docs,
  expenses,
  leads,
  members,
  myUid,
  onNavigateTab,
}) => {
  const en = useLanguage() === 'en';
  const t = (ja: string, enText: string) => (en ? enText : ja);
  const today = jstDateKey();
  const month = today.slice(0, 7);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<SearchHit['kind'] | 'all'>('all');
  const [reportMonth, setReportMonth] = useState(month);

  const todayAtt = useMemo(
    () => summarizeTodayAttendance(attendance, today, myUid),
    [attendance, today, myUid]
  );
  const pending = useMemo(
    () => summarizePending(docs, expenses, corrections),
    [docs, expenses, corrections]
  );
  const leadSummary = useMemo(() => summarizeLeads(leads), [leads]);
  const monthExpenses = useMemo(
    () => summarizeMonthExpenses(expenses, month),
    [expenses, month]
  );
  const notifications = useMemo(
    () => buildNotifications({ docs, expenses, corrections, leads, attendance, today, myUid }),
    [docs, expenses, corrections, leads, attendance, today, myUid]
  );
  const expenseSeries = useMemo(
    () => monthlyExpenseSeries(expenses, today, 6),
    [expenses, today]
  );
  const workSeries = useMemo(
    () => dailyWorkMinutes(attendance, today, 7),
    [attendance, today]
  );
  const p2Data = useMemo(
    () => ({ attendance, corrections, docs, expenses, leads, myUid }),
    [attendance, corrections, docs, expenses, leads, myUid]
  );
  const approvalQueue = useMemo(() => buildApprovalQueue(p2Data), [p2Data]);
  const monthlyReport = useMemo(
    () => buildMonthlyReport(p2Data, reportMonth),
    [p2Data, reportMonth]
  );
  const downloadReportCsv = () => {
    // BOM so Excel opens Japanese CSV correctly.
    const blob = new Blob([`\uFEFF${monthlyReport.csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-report_${reportMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const hits = useMemo(
    () => searchAll({ query, docs, expenses, leads, members, kind }),
    [query, docs, expenses, leads, members, kind]
  );

  const myStatus =
    todayAtt.myLatest === null
      ? t('未打刻', 'Not punched')
      : todayAtt.myLatest === 'break_start'
        ? t('休憩中', 'On break')
        : todayAtt.myLatest === 'clock_out'
          ? t('退勤済み', 'Clocked out')
          : t('勤務中', 'Working');

  const cards: Array<{
    icon: React.ReactNode;
    title: string;
    main: string;
    sub: string;
    tab: ActiveTab;
  }> = [
    {
      icon: <Clock className="w-4 h-4 text-emerald-400" />,
      title: t('今日の勤怠', "Today's Attendance"),
      main: myUid ? myStatus : `${todayAtt.working}${t('名勤務中', ' working')}`,
      sub: t(
        `勤務中${todayAtt.working}名・休憩${todayAtt.onBreak}名・退勤${todayAtt.finished}名`,
        `${todayAtt.working} working / ${todayAtt.onBreak} on break / ${todayAtt.finished} done`
      ),
      tab: 'attendance',
    },
    {
      icon: <FileCheck2 className="w-4 h-4 text-amber-400" />,
      title: t('承認待ち', 'Awaiting Approval'),
      main: `${pending.total}${t('件', '')}`,
      sub: t(
        `書類${pending.documents}・経費${pending.expenses}・勤怠修正${pending.corrections}`,
        `Docs ${pending.documents} / Expenses ${pending.expenses} / Corrections ${pending.corrections}`
      ),
      tab: 'documents',
    },
    {
      icon: <BriefcaseBusiness className="w-4 h-4 text-sky-400" />,
      title: t('進行中の案件', 'Active Leads'),
      main: `${leadSummary.active}${t('件', '')}`,
      sub: t(
        `見込 ${yen(leadSummary.activeBudgetJpy)}・社長Go待ち${leadSummary.presidentGo}件`,
        `Pipeline ${yen(leadSummary.activeBudgetJpy)} / President Go ${leadSummary.presidentGo}`
      ),
      tab: 'leads',
    },
    {
      icon: <ReceiptJapaneseYen className="w-4 h-4 text-rose-400" />,
      title: t('今月の経費', "This Month's Expenses"),
      main: yen(monthExpenses.totalJpy),
      sub: t(
        `申請中 ${yen(monthExpenses.submittedJpy)}・承認済 ${yen(monthExpenses.approvedJpy)}・支払済 ${yen(monthExpenses.paidJpy)}`,
        `Submitted ${yen(monthExpenses.submittedJpy)} / Approved ${yen(monthExpenses.approvedJpy)} / Paid ${yen(monthExpenses.paidJpy)}`
      ),
      tab: 'expenses',
    },
    {
      icon: <Bot className="w-4 h-4 text-indigo-400" />,
      title: t('Jennifer ，AI 案内', 'Jennifer AI Guide'),
      main:
        notifications.length > 0
          ? t(`要確認 ${notifications.length}件`, `${notifications.length} to check`)
          : t('要確認なし', 'All clear'),
      sub: t('困ったら相談室へ', 'Ask the AI desk anytime'),
      tab: 'assistant',
    },
  ];

  const leadStatusLabel: Record<WebLead['status'], string> = {
    new_lead: t('新規', 'New'),
    hearing: t('ヒアリング', 'Hearing'),
    proposal: t('提案中', 'Proposal'),
    president_go: t('社長Go待ち', 'President Go'),
    won: t('受注', 'Won'),
    lost: t('失注', 'Lost'),
  };
  const kindLabel: Record<SearchHit['kind'], string> = {
    document: t('書類', 'Document'),
    expense: t('経費', 'Expense'),
    lead: t('案件', 'Lead'),
    member: t('メンバー', 'Member'),
  };

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
        {cards.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => onNavigateTab(card.tab)}
            className="text-left rounded-xl border border-slate-200 bg-white p-3 min-h-[44px] cursor-pointer hover:border-emerald-500 transition-colors"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
              {card.icon}
              {card.title}
            </span>
            <span className="block mt-1 text-lg font-bold text-slate-900 leading-tight">{card.main}</span>
            <span className="block mt-0.5 text-[10px] text-slate-500 leading-snug">{card.sub}</span>
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Bell className="w-4 h-4 text-amber-400" />
            {t('お知らせ（アプリ内）', 'Notifications (in-app)')}
            {notifications.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono">
                {notifications.length}
              </span>
            )}
          </h3>
          {notifications.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              {t('いま要確認のお知らせはありません。', 'Nothing needs your attention right now.')}
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(n.tab)}
                    className="w-full text-left min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 cursor-pointer hover:border-emerald-500 transition-colors"
                  >
                    {en ? n.labelEn : n.labelJa}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Search className="w-4 h-4 text-sky-400" />
            {t('検索・絞り込み', 'Search & Filter')}
          </h3>
          <div className="mt-2 flex gap-1.5">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('書類・経費・案件・メンバーを検索', 'Search docs, expenses, leads, members')}
              aria-label={t('検索', 'Search')}
              className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-lg border border-slate-300 text-sm"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as SearchHit['kind'] | 'all')}
              aria-label={t('種類で絞り込み', 'Filter by type')}
              className="min-h-[40px] px-1.5 rounded-lg border border-slate-300 text-xs shrink-0"
            >
              <option value="all">{t('すべて', 'All')}</option>
              <option value="document">{kindLabel.document}</option>
              <option value="expense">{kindLabel.expense}</option>
              <option value="lead">{kindLabel.lead}</option>
              <option value="member">{kindLabel.member}</option>
            </select>
          </div>
          {query.trim() && (
            <ul className="mt-2 space-y-1 max-h-56 overflow-y-auto">
              {hits.length === 0 ? (
                <li className="text-xs text-slate-500 px-1 py-2">
                  {t('見つかりませんでした。', 'No results found.')}
                </li>
              ) : (
                hits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(hit.tab)}
                      className="w-full text-left min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:border-emerald-500 transition-colors"
                    >
                      <span className="text-[10px] font-bold text-emerald-600">{kindLabel[hit.kind]}</span>
                      <span className="block text-xs font-semibold text-slate-900 truncate">{hit.title}</span>
                      <span className="block text-[10px] text-slate-500 truncate">{hit.sub}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-xs font-bold text-slate-900">{t('経費の推移（6か月）', 'Expenses (6 months)')}</h3>
          <div className="mt-2">
            <Bars
              data={expenseSeries.map((s) => ({ label: s.month.slice(5), value: s.totalJpy }))}
              format={(n) => yen(n)}
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-xs font-bold text-slate-900">{t('勤務時間（7日・合計）', 'Work Hours (7 days, total)')}</h3>
          <div className="mt-2">
            <Bars
              data={workSeries.map((s) => ({ label: s.date.slice(5), value: s.minutes }))}
              format={(n) => `${(n / 60).toFixed(1)}h`}
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-xs font-bold text-slate-900">{t('案件の進み具合', 'Lead Pipeline')}</h3>
          <div className="mt-2">
            <Bars
              data={leadSummary.byStatus.map((s) => ({
                label: leadStatusLabel[s.status],
                value: s.count,
              }))}
              format={(n) => `${n}`}
            />
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <FileCheck2 className="w-4 h-4 text-amber-400" />
            {t('承認ワークフロー（申請→確認→承認→記録）', 'Approval Workflow (apply → check → approve → record)')}
          </h3>
          <p className="mt-1 text-[11px] text-slate-500">
            {t(
              `確認待ち ${approvalQueue.submitted}件・差戻し ${approvalQueue.returned}件・記録済み ${approvalQueue.recorded}件`,
              `${approvalQueue.submitted} awaiting check / ${approvalQueue.returned} returned / ${approvalQueue.recorded} recorded`
            )}
          </p>
          {approvalQueue.items.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">{t('承認待ちはありません。', 'Nothing awaiting approval.')}</p>
          ) : (
            <ul className="mt-2 space-y-1 max-h-56 overflow-y-auto">
              {approvalQueue.items.slice(0, 12).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(item.tab)}
                    className="w-full text-left min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:border-emerald-500 transition-colors"
                  >
                    <span className="text-[10px] font-bold text-amber-600">
                      {item.stage === 'submitted' ? t('確認待ち', 'Awaiting check') : t('差戻し', 'Returned')}
                    </span>
                    <span className="block text-xs font-semibold text-slate-900 truncate">{item.title}</span>
                    <span className="block text-[10px] text-slate-500 truncate">{item.sub}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[10px] text-slate-500">
            {t('承認・差戻しは各画面で内容を確認して確定します。', 'Approve or return on each screen after checking the item.')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 print-sheet">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <ReceiptJapaneseYen className="w-4 h-4 text-rose-400" />
            {t('月次レポート（勤怠・案件・経費）', 'Monthly Report (attendance / leads / expenses)')}
          </h3>
          <div className="no-print mt-2 flex flex-wrap items-center gap-1.5">
            <input
              type="month"
              value={reportMonth}
              onChange={(e) => e.target.value && setReportMonth(e.target.value)}
              aria-label={t('対象月', 'Month')}
              className="min-h-[40px] px-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="button"
              onClick={downloadReportCsv}
              className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer hover:border-emerald-500"
            >
              <Download className="w-3.5 h-3.5" />
              {t('CSV（Excel互換）', 'CSV (Excel)')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer hover:border-emerald-500"
            >
              <Printer className="w-3.5 h-3.5" />
              {t('印刷・PDF', 'Print / PDF')}
            </button>
          </div>
          <pre className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-700">
            {en ? monthlyReport.textEn : monthlyReport.textJa}
          </pre>
        </div>
      </div>
    </section>
  );
};
