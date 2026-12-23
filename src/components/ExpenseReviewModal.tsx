import React, { useMemo, useState } from 'react';
import { useLanguage, useTx } from '../i18n';
import { suggestExpenseCategory } from '../utils/p2Automation';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  FileImage,
  Plus,
  Send,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExpenseCurrency,
  ExpenseDocType,
  ExpenseLineItem,
  ExpensePaymentMethod,
  ExpensePaymentStatus,
  ExpenseRecord,
  ExpenseTaxRateType,
} from '../types/cloud';
import {
  EXPENSE_ACCOUNT_CATEGORIES,
  EXPENSE_DEPARTMENTS,
  EXPENSE_DOC_TYPE_LABELS,
  EXPENSE_PAYMENT_METHOD_LABELS,
  EXPENSE_PAYMENT_STATUS_LABELS,
  EXPENSE_PROJECTS,
  EXPENSE_TAX_RATE_LABELS,
  defaultPaymentStatusForDocType,
  detectDuplicateExpense,
  formatExpenseReceiptNumber,
  recalculateTaxFromTotal,
  validateExpenseRecord,
} from '../utils/expense';
import { getLocalThumbnail } from '../utils/receiptImage';

interface ExpenseReviewModalProps {
  draft: ExpenseRecord;
  existingExpenses: ExpenseRecord[];
  ocrNotice?: string | null;
  ocrEngineLabel?: string | null;
  previewDataUrl?: string | null;
  isSubmitting?: boolean;
  isLocalPreview?: boolean;
  onSave: (record: ExpenseRecord, targetStatus: 'draft' | 'submitted') => Promise<void> | void;
  onClose: () => void;
}

