import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  FileBarChart2,
  FilePlus2,
  Loader2,
  Printer,
  ReceiptJapaneseYen,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import type { ExpenseRecord, ExpenseReport, ExpenseStatus, WorkspaceRole } from '../types/cloud';
import {
  EXPENSE_ACCOUNT_CATEGORIES,
  EXPENSE_DEPARTMENTS,
  EXPENSE_DOC_TYPE_LABELS,
  EXPENSE_PAYMENT_STATUS_LABELS,
  EXPENSE_STATUS_LABELS,
  buildExpensesCsv,
  computeExpenseTotals,
  filterExpenses,
  formatExpenseReceiptNumber,
  getExpensePermissions,
  normalizeExtractedExpense,
} from '../utils/expense';
import {
  cacheLocalThumbnail,
  createSyntheticDemoReceiptFile,
  getLocalThumbnail,
  prepareReceiptImage,
} from '../utils/receiptImage';
import { runLocalBrowserOcr } from '../utils/localOcr';
import { parseExpenseFromOcrText } from '../utils/ocrTextParser';
import { ExpenseReviewModal } from './ExpenseReviewModal';
import { ExpenseReportPanel } from './ExpenseReportPanel';
import { CameraCaptureModal } from './CameraCaptureModal';

interface ExpenseSettlementPanelProps {
  expenses: ExpenseRecord[];
  savedReports: ExpenseReport[];
  workspaceId: string;
  actorUid: string;
  actorName: string;
  globalRole?: WorkspaceRole;
  workspaceRole?: WorkspaceRole;
  isLocalPreview: boolean;
  prefillExpenseDraft?: { docId: string; draft: Partial<ExpenseRecord> } | null;
  onConsumePrefill?: () => void;
  onExpenseCreatedFromDoc?: (sourceDocId: string, expenseId: string) => Promise<void> | void;
  onCreateExpense: (expense: ExpenseRecord, initialStatus: 'draft' | 'submitted') => Promise<void> | void;
  onUpdateExpense: (
    expense: ExpenseRecord,
    nextStatus: 'draft' | 'submitted' | 'cancelled'
  ) => Promise<void> | void;
  onCancelSubmitted: (expenseId: string, vendorName: string) => Promise<void> | void;
  onReviewExpense: (
    expenseId: string,
    vendorName: string,
    totalInclTax: number,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ) => Promise<void> | void;
  onMarkPaid: (expenseId: string, vendorName: string, totalInclTax: number) => Promise<void> | void;
  onSaveReport: (report: ExpenseReport) => Promise<void> | void;
  onUpdateReportNotes: (
    reportId: string,
    title: string,
    autoSummary: string,
    manualNotes: string
  ) => Promise<void> | void;
  onDeleteReport: (reportId: string, title: string) => Promise<void> | void;
}

type SubTab = 'capture' | 'list' | 'reports';

const STATUS_BADGE_CLASSES: Record<ExpenseStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
};

