import React, { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Plane,
  Plus,
  ReceiptJapaneseYen,
  ShieldAlert,
  Train,
  Upload,
  X,
} from 'lucide-react';
import type { ApprovalDocument, WorkspaceRole } from '../types/cloud';
import {
  calculateTransportationItem,
  evaluateApprovalRoute,
  generateZenginTransferCsv,
  parseIcCardCsv,
  WORKFLOW_TEMPLATES,
  type PaymentScheduleRecord,
  type TransportationTripItem,
  type WorkflowTemplateType,
} from '../utils/workflowTemplates';

export interface WorkflowTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  actorUid: string;
  actorName: string;
  actorRole: WorkspaceRole;
  isManager: boolean;
  workspaceId: string;
  onSaveAsDocument: (doc: Partial<ApprovalDocument>) => Promise<void>;
}

export const WorkflowTemplatesModal: React.FC<WorkflowTemplatesModalProps> = ({
  isOpen,
  onClose,
  actorUid,
  actorName,
  actorRole,
  isManager,
  workspaceId,
  onSaveAsDocument,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<WorkflowTemplateType>('expense');
  const [title, setTitle] = useState('');
  const [amountJpy, setAmountJpy] = useState<number>(0);
  const [department, setDepartment] = useState('総務・管理');
  const [project, setProject] = useState('社内共通');
  const [summary, setSummary] = useState('');
  const [partner, setPartner] = useState('');

  // Transportation specific items
  const [tripItems, setTripItems] = useState<TransportationTripItem[]>([]);
  const [routeFrom, setRouteFrom] = useState('');
  const [routeTo, setRouteTo] = useState('');
  const [fare, setFare] = useState<number>(0);
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [commuterDeduction, setCommuterDeduction] = useState<number>(0);

  // Zengin export demo modal
  const [isZenginOpen, setIsZenginOpen] = useState(false);

  if (!isOpen) return null;

  const currentDef = WORKFLOW_TEMPLATES[selectedTemplate];

  // Routing check
  const routeCheck = evaluateApprovalRoute({
    templateType: selectedTemplate,
    amountJpy,
    applicantUid: actorUid,
    actorUid,
    actorRole,
    isManager,
  });

  const handleAddTripItem = () => {
    if (!routeFrom || !routeTo || fare <= 0) {
      alert('区間と運賃を入力してください。');
      return;
    }
    const { netAmount } = calculateTransportationItem(fare, isRoundTrip, commuterDeduction);
    const newItem: TransportationTripItem = {
      id: `trip_${Date.now()}`,
      tripDate: new Date().toISOString().slice(0, 10),
      routeFrom,
      routeTo,
      transportMethod: 'train',
      isRoundTrip,
      fareAmountJpy: fare,
      commuterDeductionJpy: commuterDeduction,
      netAmountJpy: netAmount,
      purpose: summary || '移動',
    };
    const next = [...tripItems, newItem];
    setTripItems(next);
    // Update total amount
    const total = next.reduce((sum, item) => sum + item.netAmountJpy, 0);
    setAmountJpy(total);

    setRouteFrom('');
    setRouteTo('');
    setFare(0);
    setCommuterDeduction(0);
  };

  const handleIcCardCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseIcCardCsv(String(reader.result || ''));
      if (parsed.length > 0) {
        const next = [...tripItems, ...parsed];
        setTripItems(next);
        const total = next.reduce((sum, item) => sum + item.netAmountJpy, 0);
        setAmountJpy(total);
        alert(`ICカード履歴から ${parsed.length}件 を取り込みました。`);
      } else {
        alert('有効な交通費明細行が見つかりませんでした。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || `[${currentDef.title}] ${actorName}`;

    let tripDetailsNote = '';
    if (selectedTemplate === 'transportation' && tripItems.length > 0) {
      tripDetailsNote = tripItems
        .map(
          (t) =>
            `• ${t.tripDate} ${t.routeFrom}〜${t.routeTo} (${t.isRoundTrip ? '往復' : '片道'} ¥${t.fareAmountJpy}${
              t.commuterDeductionJpy > 0 ? ` 定期控除¥${t.commuterDeductionJpy}` : ''
            } = 計¥${t.netAmountJpy})`
        )
        .join('\n');
    }

    const payload: Partial<ApprovalDocument> = {
      docType: currentDef.defaultDocType,
      title: finalTitle,
      issuerOrRecipient: partner.trim() || '社内申請',
      issueDate: new Date().toISOString().slice(0, 10),
      amountInclTax: amountJpy,
      department,
      project,
      priority: 'normal',
      summary: `${summary.trim()}${tripDetailsNote ? '\n\n【交通費明細】\n' + tripDetailsNote : ''}`,
      applicantUid: actorUid,
      applicantName: actorName,
    };

    await onSaveAsDocument(payload);
    onClose();
  };

  const handleExportZenginSample = () => {
    const payments: PaymentScheduleRecord[] = [
      {
        id: `PAY_${Date.now()}`,
        title: title || '交通費・経費精算',
        recipientName: actorName,
        amountJpy: amountJpy || 10000,
        scheduledPayDate: new Date().toISOString().slice(0, 10),
        paymentMethod: 'bank_transfer',
        bankCodeMasked: '福岡銀行(0177) 支店(***) 口座(***1234)',
        isPaid: false,
      },
    ];
    const csv = generateZenginTransferCsv(payments);
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `全銀振込データ_${actorName}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="申請・承認ワークフロー"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden text-xs">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ReceiptJapaneseYen className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold">申請・承認ワークフロー（楽々風）</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="text-slate-400 hover:text-white cursor-pointer px-1.5 py-0.5 rounded"
          >
            ✕
          </button>
        </div>

        {/* Template Selector Grid */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 shrink-0">
          <span className="text-[11px] font-bold text-slate-700 block mb-2">テンプレートを選択:</span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {(Object.keys(WORKFLOW_TEMPLATES) as WorkflowTemplateType[]).map((typeKey) => {
              const def = WORKFLOW_TEMPLATES[typeKey];
              const isSel = selectedTemplate === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => {
                    setSelectedTemplate(typeKey);
                    setDepartment(def.defaultDepartment);
                  }}
                  className={`p-2 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    isSel
                      ? 'border-slate-900 bg-white shadow-xs font-bold text-slate-900 ring-2 ring-slate-900/10'
                      : 'border-slate-200 bg-white/70 hover:bg-white text-slate-600'
                  }`}
                >
                  {typeKey === 'expense' && <ReceiptJapaneseYen className="w-4 h-4 text-emerald-600" />}
                  {typeKey === 'transportation' && <Train className="w-4 h-4 text-sky-600" />}
                  {typeKey === 'business_trip' && <Plane className="w-4 h-4 text-indigo-600" />}
                  {typeKey === 'purchase_ringi' && <FileSpreadsheet className="w-4 h-4 text-amber-600" />}
                  {typeKey === 'leave_request' && <CalendarCheck className="w-4 h-4 text-rose-600" />}
                  {typeKey === 'other' && <FileCheck2 className="w-4 h-4 text-slate-600" />}
                  <span className="text-[10px] leading-tight">{def.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmitForm} className="p-4 overflow-y-auto space-y-3 flex-1">
          {/* Template Info Card */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
            <h4 className="font-bold text-slate-900 flex items-center justify-between">
              <span>{currentDef.title}</span>
              {currentDef.thresholdHighJpy > 0 && (
                <span className="text-[10px] text-amber-800 font-mono">
                  高額承認基準: ¥{currentDef.thresholdHighJpy.toLocaleString()}以上で管理者承認
                </span>
              )}
            </h4>
            <p className="text-[11px] text-slate-600 leading-relaxed">{currentDef.description}</p>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">
              件名・申請タイトル <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`例: ${currentDef.title} (${new Date().toLocaleDateString('ja-JP')}分)`}
              required
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                申請金額（税込・円）
              </label>
              <input
                type="number"
                value={amountJpy || ''}
                onChange={(e) => setAmountJpy(parseInt(e.target.value, 10) || 0)}
                placeholder="0"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">相手先・支払先</label>
              <input
                type="text"
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
                placeholder="店名・交通機関・取引先名"
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          </div>

          {/* Transportation Trip Details (If Transportation) */}
          {selectedTemplate === 'transportation' && (
            <div className="p-3 bg-sky-50/70 border border-sky-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sky-950 flex items-center gap-1">
                  <Train className="w-3.5 h-3.5 text-sky-700" />
                  交通費明細入力 & 定期区間控除
                </span>
                <label className="text-[10px] text-sky-900 font-bold bg-white border border-sky-300 px-2 py-0.5 rounded cursor-pointer flex items-center gap-1 hover:bg-sky-50">
                  <Upload className="w-3 h-3 text-sky-700" />
                  <span>ICカードCSV取込</span>
                  <input type="file" accept=".csv" onChange={handleIcCardCsvUpload} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="乗車駅 (例: 博多)"
                  value={routeFrom}
                  onChange={(e) => setRouteFrom(e.target.value)}
                  className="min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  placeholder="降車駅 (例: 天神)"
                  value={routeTo}
                  onChange={(e) => setRouteTo(e.target.value)}
                  className="min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  type="number"
                  placeholder="運賃 (片道)"
                  value={fare || ''}
                  onChange={(e) => setFare(parseInt(e.target.value, 10) || 0)}
                  className="min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="定期控除額"
                  value={commuterDeduction || ''}
                  onChange={(e) => setCommuterDeduction(parseInt(e.target.value, 10) || 0)}
                  className="min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRoundTrip}
                    onChange={(e) => setIsRoundTrip(e.target.checked)}
                    className="w-4 h-4 rounded text-sky-600"
                  />
                  <span>往復 (×2)</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddTripItem}
                  className="min-h-[32px] px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-bold cursor-pointer"
                >
                  明細に追加
                </button>
              </div>

              {tripItems.length > 0 && (
                <div className="divide-y divide-sky-100 border-t border-sky-200 pt-1 text-[11px]">
                  {tripItems.map((item, idx) => (
                    <div key={item.id} className="py-1 flex items-center justify-between">
                      <span>
                        {idx + 1}. {item.routeFrom} ⇄ {item.routeTo} ({item.isRoundTrip ? '往復' : '片道'})
                      </span>
                      <span className="font-mono font-bold text-sky-900">¥{item.netAmountJpy.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">摘要・申請理由</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="用途、参加者、出張先、購入目的などを具体的に入力してください"
              rows={3}
              className="w-full p-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          {/* Multi-step Approval Route Live Preview */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[11px] font-bold text-slate-700 block">承認ルート確認:</span>
            <div className="flex items-center gap-2 text-slate-700 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">① 申請者: {actorName}</span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">② 部門管理者</span>
              {routeCheck.needsTopAdmin && (
                <>
                  <span>→</span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-bold">
                    ③ 統括管理者（高額承認）
                  </span>
                </>
              )}
            </div>
            <p className="text-[10px] text-slate-500 pt-0.5">※ 自己承認は禁止されています。</p>
          </div>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 -mx-4 -mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={handleExportZenginSample}
              className="text-[11px] text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>全銀フォーマットCSVプレビュー</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-slate-700 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800 cursor-pointer"
              >
                申請を送信
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
