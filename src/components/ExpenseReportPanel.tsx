import React, { useMemo, useState } from 'react';
import { useTx } from '../i18n';
import {
  Download,
  FileBarChart2,
  Printer,
  Save,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import type { ExpenseRecord, ExpenseReport, ExpenseReportBreakdownRow } from '../types/cloud';
import {
  EXPENSE_DEPARTMENTS,
  EXPENSE_PROJECTS,
  EXPENSE_STATUS_LABELS,
  buildExpenseReport,
  buildExpenseReportCsv,
  formatExpenseReceiptNumber,
} from '../utils/expense';

interface ExpenseReportPanelProps {
  expenses: ExpenseRecord[];
  savedReports: ExpenseReport[];
  workspaceId: string;
  actorUid: string;
  actorName: string;
  canEdit: boolean;
  canDelete: boolean;
  isLocalPreview: boolean;
  onSaveReport: (report: ExpenseReport) => Promise<void> | void;
  onUpdateReportNotes: (
    reportId: string,
    title: string,
    autoSummary: string,
    manualNotes: string
  ) => Promise<void> | void;
  onDeleteReport: (reportId: string, title: string) => Promise<void> | void;
}

function downloadCsvFile(fileName: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

const BreakdownTable: React.FC<{
  title: string;
  rows: ExpenseReportBreakdownRow[];
  totalInclTax: number;
}> = ({ title, rows, totalInclTax }) => { const tx = useTx(); return (
  <div className="rounded-xl border border-slate-200 bg-white p-4 print-break-inside-avoid">
    <h4 className="mb-2.5 text-sm font-bold text-slate-900">{title}</h4>
    {rows.length === 0 ? (
      <p className="text-xs text-slate-400">{tx("該当データはありません。")}</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[380px] text-left text-xs">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-1.5 pr-2 font-semibold">{tx("項目")}</th>
              <th className="py-1.5 px-2 text-right font-semibold">{tx("件数")}</th>
              <th className="py-1.5 px-2 text-right font-semibold">{tx("税抜額")}</th>
              <th className="py-1.5 px-2 text-right font-semibold">{tx("消費税")}</th>
              <th className="py-1.5 pl-2 text-right font-semibold">{tx("税込合計")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const share =
                totalInclTax > 0 ? Math.round((row.totalInclTax / totalInclTax) * 100) : 0;
              return (
                <tr key={row.label}>
                  <td className="py-2 pr-2 font-medium text-slate-800">
                    <div>{row.label}</div>
                    <div className="mt-1 h-1.5 w-full max-w-[140px] rounded-full bg-slate-100 no-print">
                      <div
                        className="h-1.5 rounded-full bg-slate-800"
                        style={{ width: `${Math.min(100, share)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2 px-2 text-right font-mono-tabular text-slate-700">
                    {row.count}
                  </td>
                  <td className="py-2 px-2 text-right font-mono-tabular text-slate-700">
                    ¥{row.subtotalExclTax.toLocaleString()}
                  </td>
                  <td className="py-2 px-2 text-right font-mono-tabular text-slate-700">
                    ¥{row.taxAmount.toLocaleString()}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono-tabular font-semibold text-slate-900">
                    ¥{row.totalInclTax.toLocaleString()}
                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                      ({share}%)
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </div>
); };

export const ExpenseReportPanel: React.FC<ExpenseReportPanelProps> = ({
  expenses,
  savedReports,
  workspaceId,
  actorUid,
  actorName,
  canEdit,
  canDelete,
  isLocalPreview,
  onSaveReport,
  onUpdateReportNotes,
  onDeleteReport,
}) => {
  const tx = useTx();
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [periodStart, setPeriodStart] = useState(`${defaultMonth}-01`);
  const [periodEnd, setPeriodEnd] = useState(new Date().toISOString().slice(0, 10));
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [applicantFilter, setApplicantFilter] = useState('all');
  const [customTitle, setCustomTitle] = useState('');

  const [activeReport, setActiveReport] = useState<ExpenseReport | null>(null);
  const [isSavedRecord, setIsSavedRecord] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const applicantOptions = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach((e) => {
      if (e.applicantName) set.add(e.applicantName);
    });
    return Array.from(set).sort();
  }, [expenses]);

  const handleGenerate = () => {
    setErrorMsg(null);
    setStatusMessage(null);
    if (!periodStart || !periodEnd || periodEnd < periodStart) {
      setErrorMsg('対象期間（開始日 ≦ 終了日）を正しく指定してください。');
      return;
    }
    const generated = buildExpenseReport(expenses, {
      workspaceId,
      title: customTitle.trim() || undefined,
      periodStart,
      periodEnd,
      departmentFilter,
      projectFilter,
      applicantFilter,
      createdBy: actorUid,
      createdByName: actorName,
    });
    setActiveReport(generated);
    setIsSavedRecord(false);
    setStatusMessage(
      generated.expenseCount > 0
        ? `実データ ${generated.expenseCount}件から実績報告書を生成しました。内容確認・編集のうえ保存または印刷できます。`
        : '対象期間の実データはありません（0件・¥0として集計しました）。捏造データやダミー数値は含めません。'
    );
  };

  const handleSave = async () => {
    if (!activeReport) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      if (isSavedRecord) {
        await onUpdateReportNotes(
          activeReport.id,
          activeReport.title,
          activeReport.autoSummary,
          activeReport.manualNotes
        );
        setStatusMessage('保存済みの実績報告書を更新しました。');
      } else {
        await onSaveReport(activeReport);
        setIsSavedRecord(true);
        setStatusMessage('実績報告書を保存しました。');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '報告書の保存に失敗しました。');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (!activeReport) return;
    const csv = buildExpenseReportCsv(activeReport);
    downloadCsvFile(`expense_report_${activeReport.periodStart}_${activeReport.periodEnd}.csv`, csv);
  };

  const handleOpenSaved = (report: ExpenseReport) => {
    setActiveReport(report);
    setIsSavedRecord(true);
    setErrorMsg(null);
    setStatusMessage(`保存済み報告書「${report.title}」を表示しています。`);
  };

  return (
    <div className="space-y-5">
      {/* Generator controls (hidden when printing) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileBarChart2 className="h-4 w-4 text-slate-700" />
{tx("実績報告書ジェネレーター（実データ集計のみ）")}
</h3>
            <p className="mt-0.5 text-xs text-slate-500">
{tx("登録済みの実精算データのみを集計して自動生成します。推測値や架空データは一切追加しません。")}
</p>
          </div>
          {isLocalPreview && (
            <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
{tx("ローカル確認モード")}
</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("開始日")}</label>
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("終了日")}</label>
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("報告書タイトル（任意）")}</label>
            <input
              type="text"
              maxLength={140}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={tx("未入力時は期間から自動設定")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("部門")}</label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="all">{tx("全部門")}</option>
              {EXPENSE_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("プロジェクト")}</label>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="all">{tx("全プロジェクト")}</option>
              {EXPENSE_PROJECTS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("申請者")}</label>
            <select
              value={applicantFilter}
              onChange={(e) => setApplicantFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="all">{tx("全申請者")}</option>
              {applicantOptions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-emerald-500"
          >
            <FileBarChart2 className="h-3.5 w-3.5" />
{tx("実績報告書を自動生成")}
</button>
          <span className="text-xs text-slate-500">
{tx("現在の精算データ総数:")} <strong className="font-mono-tabular">{expenses.length}</strong> {tx("件")}
</span>
        </div>

        {statusMessage && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Active Report Sheet */}
      {activeReport && (
        <div className="print-sheet rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
{tx("Office Org Chart / 経費精算 実績報告書")}
</p>
              {canEdit ? (
                <input
                  type="text"
                  maxLength={140}
                  value={activeReport.title}
                  onChange={(e) => setActiveReport({ ...activeReport, title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-lg font-bold text-slate-900 focus:border-slate-500 focus:bg-white focus:outline-none print:border-0 print:bg-transparent print:p-0"
                />
              ) : (
                <h3 className="mt-1 text-lg font-bold text-slate-900">{activeReport.title}</h3>
              )}
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>{tx("対象期間:")} <strong className="font-mono-tabular">{activeReport.periodStart} 〜 {activeReport.periodEnd}</strong></span>
                <span>部門: {activeReport.departmentFilter === 'all' ? '全部門' : activeReport.departmentFilter}</span>
                <span>PJ: {activeReport.projectFilter === 'all' ? '全プロジェクト' : activeReport.projectFilter}</span>
                <span>申請者: {activeReport.applicantFilter === 'all' ? '全申請者' : activeReport.applicantFilter}</span>
                <span>作成者: {activeReport.createdByName}</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:border-emerald-500 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSavedRecord ? '変更を保存' : '報告書を保存'}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500"
              >
                <Printer className="h-3.5 w-3.5" />
{tx("印刷 / PDF保存")}
</button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
{tx("CSV出力")}
</button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print-break-inside-avoid">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold text-slate-500">{tx("有効精算件数")}</p>
              <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
                {activeReport.expenseCount}
                <span className="ml-1 text-xs font-normal text-slate-500">{tx("件")}</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold text-slate-500">{tx("税込合計")}</p>
              <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
                ¥{activeReport.totalInclTax.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold text-slate-500">{tx("税抜 / 消費税")}</p>
              <p className="mt-1 font-mono-tabular text-sm font-bold text-slate-900">
                ¥{activeReport.subtotalExclTax.toLocaleString()}
              </p>
              <p className="font-mono-tabular text-xs text-slate-600">
                税 ¥{activeReport.taxAmount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold text-slate-500">{tx("直前同期間比")}</p>
              {activeReport.prevPeriodDiffPct !== null ? (
                <>
                  <p
                    className={`mt-1 font-mono-tabular text-2xl font-bold ${
                      activeReport.prevPeriodDiffPct > 0
                        ? 'text-rose-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {activeReport.prevPeriodDiffPct >= 0 ? '+' : ''}
                    {activeReport.prevPeriodDiffPct}%
                  </p>
                  <p className="font-mono-tabular text-[11px] text-slate-500">
                    前期 ¥{(activeReport.prevPeriodTotalInclTax ?? 0).toLocaleString()}
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-xs font-medium text-slate-500">
{tx("比較対象データなし")}
</p>
              )}
            </div>
          </div>

          {/* Status Summary & Highlights */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 print-break-inside-avoid">
            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-2.5 text-sm font-bold text-slate-900">{tx("承認・支払ステータス内訳")}</h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(['draft', 'submitted', 'approved', 'rejected', 'paid', 'cancelled'] as const).map(
                  (st) => (
                    <div key={st} className="rounded-lg border border-slate-100 bg-slate-50 py-2">
                      <p className="text-[10px] font-semibold text-slate-500">
                        {EXPENSE_STATUS_LABELS[st]}
                      </p>
                      <p className="font-mono-tabular text-base font-bold text-slate-900">
                        {activeReport.statusCounts[st] ?? 0}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-2.5 text-sm font-bold text-slate-900">{tx("主な注目点・要確認項目")}</h4>
              {activeReport.highlights.length === 0 ? (
                <p className="text-xs text-slate-400">{tx("特記事項はありません。")}</p>
              ) : (
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {activeReport.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <BreakdownTable
              title={tx("勘定科目別 集計")}
              rows={activeReport.byCategory}
              totalInclTax={activeReport.totalInclTax}
            />
            <BreakdownTable
              title={tx("部門別 集計")}
              rows={activeReport.byDepartment}
              totalInclTax={activeReport.totalInclTax}
            />
            <BreakdownTable
              title={tx("月別 推移")}
              rows={activeReport.byMonth}
              totalInclTax={activeReport.totalInclTax}
            />
            <BreakdownTable
              title={tx("主要支払先（上位10社）")}
              rows={activeReport.topVendors}
              totalInclTax={activeReport.totalInclTax}
            />
          </div>

          {/* Summary & Notes */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 print-break-inside-avoid">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-900">
{tx("自動要約文（編集可能）")}
</label>
              <textarea
                rows={5}
                maxLength={3000}
                readOnly={!canEdit}
                value={activeReport.autoSummary}
                onChange={(e) => setActiveReport({ ...activeReport, autoSummary: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-800 focus:border-slate-500 focus:outline-none print:border-slate-200"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-900">
{tx("所見・補足コメント（手動追記）")}
</label>
              <textarea
                rows={5}
                maxLength={1500}
                readOnly={!canEdit}
                value={activeReport.manualNotes}
                onChange={(e) => setActiveReport({ ...activeReport, manualNotes: e.target.value })}
                placeholder={tx("次月への改善事項や予算消化の見通しなどを記入できます。")}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-800 focus:border-slate-500 focus:outline-none print:border-slate-200"
              />
            </div>
          </div>

          {/* Source IDs traceability */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 print-break-inside-avoid">
            <p className="font-semibold text-slate-800">
              集計根拠（元データ参照）: {activeReport.sourceExpenseCount}件
              {activeReport.sourceExpenseCount > activeReport.sourceExpenseIds.length &&
                `（先頭 ${activeReport.sourceExpenseIds.length}件 の受付番号を記録）`}
            </p>
            {activeReport.sourceExpenseIds.length > 0 && (
              <p className="mt-1 break-all font-mono-tabular text-[10px] text-slate-500">
                {activeReport.sourceExpenseIds.map((id) => formatExpenseReceiptNumber(id)).join(', ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Saved Reports List */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h4 className="mb-3 text-sm font-bold text-slate-900">
          保存済みの実績報告書（{savedReports.length}件）
        </h4>
        {savedReports.length === 0 ? (
          <p className="text-xs text-slate-400">
{tx("まだ保存済みの実績報告書はありません。上のフォームから生成・保存してください。")}
</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{rep.title}</p>
                  <p className="text-xs text-slate-500">
                    <span className="font-mono-tabular">{rep.periodStart} 〜 {rep.periodEnd}</span>
                    {' / '}
                    <span className="font-mono-tabular">{rep.expenseCount}件</span>
                    {' / '}
                    <span className="font-mono-tabular font-semibold text-slate-700">
                      ¥{rep.totalInclTax.toLocaleString()}
                    </span>
                    {' / 作成: '}
                    {rep.createdByName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenSaved(rep)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-500"
                  >
{tx("表示・印刷")}
</button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteReport(rep.id, rep.title)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:border-emerald-500"
                      aria-label={tx("報告書削除")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