function downloadCsv(fileName: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export const ExpenseSettlementPanel: React.FC<ExpenseSettlementPanelProps> = ({
  expenses,
  savedReports,
  workspaceId,
  actorUid,
  actorName,
  globalRole,
  workspaceRole,
  isLocalPreview,
  prefillExpenseDraft,
  onConsumePrefill,
  onExpenseCreatedFromDoc,
  onCreateExpense,
  onUpdateExpense,
  onCancelSubmitted,
  onReviewExpense,
  onMarkPaid,
  onSaveReport,
  onUpdateReportNotes,
  onDeleteReport,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('capture');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [processingPct, setProcessingPct] = useState<number | null>(null);
  const [globalNotice, setGlobalNotice] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [pendingSourceDocId, setPendingSourceDocId] = useState<string | null>(null);

  // Review modal state
  const [reviewDraft, setReviewDraft] = useState<ExpenseRecord | null>(null);
  const [reviewIsEditingExisting, setReviewIsEditingExisting] = useState(false);
  const [reviewOcrNotice, setReviewOcrNotice] = useState<string | null>(null);
  const [reviewOcrEngineLabel, setReviewOcrEngineLabel] = useState<string | null>(null);
  const [reviewPreviewUrl, setReviewPreviewUrl] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | ExpenseStatus>('all');

  // Inline rejection dialog
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!prefillExpenseDraft) return;
    const normalized = normalizeExtractedExpense(
      {
        ...prefillExpenseDraft.draft,
        extractionSource: 'manual',
        confidenceFlags: {},
      },
      actorUid,
      actorName,
      workspaceId
    );
    setPendingSourceDocId(prefillExpenseDraft.docId);
    setReviewDraft(normalized);
    setReviewIsEditingExisting(false);
    setReviewOcrNotice('承認済み書類から内容を引き継ぎました。勘定科目・支払状況をご確認のうえ保存してください。');
    setReviewOcrEngineLabel('書類承認からの引継');
    setReviewPreviewUrl(getLocalThumbnail(normalized.imageHash));
    onConsumePrefill?.();
  }, [prefillExpenseDraft, actorUid, actorName, workspaceId, onConsumePrefill]);

  const canEditReports =
    isLocalPreview ||
    globalRole === 'admin' ||
    workspaceRole === 'admin' ||
    workspaceRole === 'editor';
  const canDeleteReports =
    isLocalPreview || globalRole === 'admin' || workspaceRole === 'admin';

  const filteredExpenses = useMemo(
    () =>
      filterExpenses(expenses, {
        searchQuery,
        dateFrom,
        dateTo,
        department: filterDept,
        accountCategory: filterCat,
        status: filterStatus,
      }),
    [expenses, searchQuery, dateFrom, dateTo, filterDept, filterCat, filterStatus]
  );

  const totals = useMemo(() => computeExpenseTotals(filteredExpenses), [filteredExpenses]);

  const handleImageFile = async (file: File) => {
    setGlobalNotice(null);
    setReviewOcrNotice(null);
    setReviewOcrEngineLabel(null);
    setIsProcessing(true);
    setProcessingPct(10);
    setProcessingLabel('端末側で画像を圧縮し SHA-256 ハッシュを計算中...');
    try {
      const prepared = await prepareReceiptImage(file);
      cacheLocalThumbnail(prepared.sha256Hash, prepared.thumbnailDataUrl);
      setReviewPreviewUrl(prepared.thumbnailDataUrl);

      setProcessingPct(30);
      setProcessingLabel('無料枠AI（gemini-4-hydrogen）で項目を抽出中...');
      let ocrNotice: string | null = null;
      let ocrEngineLabel: string | null = null;
      let extracted: Record<string, unknown> | null = null;
      let extractionSource: 'gemini' | 'fallback_manual' = 'fallback_manual';
      let serverFallbackReason = '';

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 16_000);
        const res = await fetch('/api/expense-ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: prepared.ocrBase64,
            mimeType: prepared.mimeType,
            fileName: prepared.fileName,
          }),
        });
        clearTimeout(timer);
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.extracted && typeof data.extracted === 'object') {
          extracted = data.extracted as Record<string, unknown>;
          extractionSource = 'gemini';
          ocrEngineLabel = 'Gemini無料枠（gemini-4-hydrogen）読取';
          setProcessingPct(100);
        } else {
          serverFallbackReason =
            data?.error || '無料枠AIの応答が取得できなかったため、端末内無料OCRへ切り替えます。';
        }
      } catch {
        serverFallbackReason =
          '無料枠AIへの通信がタイムアウトまたは中断したため、端末内無料OCRへ切り替えます。';
      }

      // Automatic zero-cost in-browser OCR fallback (Tesseract.js jpn+eng)
      if (!extracted) {
        setProcessingPct(40);
        setProcessingLabel('端末内無料OCR（Tesseract.js 日本語＋英語）で自動読取中...');
        try {
          const ocrText = await runLocalBrowserOcr(prepared.ocrDataUrl, (p) => {
            setProcessingLabel(p.statusText);
            setProcessingPct(p.progressPct);
          });
          if (ocrText.trim().length >= 5) {
            const parsed = parseExpenseFromOcrText(ocrText);
            extracted = parsed as unknown as Record<string, unknown>;
            extractionSource = 'fallback_manual';
            ocrEngineLabel = '端末内無料OCR（Tesseract.js・jpn+eng）自動抽出';
            ocrNotice = `${serverFallbackReason} → 端末内無料OCRで自動抽出しました。黄色表示の「要確認」項目を中心に内容をご確認ください（追加課金ゼロ）。`;
          } else {
            ocrNotice = `${serverFallbackReason} 端末内OCRでも十分な文字が検出できなかったため、手入力フォームへ切り替えました。`;
          }
        } catch {
          ocrNotice = `${serverFallbackReason} 端末内OCRの初期化にも失敗したため、手入力フォームへ切り替えました。`;
        }
      }

      const normalized = normalizeExtractedExpense(
        {
          ...(extracted || {}),
          extractionSource,
          confidenceFlags:
            !extracted
              ? {
                  issueDate: 'low',
                  vendorName: 'low',
                  totalInclTax: 'low',
                  taxRateType: 'low',
                }
              : extracted.confidenceFlags,
        },
        actorUid,
        actorName,
        workspaceId,
        {
          imageHash: prepared.sha256Hash,
          imageFileName: prepared.fileName,
          imageSizeBytes: prepared.originalSizeBytes,
        }
      );

      setReviewDraft(normalized);
      setReviewIsEditingExisting(false);
      setReviewOcrNotice(ocrNotice);
      setReviewOcrEngineLabel(ocrEngineLabel);
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '画像の処理に失敗しました。',
      });
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
      setProcessingPct(null);
    }
  };

  const handleOpenManualNew = () => {
    setGlobalNotice(null);
    setReviewOcrNotice(null);
    setReviewOcrEngineLabel(null);
    setReviewPreviewUrl(null);
    const empty = normalizeExtractedExpense(
      {
        docType: 'receipt',
        issueDate: new Date().toISOString().slice(0, 10),
        taxRateType: '10',
        extractionSource: 'manual',
        confidenceFlags: {},
      },
      actorUid,
      actorName,
      workspaceId
    );
    setReviewDraft(empty);
    setReviewIsEditingExisting(false);
  };

  const handleDemoSample = async (kind: 'receipt' | 'invoice') => {
    try {
      const demoFile = await createSyntheticDemoReceiptFile(kind);
      await handleImageFile(demoFile);
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'デモ見本画像の生成に失敗しました。',
      });
    }
  };

  const handleSaveFromModal = async (
    record: ExpenseRecord,
    targetStatus: 'draft' | 'submitted'
  ) => {
    setIsSavingDraft(true);
    try {
      if (reviewIsEditingExisting) {
        await onUpdateExpense(record, targetStatus);
        setGlobalNotice({
          type: 'ok',
          text:
            targetStatus === 'submitted'
              ? `精算申請（${formatExpenseReceiptNumber(record.id)}）を提出しました。`
              : `下書き（${formatExpenseReceiptNumber(record.id)}）を更新しました。`,
        });
      } else {
        await onCreateExpense(record, targetStatus);
        if (pendingSourceDocId && onExpenseCreatedFromDoc) {
          await onExpenseCreatedFromDoc(pendingSourceDocId, record.id);
          setPendingSourceDocId(null);
        }
        setGlobalNotice({
          type: 'ok',
          text:
            targetStatus === 'submitted'
              ? `精算申請（${formatExpenseReceiptNumber(record.id)}）を作成・提出しました。`
              : `精算の下書き（${formatExpenseReceiptNumber(record.id)}）を保存しました。`,
        });
      }
      setReviewDraft(null);
      setReviewPreviewUrl(null);
      setReviewOcrNotice(null);
      setSubTab('list');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleEditExisting = (item: ExpenseRecord) => {
    setReviewDraft(item);
    setReviewIsEditingExisting(true);
    setReviewOcrNotice(null);
    setReviewPreviewUrl(getLocalThumbnail(item.imageHash));
  };

  const handleApprove = async (item: ExpenseRecord) => {
    setActionBusyId(item.id);
    setGlobalNotice(null);
    try {
      await onReviewExpense(item.id, item.vendorName, item.totalInclTax, 'approved');
      setGlobalNotice({
        type: 'ok',
        text: `「${formatExpenseReceiptNumber(item.id)}」を承認しました。`,
      });
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '承認処理に失敗しました。',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (item: ExpenseRecord) => {
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setGlobalNotice({ type: 'warn', text: '差戻し理由を入力してください。' });
      return;
    }
    setActionBusyId(item.id);
    setGlobalNotice(null);
    try {
      await onReviewExpense(item.id, item.vendorName, item.totalInclTax, 'rejected', trimmed);
      setRejectingId(null);
      setRejectionReason('');
      setGlobalNotice({
        type: 'ok',
        text: `「${formatExpenseReceiptNumber(item.id)}」を差し戻しました。`,
      });
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '差戻し処理に失敗しました。',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleMarkPaid = async (item: ExpenseRecord) => {
    setActionBusyId(item.id);
    setGlobalNotice(null);
    try {
      await onMarkPaid(item.id, item.vendorName, item.totalInclTax);
      setGlobalNotice({
        type: 'ok',
        text: `「${formatExpenseReceiptNumber(item.id)}」を支払済に更新しました。`,
      });
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '支払済の更新に失敗しました。',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancel = async (item: ExpenseRecord) => {
    setActionBusyId(item.id);
    setGlobalNotice(null);
    try {
      if (item.status === 'submitted') {
        await onCancelSubmitted(item.id, item.vendorName);
      } else {
        await onUpdateExpense(item, 'cancelled');
      }
      setGlobalNotice({
        type: 'ok',
        text: `「${formatExpenseReceiptNumber(item.id)}」を取り消しました。`,
      });
    } catch (err) {
      setGlobalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '取消処理に失敗しました。',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleExportListCsv = () => {
    const csv = buildExpensesCsv(filteredExpenses);
    downloadCsv(`expenses_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="space-y-5">
      {/* Free-tier constraint banner */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                <Sparkles className="h-3 w-3" />
                Spark無料枠のみ・追加課金ゼロ
              </span>
              {isLocalPreview && (
                <span className="inline-flex items-center rounded bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                  未ログイン：ローカル確認保存中
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              既存の無料枠モデル（<span className="font-mono-tabular font-semibold">gemini-4-hydrogen</span>）で証憑画像を読み取ります。上限到達・高負荷時は課金誘導せず、<strong>ブラウザ内無料OCR（Tesseract.js 日本語＋英語）→手入力</strong>の順で自動フォールバックします。
              <strong>画像原本はクラウド（Firestore / Storage）に保存せず</strong>、SHA-256ハッシュと抽出データのみ保存します（縮小サムネイルは端末内メモリ/ブラウザ保存のみ）。
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium">
              全体ロール: <strong className="text-slate-800">{globalRole || 'guest'}</strong> / WSロール:{' '}
              <strong className="text-slate-800">{workspaceRole || (isLocalPreview ? 'local' : 'viewer')}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('capture')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            subTab === 'capture'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          撮影・自動精算
        </button>
        <button
          type="button"
          onClick={() => setSubTab('list')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            subTab === 'list'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ReceiptJapaneseYen className="h-3.5 w-3.5" />
          申請一覧・承認 ({expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reports')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            subTab === 'reports'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileBarChart2 className="h-3.5 w-3.5" />
          実績報告書 ({savedReports.length})
        </button>
      </div>

      {globalNotice && (
        <div
          className={`no-print flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            globalNotice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : globalNotice.type === 'warn'
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {globalNotice.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{globalNotice.text}</span>
        </div>
      )}

      {/* TAB 1: Capture & Auto-Settle */}
      {subTab === 'capture' && (
        <div className="space-y-4">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageFile(file);
              e.target.value = '';
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageFile(file);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleImageFile(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-10 ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-slate-300 bg-white'
            }`}
          >
            {isProcessing ? (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center py-6 space-y-3">
                <Loader2 className="h-9 w-9 animate-spin text-slate-800" />
                <p className="text-sm font-bold text-slate-900">{processingLabel}</p>
                {processingPct !== null && (
                  <div className="w-full space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-2 rounded-full bg-slate-900 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(5, processingPct))}%` }}
                      />
                    </div>
                    <p className="font-mono-tabular text-[11px] font-semibold text-slate-600">
                      進捗: {processingPct}%
                    </p>
                  </div>
                )}
                <p className="text-xs text-slate-500">
                  書類種別・発行日・支払先・金額・税率（8%/10%混在）・インボイス登録番号を自動抽出しています。
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-xl space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
                  <Camera className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    請求書・領収書・レシートを撮影して自動精算
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    スマホのカメラ撮影または画像ドロップだけで、金額・税率・発行者・インボイス番号・勘定科目を自動抽出。
                    信頼度が低い項目だけを強調表示し、確認後ワンタップで申請できます。
                  </p>
                </div>

                <div className="flex flex-col justify-center gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setIsCameraModalOpen(true)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    カメラで撮影する
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
                  >
                    <Upload className="h-4 w-4" />
                    画像ファイルを選択
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleOpenManualNew}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    手入力で新規作成
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoSample('receipt')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    デモ見本レシートで試す（合成画像）
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoSample('invoice')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    デモ見本請求書で試す（合成画像）
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Workflow Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                step: '1',
                title: '撮影・端末側圧縮',
                desc: '画像をブラウザ内で縮小（最大1280px）し、重複検知用SHA-256ハッシュを計算します。原本はクラウド保存しません。',
              },
              {
                step: '2',
                title: '自動抽出・検証',
                desc: '書類種別（請求書＝未払／領収書＝支払済）、税率8%/10%混在、インボイス番号、金額整合性・重複を自動検証します。',
              },
              {
                step: '3',
                title: '承認・実績報告書化',
                desc: 'WS管理者の自己承認を禁止した権限分離フローで承認・支払管理し、期間指定で実績報告書を自動生成・印刷/CSV出力します。',
              },
            ].map((c) => (
              <div key={c.step} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {c.step}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">{c.title}</h4>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Expense List & Approval */}
      {subTab === 'list' && (
        <div className="space-y-4">
          {/* Totals KPI bar */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 print-break-inside-avoid">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-500">有効件数</p>
              <p className="font-mono-tabular text-xl font-bold text-slate-900">{totals.count}件</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-500">税込合計</p>
              <p className="font-mono-tabular text-xl font-bold text-slate-900">
                ¥{totals.totalInclTax.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-500">税抜 / 税額</p>
              <p className="font-mono-tabular text-xs font-bold text-slate-900">
                ¥{totals.subtotalExclTax.toLocaleString()}
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500">
                税 ¥{totals.taxAmount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <p className="text-[11px] font-semibold text-amber-800">未払・精算予定</p>
              <p className="font-mono-tabular text-lg font-bold text-amber-900">
                ¥{totals.unpaidTotal.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-[11px] font-semibold text-emerald-800">支払済</p>
              <p className="font-mono-tabular text-lg font-bold text-emerald-900">
                ¥{totals.paidTotal.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="支払先・受付番号・摘要・登録番号..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="開始日"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="終了日"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              />
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="all">全部門</option>
                {EXPENSE_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'all' | ExpenseStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="all">全ステータス</option>
                {(Object.keys(EXPENSE_STATUS_LABELS) as ExpenseStatus[]).map((s) => (
                  <option key={s} value={s}>{EXPENSE_STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="all">全勘定科目</option>
                  {EXPENSE_ACCOUNT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleOpenManualNew}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  新規追加
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  印刷用表示
                </button>
                <button
                  type="button"
                  onClick={handleExportListCsv}
                  disabled={filteredExpenses.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV出力
                </button>
              </div>
            </div>
          </div>

          {/* List Items */}
          <div className="print-sheet space-y-3">
            <div className="print-only mb-3 border-b border-slate-300 pb-2">
              <h3 className="text-base font-bold text-slate-900">Office Org Chart 経費精算一覧</h3>
              <p className="text-xs text-slate-600">
                出力件数: {filteredExpenses.length}件 / 税込合計: ¥{totals.totalInclTax.toLocaleString()}
              </p>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                該当する精算申請はありません。「撮影・自動精算」タブからレシート・請求書を登録してください。
              </div>
            ) : (
              filteredExpenses.map((item) => {
                const perms = getExpensePermissions(item, actorUid, globalRole, workspaceRole);
                const thumb = getLocalThumbnail(item.imageHash);
                const isBusy = actionBusyId === item.id;
                const showRejectForm = rejectingId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-break-inside-avoid"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 gap-3">
                        {thumb && (
                          <img
                            src={thumb}
                            alt="サムネイル"
                            className="no-print h-16 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-tabular text-[11px] font-bold text-slate-500">
                              {formatExpenseReceiptNumber(item.id)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE_CLASSES[item.status]}`}
                            >
                              {EXPENSE_STATUS_LABELS[item.status]}
                            </span>
                            <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {EXPENSE_DOC_TYPE_LABELS[item.docType]}
                            </span>
                            <span className="inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {EXPENSE_PAYMENT_STATUS_LABELS[item.paymentStatus]}
                            </span>
                            {item.duplicateOfId && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                重複疑い
                              </span>
                            )}
                          </div>

                          <h4 className="truncate text-sm font-bold text-slate-900">
                            {item.vendorName}
                          </h4>

                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600">
                            <span className="font-mono-tabular">発行日: {item.issueDate}</span>
                            {item.dueDate && (
                              <span className="font-mono-tabular text-amber-700">
                                期限: {item.dueDate}
                              </span>
                            )}
                            <span>{item.accountCategory}</span>
                            <span>{item.department}</span>
                            <span>{item.project}</span>
                            <span>申請者: {item.applicantName}</span>
                          </div>

                          {item.summary && (
                            <p className="text-xs text-slate-500">{item.summary}</p>
                          )}

                          {item.rejectionReason && (
                            <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                              <strong>差戻し理由:</strong> {item.rejectionReason}
                            </p>
                          )}

                          {Boolean(item.approvedAt) && item.approvedByName && (
                            <p className="text-[11px] text-slate-500">
                              確認者: {item.approvedByName}
                            </p>
                          )}
                          {Boolean(item.paidAt) && (
                            <p className="text-[11px] text-emerald-700 font-medium">
                              支払完了記録済
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-row items-center justify-between gap-2 border-t border-slate-100 pt-2 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <div className="text-left sm:text-right">
                          <p className="font-mono-tabular text-lg font-bold text-slate-900">
                            ¥{item.totalInclTax.toLocaleString()}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500">
                            税抜 ¥{item.subtotalExclTax.toLocaleString()} / 税 ¥{item.taxAmount.toLocaleString()}
                          </p>
                        </div>

                        <div className="no-print flex flex-wrap justify-end gap-1.5">
                          {perms.canEditContent && (
                            <button
                              type="button"
                              onClick={() => handleEditExisting(item)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3 w-3" />
                              編集・再提出
                            </button>
                          )}
                          {perms.canCancel && (
                            <button
                              type="button"
                              onClick={() => handleCancel(item)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              <XCircle className="h-3 w-3" />
                              取消
                            </button>
                          )}
                          {perms.canApproveOrReject && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(item)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                承認
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(showRejectForm ? null : item.id);
                                  setRejectionReason('');
                                }}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                差戻し
                              </button>
                            </>
                          )}
                          {perms.canMarkPaid && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(item)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              支払済にする
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {perms.selfApprovalBlockedReason && (
                      <div className="no-print mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>{perms.selfApprovalBlockedReason}</span>
                      </div>
                    )}

                    {showRejectForm && (
                      <div className="no-print mt-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3 space-y-2">
                        <label className="block text-xs font-bold text-rose-900">
                          差戻し理由（必須）
                        </label>
                        <input
                          type="text"
                          maxLength={300}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="例: インボイス番号が確認できないため鮮明な再撮影をお願いします"
                          className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectionReason('');
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                          >
                            キャンセル
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmReject(item)}
                            disabled={isBusy || !rejectionReason.trim()}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            差戻しを実行
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Achievement Reports */}
      {subTab === 'reports' && (
        <ExpenseReportPanel
          expenses={expenses}
          savedReports={savedReports}
          workspaceId={workspaceId}
          actorUid={actorUid}
          actorName={actorName}
          canEdit={canEditReports}
          canDelete={canDeleteReports}
          isLocalPreview={isLocalPreview}
          onSaveReport={onSaveReport}
          onUpdateReportNotes={onUpdateReportNotes}
          onDeleteReport={onDeleteReport}
        />
      )}

      {/* Review Modal */}
      {reviewDraft && (
        <ExpenseReviewModal
          draft={reviewDraft}
          existingExpenses={expenses}
          ocrNotice={reviewOcrNotice}
          ocrEngineLabel={reviewOcrEngineLabel}
          previewDataUrl={reviewPreviewUrl}
          isSubmitting={isSavingDraft}
          isLocalPreview={isLocalPreview}
          onSave={handleSaveFromModal}
          onClose={() => {
            setReviewDraft(null);
            setReviewOcrNotice(null);
            setReviewOcrEngineLabel(null);
            setReviewPreviewUrl(null);
            setPendingSourceDocId(null);
          }}
        />
      )}

      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(file) => {
          void handleImageFile(file);
        }}
        title="請求書・領収書・レシートのカメラ撮影"
      />
    </div>
  );
};
