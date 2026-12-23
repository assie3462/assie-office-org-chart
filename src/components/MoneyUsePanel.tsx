import React, { useEffect, useMemo, useState } from 'react';
import { useTx } from '../i18n';
import { Coins, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  MONEY_USE_CATEGORIES,
  buildMoneyUseCsv,
  computeMoneyUseTotals,
  createMoneyUseEntry,
  formatSenYen,
  moneyUseStorageKey,
  parseMoneyUseEntries,
  senToInputValue,
  sortMoneyUseEntries,
  validateMoneyUseInput,
  type MoneyUseCategory,
  type MoneyUseEntry,
} from '../utils/moneyUse';

interface MoneyUsePanelProps {
  workspaceId: string;
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const inputClass =
  'w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-900';
const labelClass = 'block text-[11px] font-bold text-slate-600 mb-1';

/**
 * 生活費以外のお金の使い道を、0.01円単位まで見える形で記録するパネル。
 * 記録はこの端末のブラウザ（localStorage）にワークスペース別で保存する。
 */
export const MoneyUsePanel: React.FC<MoneyUsePanelProps> = ({ workspaceId }) => {
  const tx = useTx();
  const storageKey = moneyUseStorageKey(workspaceId);
  const [entries, setEntries] = useState<MoneyUseEntry[]>(() => {
    try {
      return parseMoneyUseEntries(window.localStorage.getItem(storageKey));
    } catch {
      return [];
    }
  });
  const [purpose, setPurpose] = useState('');
  const [category, setCategory] = useState<MoneyUseCategory>('AI/API利用料');
  const [date, setDate] = useState(todayIso());
  const [payee, setPayee] = useState('');
  const [memo, setMemo] = useState('');
  const [amountText, setAmountText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterCategory, setFilterCategory] = useState<'all' | MoneyUseCategory>('all');

  useEffect(() => {
    try {
      setEntries(parseMoneyUseEntries(window.localStorage.getItem(storageKey)));
    } catch {
      setEntries([]);
    }
    setEditingId(null);
    setErrors([]);
  }, [storageKey]);

  const persist = (next: MoneyUseEntry[]) => {
    const sorted = sortMoneyUseEntries(next);
    setEntries(sorted);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(sorted));
    } catch {
      setErrors(['保存できませんでした。ブラウザの保存容量を確認してください。']);
    }
  };

  const totals = useMemo(() => computeMoneyUseTotals(entries), [entries]);
  const visibleEntries = useMemo(
    () =>
      entries.filter(
        (e) =>
          (filterMonth === 'all' || e.date.slice(0, 7) === filterMonth) &&
          (filterCategory === 'all' || e.category === filterCategory)
      ),
    [entries, filterMonth, filterCategory]
  );
  const visibleTotals = useMemo(() => computeMoneyUseTotals(visibleEntries), [visibleEntries]);

  const resetForm = () => {
    setPurpose('');
    setPayee('');
    setMemo('');
    setAmountText('');
    setDate(todayIso());
    setEditingId(null);
    setErrors([]);
  };

  const handleSubmit = () => {
    const input = { purpose, category, date, payee, memo, amountText };
    const validation = validateMoneyUseInput(input);
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
    if (editingId) {
      const created = createMoneyUseEntry(input);
      if (!created) return;
      persist(
        entries.map((e) =>
          e.id === editingId
            ? { ...created, id: e.id, createdAt: e.createdAt, updatedAt: new Date().toISOString() }
            : e
        )
      );
    } else {
      const created = createMoneyUseEntry(input);
      if (!created) return;
      persist([created, ...entries]);
    }
    resetForm();
  };

  const handleEdit = (entry: MoneyUseEntry) => {
    setEditingId(entry.id);
    setPurpose(entry.purpose);
    setCategory(entry.category);
    setDate(entry.date);
    setPayee(entry.payee);
    setMemo(entry.memo);
    setAmountText(senToInputValue(entry.amountSen));
    setErrors([]);
  };

  const handleDelete = (entry: MoneyUseEntry) => {
    if (confirmDeleteId !== entry.id) { setConfirmDeleteId(entry.id); return; }
    persist(entries.filter((e) => e.id !== entry.id));
    setConfirmDeleteId(null);
    if (editingId === entry.id) resetForm();
  };

  const handleExportCsv = () => {
    const blob = new Blob([`﻿${buildMoneyUseCsv(visibleEntries)}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `money-use_${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Coins className="h-4 w-4 text-emerald-600" />
{tx("お金の使い道（生活費以外・0.01円単位）")}
</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
{tx("AI/API利用料・サーバー・ドメインなど、生活費以外のお金の使い道を1円未満（0.01円）まで記録して見えるようにします。記録はこの端末に保存されます。")}
</p>

        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
            <div className="text-[11px] font-bold text-slate-500">{tx("合計")}</div>
            <div className="text-base font-bold text-slate-900">{formatSenYen(totals.totalSen)}</div>
            <div className="text-[11px] text-slate-500">{totals.count}件</div>
          </div>
          <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
            <div className="text-[11px] font-bold text-emerald-700">{tx("1円未満の合計")}</div>
            <div className="text-base font-bold text-emerald-900">
              {formatSenYen(totals.subYenTotalSen)}
            </div>
            <div className="text-[11px] text-emerald-700">{totals.subYenCount}件</div>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
            <div className="text-[11px] font-bold text-slate-500">{tx("端数（1円未満部分）の合計")}</div>
            <div className="text-base font-bold text-slate-900">
              {formatSenYen(totals.fractionTotalSen)}
            </div>
            <div className="text-[11px] text-slate-500">{tx("全記録の小数部分")}</div>
          </div>
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div>
            <div className="text-[11px] font-bold text-slate-600">{tx("カテゴリ別合計")}</div>
            <ul className="mt-1 space-y-0.5">
              {totals.byCategory.map((row) => (
                <li
                  key={row.category}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 text-xs"
                >
                  <span className="font-semibold text-slate-700">
                    {row.category}
                    <span className="ml-1 text-slate-400">({row.count}件)</span>
                  </span>
                  <span className="font-bold text-slate-900">{formatSenYen(row.totalSen)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-600">{tx("月合計")}</div>
            {totals.byMonth.length === 0 ? (
              <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-xs text-slate-500">
{tx("まだ記録がありません。")}
</p>
            ) : (
              <ul className="mt-1 space-y-0.5">
                {totals.byMonth.map((row) => (
                  <li
                    key={row.month}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 text-xs"
                  >
                    <span className="font-semibold text-slate-700">
                      {row.month}
                      <span className="ml-1 text-slate-400">({row.count}件)</span>
                    </span>
                    <span className="text-right">
                      <span className="font-bold text-slate-900">{formatSenYen(row.totalSen)}</span>
                      <span className="ml-2 text-emerald-700">
                        1円未満 {formatSenYen(row.subYenTotalSen)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <h4 className="text-sm font-bold text-slate-900">
          {editingId ? '使い道を修正' : '使い道を記録'}
        </h4>
        {errors.length > 0 && (
          <ul className="mt-2 space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="money-use-purpose">
{tx("使い道（目的）")}
</label>
            <input
              id="money-use-purpose"
              className={inputClass}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder={tx("例：Jennifer相談室のAPI利用")}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="money-use-category">
{tx("カテゴリ")}
</label>
            <select
              id="money-use-category"
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value as MoneyUseCategory)}
            >
              {MONEY_USE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="money-use-amount">
{tx("金額（円・0.01円単位）")}
</label>
            <input
              id="money-use-amount"
              className={inputClass}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              inputMode="decimal"
              placeholder={tx("例：0.37")}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="money-use-date">
{tx("日付")}
</label>
            <input
              id="money-use-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="money-use-payee">
{tx("支払先")}
</label>
            <input
              id="money-use-payee"
              className={inputClass}
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder={tx("例：OpenAI")}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="money-use-memo">
{tx("メモ")}
</label>
            <input
              id="money-use-memo"
              className={inputClass}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder={tx("メモ（任意）")}
            />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:border-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? '修正を保存' : '記録する'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-emerald-500"
            >
              <X className="h-3.5 w-3.5" />
{tx("修正をやめる")}
</button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-sm font-bold text-slate-900">{tx("使い道の一覧")}</h4>
          <span className="text-xs text-slate-500">
            {visibleEntries.length}件 / {formatSenYen(visibleTotals.totalSen)}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <select
              aria-label={tx("月で絞り込み")}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
            >
              <option value="all">{tx("全ての月")}</option>
              {totals.byMonth.map((row) => (
                <option key={row.month} value={row.month}>
                  {row.month}
                </option>
              ))}
            </select>
            <select
              aria-label={tx("カテゴリで絞り込み")}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as 'all' | MoneyUseCategory)}
            >
              <option value="all">{tx("全カテゴリ")}</option>
              {MONEY_USE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
{tx("CSV出力")}
</button>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <p className="mt-3 rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
{tx("まだ記録がありません。上のフォームから最初の使い道を記録してください。")}
</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5 pr-2 font-bold">{tx("日付")}</th>
                  <th className="py-1.5 pr-2 font-bold">{tx("使い道（目的）")}</th>
                  <th className="py-1.5 pr-2 font-bold">{tx("カテゴリ")}</th>
                  <th className="py-1.5 pr-2 font-bold">{tx("支払先")}</th>
                  <th className="py-1.5 pr-2 text-right font-bold">{tx("金額")}</th>
                  <th className="py-1.5 pr-2 font-bold">{tx("メモ")}</th>
                  <th className="py-1.5 font-bold">{tx("操作")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 align-top">
                    <td className="py-1.5 pr-2 whitespace-nowrap text-slate-600">{entry.date}</td>
                    <td className="py-1.5 pr-2 font-semibold text-slate-900">{entry.purpose}</td>
                    <td className="py-1.5 pr-2 whitespace-nowrap">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {entry.category}
                      </span>
                    </td>
                    <td className="py-1.5 pr-2 text-slate-600">{entry.payee || '—'}</td>
                    <td
                      className={`py-1.5 pr-2 text-right font-bold whitespace-nowrap ${
                        entry.amountSen < 100 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {formatSenYen(entry.amountSen)}
                    </td>
                    <td className="py-1.5 pr-2 text-slate-600">{entry.memo || '—'}</td>
                    <td className="py-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleEdit(entry)}
                        className="mr-1 inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 font-bold text-slate-700 hover:border-emerald-500"
                      >
                        <Pencil className="h-3 w-3" />
{tx("修正")}
</button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry)}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 px-2 py-1 font-bold text-rose-700 hover:border-emerald-500"
                      >
                        <Trash2 className="h-3 w-3" />
                        {confirmDeleteId === entry.id ? '本当に削除' : '削除'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