export const ExpenseReviewModal: React.FC<ExpenseReviewModalProps> = ({
  draft,
  existingExpenses,
  ocrNotice,
  ocrEngineLabel,
  previewDataUrl,
  isSubmitting = false,
  isLocalPreview = false,
  onSave,
  onClose,
}) => {
  const tx = useTx();
  const en = useLanguage() === 'en';
  const [form, setForm] = useState<ExpenseRecord>(draft);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const thumbUrl = useMemo(
    () => previewDataUrl || getLocalThumbnail(form.imageHash),
    [previewDataUrl, form.imageHash]
  );

  const liveWarnings = useMemo(() => validateExpenseRecord(form), [form]);
  // P2 input assist: suggest a category from vendor history / keywords.
  // Suggestion only — applied only when the user taps it.
  const categorySuggestion = useMemo(
    () =>
      suggestExpenseCategory({
        vendorName: form.vendorName,
        summary: form.summary,
        existing: existingExpenses,
        excludeId: form.id,
      }),
    [form.vendorName, form.summary, form.id, existingExpenses]
  );
  const duplicateHit = useMemo(
    () => detectDuplicateExpense(form, existingExpenses),
    [form, existingExpenses]
  );

  const lowConfidenceKeys = useMemo(
    () =>
      Object.entries(form.confidenceFlags || {})
        .filter(([, level]) => level === 'low')
        .map(([key]) => key),
    [form.confidenceFlags]
  );

  const isLow = (key: string) => form.confidenceFlags?.[key] === 'low';

  const fieldClass = (key: string) =>
    `w-full min-h-[44px] sm:min-h-[36px] rounded-lg border px-2.5 py-1.5 text-base sm:text-sm text-slate-900 focus:outline-none focus:ring-2 transition ${
      isLow(key)
        ? 'border-amber-400 bg-amber-50/70 focus:ring-amber-300'
        : 'border-slate-300 bg-white focus:border-slate-500 focus:ring-slate-200'
    }`;

  const renderLabel = (label: string, key?: string, required?: boolean) => (
    <label className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
      <span>
        {label}
        {required && <span className="ml-0.5 text-rose-600">*</span>}
      </span>
      {key && isLow(key) && (
        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300">
          <AlertTriangle className="h-2.5 w-2.5" />
{tx("要確認")}
</span>
      )}
    </label>
  );

  const updateField = <K extends keyof ExpenseRecord>(key: K, value: ExpenseRecord[K]) => {
    setForm((prev) => {
      const next: ExpenseRecord = { ...prev, [key]: value };
      if (key === 'docType') {
        const nextDocType = value as ExpenseDocType;
        next.paymentStatus = defaultPaymentStatusForDocType(nextDocType);
        if (nextDocType === 'invoice' && prev.paymentMethod !== 'bank_transfer') {
          next.paymentMethod = 'unpaid';
        }
      }
      return next;
    });
  };

  const handleRecalcTax = () => {
    const { subtotalExclTax, taxAmount } = recalculateTaxFromTotal(
      form.totalInclTax,
      form.taxRateType
    );
    setForm((prev) => ({ ...prev, subtotalExclTax, taxAmount }));
  };

  const handleLineItemChange = (
    idx: number,
    patch: Partial<ExpenseLineItem>
  ) => {
    setForm((prev) => {
      const nextItems = prev.lineItems.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, ...patch };
        if (patch.qty !== undefined || patch.unitPrice !== undefined) {
          updated.amount = Math.max(0, Math.round(updated.qty * updated.unitPrice));
        }
        return updated;
      });
      return { ...prev, lineItems: nextItems };
    });
  };

  const addLineItem = () => {
    setForm((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        { name: '', qty: 1, unitPrice: 0, amount: 0, taxRate: prev.taxRateType === '8' ? '8' : '10' },
      ],
    }));
  };

  const removeLineItem = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== idx),
    }));
  };

  const handleAction = async (targetStatus: 'draft' | 'submitted') => {
    setErrorMsg(null);
    if (targetStatus === 'submitted') {
      if (!form.issueDate) {
        setErrorMsg('提出するには「発行日」を入力してください。');
        return;
      }
      if (!form.vendorName.trim()) {
        setErrorMsg('提出するには「支払先・発行者」を入力してください。');
        return;
      }
      if (form.totalInclTax <= 0) {
        setErrorMsg('提出するには「税込合計金額」を1円以上で入力してください。');
        return;
      }
    }

    const enriched: ExpenseRecord = {
      ...form,
      vendorName: form.vendorName.trim() || (targetStatus === 'draft' ? '未入力（下書き）' : ''),
      validationWarnings: liveWarnings,
      duplicateOfId: duplicateHit?.duplicate.id,
      status: targetStatus,
    };

    try {
      await onSave(enriched, targetStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '保存中にエラーが発生しました。');
    }
  };

  const sourceBadge =
    form.extractionSource === 'gemini'
      ? { label: ocrEngineLabel || 'Gemini無料枠（gemini-4-hydrogen）読取', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
      : ocrEngineLabel
        ? { label: ocrEngineLabel, cls: 'bg-teal-50 text-teal-800 border-teal-200' }
        : form.extractionSource === 'fallback_manual'
          ? { label: 'フォールバック手入力', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
          : { label: '手入力', cls: 'bg-slate-100 text-slate-700 border-slate-200' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tx("経費精算の内容確認")}
    >
      <div className="flex h-full sm:h-auto sm:max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl sm:border sm:border-slate-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-5 sm:py-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
{tx("証憑の確認・精算内容の確定")}
</h3>
              <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${sourceBadge.cls}`}>
                {sourceBadge.label}
              </span>
              {isLocalPreview && (
                <span className="inline-flex items-center rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
{tx("ローカル確認保存")}
</span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
{tx("受付番号:")} <span className="font-mono-tabular font-semibold">{formatExpenseReceiptNumber(form.id)}</span>
              {lowConfidenceKeys.length > 0 && (
                <span className="ml-2 font-semibold text-amber-700">
                  （要確認 {lowConfidenceKeys.length}件）
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:border-emerald-500 hover:text-slate-800 shrink-0 cursor-pointer"
            aria-label={tx("閉じる")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5 space-y-3">
          {ocrNotice && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{ocrNotice}</span>
              </div>
            </div>
          )}

          {duplicateHit && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">
                    重複の可能性を検出しました（{duplicateHit.reason === 'hash' ? '同一画像ハッシュ一致' : '発行日・金額・支払先一致'}）
                  </p>
                  <p className="mt-0.5">
                    既存記録: {formatExpenseReceiptNumber(duplicateHit.duplicate.id)} /{' '}
                    {duplicateHit.duplicate.issueDate} / {duplicateHit.duplicate.vendorName} / ¥
                    {duplicateHit.duplicate.totalInclTax.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {liveWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-900">
              <p className="font-bold mb-1">自動検証チェック（{liveWarnings.length}件）</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {liveWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Evidence Thumbnail & Hash Bar */}
          {(thumbUrl || form.imageHash) && (
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={tx("証憑サムネイル")}
                  className="h-28 w-24 shrink-0 rounded-lg border border-slate-300 bg-white object-contain"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-400">
                  <FileImage className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">
                  ファイル名: {form.imageFileName || '証憑画像'}
                  {typeof form.imageSizeBytes === 'number' && (
                    <span className="ml-2 font-normal text-slate-500">
                      ({Math.max(1, Math.round(form.imageSizeBytes / 1024)).toLocaleString()} KB)
                    </span>
                  )}
                </p>
                {form.imageHash && (
                  <p className="break-all font-mono-tabular text-[11px] text-slate-500">
                    SHA-256: {form.imageHash}
                  </p>
                )}
                <p className="text-[11px] text-slate-500">
{tx("無料枠（Firebase Spark）厳守のため、画像本体はクラウド保存せず「ハッシュ＋抽出項目」のみ保存します。サムネイルはこの端末内のみに一時保持されます。")}
</p>
              </div>
            </div>
          )}

          {/* Main fields grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              {renderLabel('書類種別', 'docType', true)}
              <select
                value={form.docType}
                onChange={(e) => updateField('docType', e.target.value as ExpenseDocType)}
                className={fieldClass('docType')}
              >
                {(Object.keys(EXPENSE_DOC_TYPE_LABELS) as ExpenseDocType[]).map((k) => (
                  <option key={k} value={k}>
                    {EXPENSE_DOC_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {renderLabel('発行日', 'issueDate', true)}
              <input
                type="date"
                value={form.issueDate}
                onChange={(e) => updateField('issueDate', e.target.value)}
                className={fieldClass('issueDate')}
              />
            </div>

            <div>
              {renderLabel('支払期限（請求書等）', 'dueDate')}
              <input
                type="date"
                value={form.dueDate || ''}
                onChange={(e) => updateField('dueDate', e.target.value || undefined)}
                className={fieldClass('dueDate')}
              />
            </div>

            <div className="sm:col-span-2">
              {renderLabel('支払先・発行者名', 'vendorName', true)}
              <input
                type="text"
                maxLength={140}
                value={form.vendorName}
                onChange={(e) => updateField('vendorName', e.target.value)}
                placeholder={tx("例: 博多ステーショナリー")}
                className={fieldClass('vendorName')}
              />
            </div>

            <div>
              {renderLabel('インボイス登録番号', 'invoiceNumber')}
              <input
                type="text"
                maxLength={20}
                value={form.invoiceNumber || ''}
                onChange={(e) => updateField('invoiceNumber', e.target.value.toUpperCase() || undefined)}
                placeholder="T1234567890123"
                className={`${fieldClass('invoiceNumber')} font-mono-tabular`}
              />
            </div>

            {/* Amounts */}
            <div>
              {renderLabel('税込合計金額', 'totalInclTax', true)}
              <input
                type="number"
                min={0}
                value={form.totalInclTax}
                onChange={(e) => updateField('totalInclTax', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                className={`${fieldClass('totalInclTax')} font-mono-tabular font-semibold`}
              />
            </div>

            <div>
              {renderLabel('税率区分', 'taxRateType', true)}
              <div className="flex gap-1.5">
                <select
                  value={form.taxRateType}
                  onChange={(e) => updateField('taxRateType', e.target.value as ExpenseTaxRateType)}
                  className={fieldClass('taxRateType')}
                >
                  {(Object.keys(EXPENSE_TAX_RATE_LABELS) as ExpenseTaxRateType[]).map((k) => (
                    <option key={k} value={k}>
                      {EXPENSE_TAX_RATE_LABELS[k]}
                    </option>
                  ))}
                </select>
                {(form.taxRateType === '10' || form.taxRateType === '8' || form.taxRateType === 'exempt') && (
                  <button
                    type="button"
                    onClick={handleRecalcTax}
                    title={tx("税込合計から税抜・税額を自動計算")}
                    className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-slate-700 hover:border-emerald-500"
                  >
                    <Calculator className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              {renderLabel('通貨')}
              <select
                value={form.currency}
                onChange={(e) => updateField('currency', e.target.value as ExpenseCurrency)}
                className={fieldClass('currency')}
              >
                <option value="JPY">{tx("JPY（日本円）")}</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="OTHER">{tx("その他")}</option>
              </select>
            </div>

            <div>
              {renderLabel('税抜額', 'subtotalExclTax')}
              <input
                type="number"
                min={0}
                value={form.subtotalExclTax}
                onChange={(e) => updateField('subtotalExclTax', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                className={`${fieldClass('subtotalExclTax')} font-mono-tabular`}
              />
            </div>

            <div>
              {renderLabel('消費税額', 'taxAmount')}
              <input
                type="number"
                min={0}
                value={form.taxAmount}
                onChange={(e) => updateField('taxAmount', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                className={`${fieldClass('taxAmount')} font-mono-tabular`}
              />
            </div>

            <div>
              {renderLabel('支払方法', 'paymentMethod')}
              <select
                value={form.paymentMethod}
                onChange={(e) => updateField('paymentMethod', e.target.value as ExpensePaymentMethod)}
                className={fieldClass('paymentMethod')}
              >
                {(Object.keys(EXPENSE_PAYMENT_METHOD_LABELS) as ExpensePaymentMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {EXPENSE_PAYMENT_METHOD_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {renderLabel('支払状況')}
              <select
                value={form.paymentStatus}
                onChange={(e) => updateField('paymentStatus', e.target.value as ExpensePaymentStatus)}
                className={fieldClass('paymentStatus')}
              >
                {(Object.keys(EXPENSE_PAYMENT_STATUS_LABELS) as ExpensePaymentStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {EXPENSE_PAYMENT_STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {renderLabel('勘定科目・経費区分', 'accountCategory', true)}
              <select
                value={form.accountCategory}
                onChange={(e) => updateField('accountCategory', e.target.value)}
                className={fieldClass('accountCategory')}
              >
                {EXPENSE_ACCOUNT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {categorySuggestion && categorySuggestion.category !== form.accountCategory && (
                <button
                  type="button"
                  onClick={() => updateField('accountCategory', categorySuggestion.category)}
                  className="mt-1 w-full min-h-[36px] rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-left text-[11px] font-semibold text-emerald-900 cursor-pointer hover:border-emerald-500"
                >
                  {en
                    ? `Suggested: ${categorySuggestion.category} — ${categorySuggestion.reasonEn} (tap to apply)`
                    : `おすすめ：${categorySuggestion.category}（${categorySuggestion.reasonJa}）タップで反映`}
                </button>
              )}
            </div>

            <div>
              {renderLabel('部門', 'department', true)}
              <select
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                className={fieldClass('department')}
              >
                {EXPENSE_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {renderLabel('プロジェクト')}
              <select
                value={form.project}
                onChange={(e) => updateField('project', e.target.value)}
                className={fieldClass('project')}
              >
                {EXPENSE_PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              {renderLabel('摘要・メモ')}
              <input
                type="text"
                maxLength={300}
                value={form.summary}
                onChange={(e) => updateField('summary', e.target.value)}
                placeholder={tx("例: 打合せ用の資料印刷・飲料購入")}
                className={fieldClass('summary')}
              />
            </div>
          </div>

          {/* Mixed tax breakdown */}
          {form.taxRateType === 'mixed' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-bold text-slate-700">{tx("軽減8%・標準10% 混在内訳")}</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600">{tx("8%対象 税抜")}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.subtotal8 ?? 0}
                    onChange={(e) => updateField('subtotal8', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600">{tx("8% 消費税")}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.tax8Amount ?? 0}
                    onChange={(e) => updateField('tax8Amount', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600">{tx("10%対象 税抜")}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.subtotal10 ?? 0}
                    onChange={(e) => updateField('subtotal10', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-slate-600">{tx("10% 消費税")}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.tax10Amount ?? 0}
                    onChange={(e) => updateField('tax10Amount', Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Line items */}
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">
                明細行（{form.lineItems.length}件）
              </p>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-500"
              >
                <Plus className="h-3 w-3" />
{tx("行を追加")}
</button>
            </div>
            {form.lineItems.length === 0 ? (
              <p className="text-xs text-slate-400">{tx("明細は登録されていません（任意入力）。")}</p>
            ) : (
              <div className="space-y-2">
                {form.lineItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50 p-2"
                  >
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleLineItemChange(idx, { name: e.target.value })}
                      placeholder={tx("品目名")}
                      className="col-span-12 rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-5"
                    />
                    <input
                      type="number"
                      min={0}
                      value={item.qty}
                      onChange={(e) => handleLineItemChange(idx, { qty: Math.max(0, Number(e.target.value) || 0) })}
                      placeholder={tx("数量")}
                      className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono-tabular sm:col-span-2"
                    />
                    <input
                      type="number"
                      min={0}
                      value={item.amount}
                      onChange={(e) => handleLineItemChange(idx, { amount: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                      placeholder={tx("金額")}
                      className="col-span-5 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono-tabular sm:col-span-2"
                    />
                    <select
                      value={item.taxRate}
                      onChange={(e) => handleLineItemChange(idx, { taxRate: e.target.value as ExpenseLineItem['taxRate'] })}
                      className="col-span-3 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs sm:col-span-2"
                    >
                      <option value="10">10%</option>
                      <option value="8">8%</option>
                      <option value="exempt">{tx("非課税")}</option>
                      <option value="unknown">{tx("不明")}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      className="col-span-1 flex justify-center rounded p-1 text-slate-400 hover:border-emerald-500 hover:text-rose-600"
                      aria-label={tx("明細削除")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer actions with safe-area padding */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 shrink-0 safe-pb">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>{tx("金額整合性・必須項目・重複を自動チェック済み")}</span>
          </div>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] sm:min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3.5 text-xs font-semibold text-slate-700 hover:border-emerald-500 disabled:opacity-50 cursor-pointer"
            >
{tx("閉じる")}
</button>
            <button
              type="button"
              onClick={() => handleAction('draft')}
              disabled={isSubmitting}
              className="min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-white px-2.5 sm:px-3.5 text-xs font-semibold text-slate-900 hover:border-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
{tx("下書き")}
</button>
            <button
              type="button"
              onClick={() => handleAction('submitted')}
              disabled={isSubmitting}
              className="min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 sm:px-4 text-xs font-bold text-white hover:border-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
{tx("提出する")}
</button>
          </div>
        </div>
      </div>
    </div>
  );
};
