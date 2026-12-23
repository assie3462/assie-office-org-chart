import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTx } from '../i18n';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Edit3,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  Loader2,
  ReceiptJapaneseYen,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CameraCaptureModal } from './CameraCaptureModal';

import type {
  ApprovalDocPriority,
  ApprovalDocStatus,
  ApprovalDocType,
  ApprovalDocument,
  DocumentAttachmentMeta,
  DocumentHistoryEntry,
  DocumentImageChunk,
  ExpenseConfidenceLevel,
  ExpenseRecord,
  WorkspaceAccess,
  WorkspaceRole,
} from '../types/cloud';
import {
  APPROVAL_DOC_HISTORY_LABELS,
  APPROVAL_DOC_PRIORITY_LABELS,
  APPROVAL_DOC_STATUS_LABELS,
  APPROVAL_DOC_TYPE_LABELS,
  DOC_ATTACHMENT_LIMITS,
  countInboxPending,
  filterAndSortApprovalDocuments,
  findDuplicateDocumentHash,
  findDuplicateExpenseForDocument,
  formatBytes,
  formatDocumentReceiptNumber,
  getDocumentPermissions,
  isDocumentOverdue,
  makeDocumentId,
  parseDocumentTypeFromOcrText,
  reassembleDataUrlFromChunks,
  splitDataUrlIntoChunks,
  validateAttachmentBatch,
  type DocumentListView,
} from '../utils/documentApproval';
import { EventLogDetailModal } from './EventLogDetailModal';
import {
  compressDocumentImageFile,
  createSyntheticDemoDocumentFile,
  verifyDataUrlHash,
  type CompressedDocumentAttachment,
} from '../utils/documentImage';
import { runLocalBrowserOcr } from '../utils/localOcr';
import { parseExpenseFromOcrText } from '../utils/ocrTextParser';
import { EXPENSE_DEPARTMENTS } from '../utils/expense';
import { cacheLocalThumbnail, getLocalThumbnail } from '../utils/receiptImage';
import {
  EmptyState,
  NoticeBanner,
  PageHeader,
  StatusBadge,
  StepStrip,
  type SemanticTone,
} from './ui/AppPrimitives';

export interface DocumentApprovalPanelProps {
  documents: ApprovalDocument[];
  expenses: ExpenseRecord[];
  accessList: WorkspaceAccess[];
  workspaceId: string;
  actorUid: string;
  actorName: string;
  globalRole?: WorkspaceRole;
  workspaceRole?: WorkspaceRole;
  isLocalPreview: boolean;
  onSaveDocument: (params: {
    doc: ApprovalDocument;
    isNew: boolean;
    targetStatus: 'draft' | 'submitted';
    chunksToWrite: DocumentImageChunk[];
    removedAttachmentIds: string[];
    existingHistory?: ApprovalDocument['history'];
  }) => Promise<void>;
  onCancelDocument: (doc: ApprovalDocument) => Promise<void>;
  onDecideDocument: (
    doc: ApprovalDocument,
    decision: 'approved' | 'returned' | 'rejected',
    reason: string
  ) => Promise<void>;
  onFetchChunks: (docId: string) => Promise<DocumentImageChunk[]>;
  onHandOffToExpense: (doc: ApprovalDocument) => void;
  /** Optional local-only preview actor switcher (never rendered in cloud mode) */
  localPreviewActor?: 'applicant' | 'approver';
  onSwitchLocalPreviewActor?: (actor: 'applicant' | 'approver') => void;
}

const DOC_STATUS_TONE: Record<ApprovalDocStatus, SemanticTone> = {
  draft: 'slate',
  submitted: 'blue',
  approved: 'green',
  returned: 'red',
  rejected: 'red',
  cancelled: 'slate',
};

const DOC_PRIORITY_TONE: Record<ApprovalDocPriority, SemanticTone> = {
  low: 'slate',
  normal: 'slate',
  high: 'amber',
  urgent: 'red',
};

const DOC_TYPES: ApprovalDocType[] = [
  'invoice',
  'application',
  'receipt',
  'estimate',
  'contract',
  'withholding',
  'resume',
  'career',
  'license',
  'other',
];

const DOC_STATUSES: ApprovalDocStatus[] = [
  'draft',
  'submitted',
  'approved',
  'returned',
  'rejected',
  'cancelled',
];

interface DraftFormState {
  id: string;
  isNew: boolean;
  originalStatus: ApprovalDocStatus;
  originalHistory: ApprovalDocument['history'];
  docType: ApprovalDocType;
  title: string;
  issuerOrRecipient: string;
  issueDate: string;
  dueDate: string;
  amountInclTax: string;
  taxAmount: string;
  invoiceNumber: string;
  summary: string;
  department: string;
  project: string;
  approverUid: string;
  approverName: string;
  priority: ApprovalDocPriority;
  extractionSource: 'gemini' | 'tesseract' | 'manual';
  confidenceFlags: Record<string, ExpenseConfidenceLevel>;
  existingAttachments: DocumentAttachmentMeta[];
  newAttachments: CompressedDocumentAttachment[];
  removedAttachmentIds: string[];
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatYen(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `¥${value.toLocaleString()}`;
}

function createEmptyForm(
  approverOptions: Array<{ uid: string; name: string }>,
  existing?: ApprovalDocument
): DraftFormState {
  const defaultApprover = approverOptions[0] || { uid: '', name: '' };
  if (existing) {
    return {
      id: existing.id,
      isNew: false,
      originalStatus: existing.status,
      originalHistory: existing.history || [],
      docType: existing.docType,
      title: existing.title,
      issuerOrRecipient: existing.issuerOrRecipient,
      issueDate: existing.issueDate || todayIso(),
      dueDate: existing.dueDate || '',
      amountInclTax:
        typeof existing.amountInclTax === 'number' ? String(existing.amountInclTax) : '',
      taxAmount: typeof existing.taxAmount === 'number' ? String(existing.taxAmount) : '',
      invoiceNumber: existing.invoiceNumber || '',
      summary: existing.summary || '',
      department: existing.department || EXPENSE_DEPARTMENTS[0],
      project: existing.project || '',
      approverUid: existing.approverUid || defaultApprover.uid,
      approverName: existing.approverName || defaultApprover.name,
      priority: existing.priority || 'normal',
      extractionSource: existing.extractionSource || 'manual',
      confidenceFlags: existing.confidenceFlags || {},
      existingAttachments: existing.attachments || [],
      newAttachments: [],
      removedAttachmentIds: [],
    };
  }
  return {
    id: makeDocumentId('doc'),
    isNew: true,
    originalStatus: 'draft',
    originalHistory: [],
    docType: 'application',
    title: '',
    issuerOrRecipient: '',
    issueDate: todayIso(),
    dueDate: '',
    amountInclTax: '',
    taxAmount: '',
    invoiceNumber: '',
    summary: '',
    department: EXPENSE_DEPARTMENTS[0],
    project: '',
    approverUid: defaultApprover.uid,
    approverName: defaultApprover.name,
    priority: 'normal',
    extractionSource: 'manual',
    confidenceFlags: {},
    existingAttachments: [],
    newAttachments: [],
    removedAttachmentIds: [],
  };
}

export const DocumentApprovalPanel: React.FC<DocumentApprovalPanelProps> = ({
  documents,
  expenses,
  accessList,
  workspaceId,
  actorUid,
  actorName,
  globalRole,
  workspaceRole,
  isLocalPreview,
  onSaveDocument,
  onCancelDocument,
  onDecideDocument,
  onFetchChunks,
  onHandOffToExpense,
  localPreviewActor,
  onSwitchLocalPreviewActor,
}) => {
  const tx = useTx();
  const isManager =
    isLocalPreview || globalRole === 'admin' || workspaceRole === 'admin';

  const approverOptions = useMemo(() => {
    if (isLocalPreview) {
      return [
        { uid: 'local_reviewer', name: '山田 太郎（承認者・プレビュー）' },
        { uid: 'local_admin_2', name: '佐藤 花子（経理・プレビュー）' },
      ];
    }
    const others = accessList
      .filter((m) => m.uid && m.uid !== actorUid)
      .sort((a, b) => {
        const rank = (r: WorkspaceRole) => (r === 'admin' ? 0 : r === 'editor' ? 1 : 2);
        return rank(a.role) - rank(b.role);
      })
      .map((m) => ({
        uid: m.uid,
        name: `${m.displayName}（${m.role === 'admin' ? '管理者' : m.role === 'editor' ? '編集者' : '閲覧者'}）`,
      }));
    return others;
  }, [accessList, actorUid, isLocalPreview]);

  const [listView, setListView] = useState<DocumentListView>('inbox');
  const [selectedHistoryEntry, setSelectedHistoryEntry] = useState<{
    entry: DocumentHistoryEntry;
    index: number;
    doc: ApprovalDocument;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDocType, setFilterDocType] = useState<'all' | ApprovalDocType>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | ApprovalDocStatus>('all');
  const [filterDept, setFilterDept] = useState('all');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);

  const [notice, setNotice] = useState<{ type: 'ok' | 'info' | 'warn' | 'err'; text: string } | null>(null);

  // Form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<DraftFormState | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrLabel, setOcrLabel] = useState('');
  const [ocrPct, setOcrPct] = useState<number | null>(null);
  const [ocrHint, setOcrHint] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showLimitHelp, setShowLimitHelp] = useState(false);

  // Detail modal state
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [detailLoadingChunks, setDetailLoadingChunks] = useState(false);
  const [detailImages, setDetailImages] = useState<
    Array<{ meta: DocumentAttachmentMeta; dataUrl: string; hashOk: boolean | null; error?: string }>
  >([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomLevel, setZoomLevel] = useState<1 | 1.5 | 2>(1);
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);


  const pendingInboxCount = useMemo(
    () => countInboxPending(documents, actorUid, isManager),
    [documents, actorUid, isManager]
  );

  const filteredDocs = useMemo(
    () =>
      filterAndSortApprovalDocuments(documents, {
        view: listView,
        actorUid,
        isManager,
        searchQuery,
        docType: filterDocType,
        status: filterStatus,
        department: filterDept,
        dateFrom: filterDateFrom,
        dateTo: filterDateTo,
        overdueOnly,
      }),
    [
      documents,
      listView,
      actorUid,
      isManager,
      searchQuery,
      filterDocType,
      filterStatus,
      filterDept,
      filterDateFrom,
      filterDateTo,
      overdueOnly,
    ]
  );

  const activeFilterCount =
    (filterDocType !== 'all' ? 1 : 0) +
    (filterStatus !== 'all' ? 1 : 0) +
    (filterDept !== 'all' ? 1 : 0) +
    (filterDateFrom ? 1 : 0) +
    (filterDateTo ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const selectedDoc = useMemo(
    () => (selectedDocId ? documents.find((d) => d.id === selectedDocId) || null : null),
    [documents, selectedDocId]
  );

  // If viewer switches view to 'all' while non-manager, guard back to 'inbox'
  useEffect(() => {
    if (listView === 'all' && !isManager) {
      setListView('inbox');
    }
  }, [listView, isManager]);

  // On-demand chunk fetch + SHA-256 verification when opening detail modal
  useEffect(() => {
    if (!selectedDoc) {
      setDetailImages([]);
      setActiveImageIdx(0);
      setZoomLevel(1);
      setDecisionReason('');
      setDecisionError('');
      return;
    }
    let cancelled = false;
    const load = async () => {
      if (!selectedDoc.attachments || selectedDoc.attachments.length === 0) {
        setDetailImages([]);
        return;
      }
      setDetailLoadingChunks(true);
      try {
        const chunks = await onFetchChunks(selectedDoc.id);
        const results: Array<{
          meta: DocumentAttachmentMeta;
          dataUrl: string;
          hashOk: boolean | null;
          error?: string;
        }> = [];
        for (const meta of selectedDoc.attachments) {
          try {
            const dataUrl = reassembleDataUrlFromChunks(chunks, meta.id);
            if (!dataUrl) {
              results.push({ meta, dataUrl: '', hashOk: false, error: '画像チャンクが見つかりません。' });
              continue;
            }
            cacheLocalThumbnail(meta.sha256Hash, dataUrl);
            const ok = await verifyDataUrlHash(dataUrl, meta.sha256Hash);
            results.push({ meta, dataUrl, hashOk: ok });
          } catch (err) {
            results.push({
              meta,
              dataUrl: '',
              hashOk: false,
              error: err instanceof Error ? err.message : '画像の復元に失敗しました。',
            });
          }
        }
        if (!cancelled) setDetailImages(results);
      } catch (err) {
        if (!cancelled) {
          setDetailImages(
            selectedDoc.attachments.map((meta) => ({
              meta,
              dataUrl: '',
              hashOk: false,
              error: err instanceof Error ? err.message : '画像の読み込みに失敗しました。',
            }))
          );
        }
      } finally {
        if (!cancelled) setDetailLoadingChunks(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedDoc, onFetchChunks]);

  const openNewForm = (initialDocType?: ApprovalDocType, triggerCamera = false) => {
    setFormErrors({});
    setOcrHint(null);
    const next = createEmptyForm(approverOptions);
    if (initialDocType) next.docType = initialDocType;
    setForm(next);
    setFormOpen(true);
    if (triggerCamera) {
      setIsCameraModalOpen(true);
    }
  };


  const openEditForm = (docItem: ApprovalDocument) => {
    setFormErrors({});
    setOcrHint(null);
    setSelectedDocId(null);
    setForm(createEmptyForm(approverOptions, docItem));
    setFormOpen(true);
  };

  const runOcrOnAttachment = async (attachment: CompressedDocumentAttachment) => {
    setOcrBusy(true);
    setOcrPct(25);
    setOcrLabel('無料枠AI（gemini-4-hydrogen）で項目を抽出中...');
    setOcrHint(null);

    let extractedDocType: ApprovalDocType | null = null;
    let parsed: ReturnType<typeof parseExpenseFromOcrText> | null = null;
    let source: 'gemini' | 'tesseract' | 'manual' = 'manual';
    let engineMsg = '';

    // 1. Try existing free Gemini OCR route
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16_000);
      const res = await fetch('/api/expense-ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: attachment.ocrBase64 || attachment.dataUrl.split(',')[1] || '',
          mimeType: attachment.mimeType,
          fileName: attachment.fileName,
        }),
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.extracted && typeof data.extracted === 'object') {
        const ext = data.extracted as Record<string, unknown>;
        source = 'gemini';
        if (ext.docType === 'invoice' || ext.docType === 'receipt') {
          extractedDocType = ext.docType;
        }
        setForm((prev) => {
          if (!prev) return prev;
          const nextFlags: Record<string, ExpenseConfidenceLevel> = {
            ...prev.confidenceFlags,
            ...((ext.confidenceFlags as Record<string, ExpenseConfidenceLevel>) || {}),
          };
          const extAmount = typeof ext.totalInclTax === 'number' && ext.totalInclTax > 0 ? String(ext.totalInclTax) : prev.amountInclTax;
          const extTax = typeof ext.taxAmount === 'number' && ext.taxAmount >= 0 ? String(ext.taxAmount) : prev.taxAmount;
          const extVendor = typeof ext.vendorName === 'string' && ext.vendorName.trim() ? ext.vendorName.trim() : prev.issuerOrRecipient;
          const extDate = typeof ext.issueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ext.issueDate) ? ext.issueDate : prev.issueDate;
          const extDue = typeof ext.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ext.dueDate) ? ext.dueDate : prev.dueDate;
          const extInv = typeof ext.invoiceNumber === 'string' ? ext.invoiceNumber.trim() : prev.invoiceNumber;
          const extSummary = typeof ext.summary === 'string' && ext.summary.trim() ? ext.summary.trim() : prev.summary;
          return {
            ...prev,
            docType: extractedDocType || prev.docType,
            issuerOrRecipient: extVendor,
            title: prev.title || (extSummary ? extSummary.slice(0, 48) : extVendor ? `${extVendor} ${APPROVAL_DOC_TYPE_LABELS[extractedDocType || prev.docType]}` : ''),
            issueDate: extDate,
            dueDate: extDue,
            amountInclTax: extAmount,
            taxAmount: extTax,
            invoiceNumber: extInv,
            summary: extSummary,
            extractionSource: source,
            confidenceFlags: nextFlags,
          };
        });
        engineMsg = '無料枠AI（gemini-4-hydrogen）で自動抽出しました。黄色表示の項目を中心に確認してください。';
        setOcrPct(100);
      }
    } catch {
      // Fallback cleanly to in-browser Tesseract.js
    }

    // 2. Fallback to zero-cost in-browser Tesseract.js
    if (source === 'manual') {
      setOcrPct(40);
      setOcrLabel('端末内無料OCR（Tesseract.js 日本語＋英語）で自動読取中...');
      try {
        const text = await runLocalBrowserOcr(attachment.dataUrl, (p) => {
          setOcrLabel(p.statusText);
          setOcrPct(p.progressPct);
        });
        if (text.trim().length >= 5) {
          source = 'tesseract';
          extractedDocType = parseDocumentTypeFromOcrText(text);
          parsed = parseExpenseFromOcrText(text);

          // Extract subject line if present (e.g. 件名: ...)
          const subjectMatch = text.match(/件\s*名\s*[:：]?\s*([^\n\r]{2,60})/);
          const extractedSubject = subjectMatch ? subjectMatch[1].trim() : '';

          setForm((prev) => {
            if (!prev) return prev;
            const amountStr =
              extractedDocType === 'application' && (!parsed?.totalInclTax || parsed.totalInclTax <= 0)
                ? prev.amountInclTax
                : parsed?.totalInclTax && parsed.totalInclTax > 0
                  ? String(parsed.totalInclTax)
                  : prev.amountInclTax;
            const taxStr =
              parsed?.taxAmount && parsed.taxAmount > 0 ? String(parsed.taxAmount) : prev.taxAmount;
            const nextVendor = parsed?.vendorName || prev.issuerOrRecipient;
            const nextTitle =
              prev.title ||
              extractedSubject ||
              (nextVendor ? `${nextVendor} ${APPROVAL_DOC_TYPE_LABELS[extractedDocType || prev.docType]}` : '');

            return {
              ...prev,
              docType: extractedDocType || prev.docType,
              title: nextTitle.slice(0, 140),
              issuerOrRecipient: nextVendor.slice(0, 140),
              issueDate: parsed?.issueDate || prev.issueDate,
              dueDate: parsed?.dueDate || prev.dueDate,
              amountInclTax: amountStr,
              taxAmount: taxStr,
              invoiceNumber: parsed?.invoiceNumber || prev.invoiceNumber,
              summary: prev.summary || parsed?.summary || extractedSubject,
              extractionSource: 'tesseract',
              confidenceFlags: {
                issueDate: parsed?.issueDate ? 'medium' : 'low',
                issuerOrRecipient: nextVendor ? 'medium' : 'low',
                amountInclTax: amountStr ? 'medium' : 'low',
              },
            };
          });
          engineMsg =
            '端末内無料OCR（Tesseract.js）で自動抽出しました。文字認識の誤りがないか確認してください（追加課金ゼロ）。';
        } else {
          engineMsg = '文字が十分に読み取れませんでした。下のフォームへ手入力してください。';
        }
      } catch {
        engineMsg = '自動読取を利用できなかったため、下のフォームへ手入力してください。';
      }
    }

    setOcrBusy(false);
    setOcrLabel('');
    setOcrPct(null);
    setOcrHint(engineMsg);
  };

  const handleAttachFiles = async (fileList: FileList | File[], runOcrFirst = true) => {
    if (!form) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const currentMetas: DocumentAttachmentMeta[] = [
      ...form.existingAttachments,
      ...form.newAttachments.map((a) => ({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        originalSizeBytes: a.originalSizeBytes,
        compressedSizeBytes: a.compressedSizeBytes,
        sha256Hash: a.sha256Hash,
        chunkCount: Math.ceil(a.dataUrl.length / DOC_ATTACHMENT_LIMITS.CHUNK_CHAR_SIZE),
        width: a.width,
        height: a.height,
      })),
    ];

    setOcrBusy(true);
    setOcrLabel(`画像を圧縮中（${files.length}件）...`);
    setOcrPct(15);
    setFormErrors((prev) => ({ ...prev, attachments: '' }));

    const compressed: CompressedDocumentAttachment[] = [];
    try {
      for (const f of files) {
        if (!f.type.startsWith('image/')) {
          throw new Error(`「${f.name}」は画像ファイルではありません（JPEG / PNG / WebP のみ）。`);
        }
        const c = await compressDocumentImageFile(f);
        cacheLocalThumbnail(c.sha256Hash, c.dataUrl);
        compressed.push(c);
      }

      const check = validateAttachmentBatch(
        currentMetas,
        compressed.map((c) => c.compressedSizeBytes)
      );
      if (!check.allowed) {
        setFormErrors((prev) => ({ ...prev, attachments: check.reason || '添付上限を超えています。' }));
        setOcrBusy(false);
        setOcrPct(null);
        setOcrLabel('');
        return;
      }

      // Duplicate image check warning
      const dupMsg: string[] = [];
      for (const c of compressed) {
        const dup = findDuplicateDocumentHash(c.sha256Hash, documents, form.isNew ? undefined : form.id);
        if (dup) {
          dupMsg.push(`「${c.fileName}」は既存書類（${formatDocumentReceiptNumber(dup.id)}）と同一ハッシュです`);
        }
      }

      setForm((prev) =>
        prev
          ? {
              ...prev,
              newAttachments: [...prev.newAttachments, ...compressed],
            }
          : prev
      );

      if (dupMsg.length > 0) {
        setOcrHint(`重複注意: ${dupMsg.join(' / ')}`);
      }

      const isFirstEverAttachment = currentMetas.length === 0;
      if (runOcrFirst && isFirstEverAttachment && compressed[0]) {
        await runOcrOnAttachment(compressed[0]);
      } else {
        setOcrBusy(false);
        setOcrPct(null);
        setOcrLabel('');
      }
    } catch (err) {
      setFormErrors((prev) => ({
        ...prev,
        attachments: err instanceof Error ? err.message : '画像の圧縮に失敗しました。',
      }));
      setOcrBusy(false);
      setOcrPct(null);
      setOcrLabel('');
    }
  };

  const handleRunDemo = async (kind: 'application' | 'invoice') => {
    setFormErrors({});
    setOcrHint(null);
    const next = createEmptyForm(approverOptions);
    next.docType = kind;
    setForm(next);
    setFormOpen(true);

    try {
      const demoFile = await createSyntheticDemoDocumentFile(kind);
      // Compress and run OCR directly against fresh state
      setOcrBusy(true);
      setOcrLabel('デモ見本画像を圧縮・読取準備中...');
      setOcrPct(15);
      const compressed = await compressDocumentImageFile(demoFile);
      setForm((prev) =>
        prev
          ? {
              ...prev,
              newAttachments: [compressed],
            }
          : prev
      );
      await runOcrOnAttachment(compressed);
    } catch (err) {
      setOcrBusy(false);
      setOcrPct(null);
      setOcrLabel('');
      setOcrHint(err instanceof Error ? err.message : 'デモ画像の生成に失敗しました。');
    }
  };

  const handleRemoveNewAttachment = (id: string) => {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            newAttachments: prev.newAttachments.filter((a) => a.id !== id),
          }
        : prev
    );
  };

  const handleRemoveExistingAttachment = (id: string) => {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            existingAttachments: prev.existingAttachments.filter((a) => a.id !== id),
            removedAttachmentIds: [...prev.removedAttachmentIds, id],
          }
        : prev
    );
  };

  const validateForm = (targetStatus: 'draft' | 'submitted'): boolean => {
    if (!form) return false;
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = '件名を入力してください。';
    if (!form.issuerOrRecipient.trim()) errs.issuerOrRecipient = '発行者・提出先を入力してください。';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.issueDate)) errs.issueDate = '発行日を YYYY-MM-DD で指定してください。';
    if (form.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.dueDate)) {
      errs.dueDate = '期限を YYYY-MM-DD で指定してください。';
    }
    if (form.amountInclTax.trim() !== '') {
      const n = Number(form.amountInclTax);
      if (!Number.isFinite(n) || n < 0 || n > 100_000_000) {
        errs.amountInclTax = '0〜100,000,000 の数値で入力してください。';
      }
    }
    if (form.taxAmount.trim() !== '') {
      const n = Number(form.taxAmount);
      if (!Number.isFinite(n) || n < 0 || n > 100_000_000) {
        errs.taxAmount = '0〜100,000,000 の数値で入力してください。';
      }
    }
    if (targetStatus === 'submitted') {
      if (!form.approverUid) {
        errs.approverUid = '承認者を選択してください（自分自身は選択不可）。';
      } else if (form.approverUid === actorUid && !isLocalPreview) {
        errs.approverUid = '自分自身は承認者に指定できません。';
      }
      if (form.existingAttachments.length + form.newAttachments.length === 0) {
        errs.attachments = '提出時は少なくとも1枚の書類画像を添付してください。';
      }
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmitForm = async (targetStatus: 'draft' | 'submitted') => {
    if (!form || !validateForm(targetStatus)) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const chunksToWrite: DocumentImageChunk[] = [];
      const newMetas: DocumentAttachmentMeta[] = [];

      for (const att of form.newAttachments) {
        const chunks = splitDataUrlIntoChunks(form.id, att.id, att.dataUrl);
        chunksToWrite.push(...chunks);
        newMetas.push({
          id: att.id,
          fileName: att.fileName,
          mimeType: att.mimeType,
          originalSizeBytes: att.originalSizeBytes,
          compressedSizeBytes: att.compressedSizeBytes,
          sha256Hash: att.sha256Hash,
          chunkCount: chunks.length,
          width: att.width,
          height: att.height,
        });
      }

      const selectedApprover = approverOptions.find((o) => o.uid === form.approverUid);
      const docPayload: ApprovalDocument = {
        id: form.id,
        workspaceId,
        docType: form.docType,
        title: form.title.trim(),
        issuerOrRecipient: form.issuerOrRecipient.trim(),
        issueDate: form.issueDate,
        dueDate: form.dueDate || undefined,
        amountInclTax:
          form.amountInclTax.trim() !== '' ? Math.round(Number(form.amountInclTax)) : undefined,
        taxAmount:
          form.taxAmount.trim() !== '' ? Math.round(Number(form.taxAmount)) : undefined,
        invoiceNumber: form.invoiceNumber.trim() || undefined,
        summary: form.summary.trim(),
        applicantUid: actorUid,
        applicantName: actorName,
        department: form.department,
        project: form.project.trim(),
        approverUid: form.approverUid,
        approverName: selectedApprover?.name || form.approverName || '承認者',
        priority: form.priority,
        status: form.originalStatus,
        attachments: [...form.existingAttachments, ...newMetas],
        extractionSource: form.extractionSource,
        confidenceFlags: form.confidenceFlags,
        history: form.originalHistory,
      };

      await onSaveDocument({
        doc: docPayload,
        isNew: form.isNew,
        targetStatus,
        chunksToWrite,
        removedAttachmentIds: form.removedAttachmentIds,
        existingHistory: form.originalHistory,
      });

      setFormOpen(false);
      setForm(null);
      setListView('mine');
      setNotice({
        type: 'ok',
        text:
          targetStatus === 'submitted'
            ? `「${docPayload.title}」を申請しました（受付番号: ${formatDocumentReceiptNumber(docPayload.id)}）。`
            : `「${docPayload.title}」を下書き保存しました。`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '書類の保存に失敗しました。',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDecision = async (decision: 'approved' | 'returned' | 'rejected') => {
    if (!selectedDoc) return;
    if ((decision === 'returned' || decision === 'rejected') && !decisionReason.trim()) {
      setDecisionError('差戻し・却下の理由を必ず入力してください。');
      return;
    }
    setDecisionError('');
    setDecisionBusy(true);
    try {
      await onDecideDocument(selectedDoc, decision, decisionReason.trim());
      setNotice({
        type: 'ok',
        text: `「${selectedDoc.title}」を${APPROVAL_DOC_STATUS_LABELS[decision]}しました。`,
      });
      setSelectedDocId(null);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : '処理に失敗しました。');
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleCancel = async (docItem: ApprovalDocument) => {
    setDecisionBusy(true);
    try {
      await onCancelDocument(docItem);
      setNotice({
        type: 'info',
        text: `「${docItem.title}」の申請を取り消しました。`,
      });
      setSelectedDocId(null);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : '取消に失敗しました。',
      });
    } finally {
      setDecisionBusy(false);
    }
  };

  const formTotalBytes = form
    ? form.existingAttachments.reduce((s, a) => s + a.compressedSizeBytes, 0) +
      form.newAttachments.reduce((s, a) => s + a.compressedSizeBytes, 0)
    : 0;
  const formTotalCount = form ? form.existingAttachments.length + form.newAttachments.length : 0;

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <PageHeader
        eyebrow={tx("社内回覧・決裁（無料範囲）")}
        title={tx("書類添付・承認")}
        description={tx("請求書・申請書・領収書・見積書・契約書を撮影して添付し、承認・差戻しまで一括管理します。")}
        badges={
          <>
            <StatusBadge tone="slate" label={tx("Spark無料・分割保存")} />
            {pendingInboxCount > 0 && (
              <StatusBadge tone="red" label={tx(`承認待ち ${pendingInboxCount}件`)} />
            )}
          </>
        }
        secondaryActions={
          <>
            <button
              type="button"
              onClick={() => void handleRunDemo('application')}
              className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
            >
{tx("デモ申請書")}
</button>
            <button
              type="button"
              onClick={() => void handleRunDemo('invoice')}
              className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
            >
{tx("デモ請求書")}
</button>
          </>
        }
        primaryAction={
          <button
            type="button"
            onClick={() => openNewForm(undefined, true)}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <Camera className="w-4 h-4 text-emerald-400" />
{tx("撮影して新規申請")}
</button>
        }
      />

      {/* 4 Large Document Action Buttons */}
      <section aria-label={tx("書類種別から撮影・添付")} className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => openNewForm('invoice', true)}
          className="min-h-[64px] sm:min-h-[76px] p-3 rounded-xl bg-white border-2 border-indigo-200 hover:border-indigo-600 hover:shadow-md transition-all flex flex-col items-center justify-center gap-1 text-center group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center group-hover:scale-110 transition-transform">
            <FileText className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-slate-900">{tx("「請求書」")}</span>
          <span className="text-[10px] text-slate-500">{tx("受取／発行・カメラ撮影")}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewForm('receipt', true)}
          className="min-h-[64px] sm:min-h-[76px] p-3 rounded-xl bg-white border-2 border-emerald-200 hover:border-emerald-600 hover:shadow-md transition-all flex flex-col items-center justify-center gap-1 text-center group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
            <ReceiptJapaneseYen className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-slate-900">{tx("「領収書」")}</span>
          <span className="text-[10px] text-slate-500">{tx("支払済・自動OCR精算")}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewForm('application', true)}
          className="min-h-[64px] sm:min-h-[76px] p-3 rounded-xl bg-white border-2 border-amber-200 hover:border-amber-600 hover:shadow-md transition-all flex flex-col items-center justify-center gap-1 text-center group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-amber-500"
        >
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center group-hover:scale-110 transition-transform">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-slate-900">{tx("「申請書」")}</span>
          <span className="text-[10px] text-slate-500">{tx("稟議・金額任意")}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewForm('other', true)}
          className="min-h-[64px] sm:min-h-[76px] p-3 rounded-xl bg-white border-2 border-slate-200 hover:border-slate-600 hover:shadow-md transition-all flex flex-col items-center justify-center gap-1 text-center group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-slate-500"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-110 transition-transform">
            <FilePlus2 className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-slate-900">{tx("「その他の書類」")}</span>
          <span className="text-[10px] text-slate-500">{tx("見積書・契約書等")}</span>
        </button>
      </section>


      {/* Compact step strip + collapsible Spark-free storage info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
        <StepStrip steps={['撮影・添付', '内容確認', '申請', '承認'].map((step) => tx(step))} />
        <button
          type="button"
          onClick={() => setShowLimitHelp((v) => !v)}
          className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 self-start sm:self-auto cursor-pointer min-h-[28px]"
        >
          <span>{tx("無料保存の上限")}</span>
          {showLimitHelp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {showLimitHelp && (
        <NoticeBanner type="info" onDismiss={() => setShowLimitHelp(false)}>
          <span className="font-semibold">{tx("Firebase Spark無料範囲・分割保存方式：")}</span>
          {tx('Firebase Storageや有料サービスは不使用です。画像は端末でJPEG圧縮し、1枚最大')}
          {formatBytes(DOC_ATTACHMENT_LIMITS.MAX_COMPRESSED_BYTES_PER_FILE)}
          {tx('・1件最大')}
          {DOC_ATTACHMENT_LIMITS.MAX_FILES_PER_DOC}
          {tx('枚（合計')}
          {formatBytes(DOC_ATTACHMENT_LIMITS.MAX_TOTAL_COMPRESSED_BYTES)}
          {tx('）までをFirestoreのサブコレクションへ分割保存し、SHA-256で改ざん検証します。')}
        </NoticeBanner>
      )}

      {/* Local-preview role switcher (strictly local preview only; never rendered in cloud mode) */}
      {isLocalPreview && onSwitchLocalPreviewActor && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs">
          <span className="text-amber-950 font-semibold">
{tx("ローカル検証モード（実DBへ保存しません）")}
</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSwitchLocalPreviewActor('applicant')}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 rounded-md border text-[11px] font-bold cursor-pointer ${
                localPreviewActor === 'applicant'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-amber-300 hover:bg-amber-100'
              }`}
            >
{tx("申請者視点")}
</button>
            <button
              type="button"
              onClick={() => onSwitchLocalPreviewActor('approver')}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 rounded-md border text-[11px] font-bold cursor-pointer ${
                localPreviewActor === 'approver'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-amber-300 hover:bg-amber-100'
              }`}
            >
              {tx('承認者視点')}
              {pendingInboxCount > 0 && localPreviewActor !== 'approver' ? `（${pendingInboxCount}）` : ''}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <NoticeBanner type={notice.type} onDismiss={() => setNotice(null)}>
          {tx(notice.text)}
        </NoticeBanner>
      )}

      {/* Main List Card */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* View Tabs + Filter Toggle */}
        <div className="px-3 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar" role="tablist" aria-label={tx("書類一覧の表示切替")}>
            <button
              type="button"
              role="tab"
              aria-selected={listView === 'inbox'}
              onClick={() => setListView('inbox')}
              className={`min-h-[40px] sm:min-h-[32px] px-3 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
                listView === 'inbox'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>{tx("承認待ち（自分宛）")}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                  listView === 'inbox'
                    ? pendingInboxCount > 0
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-700 text-slate-200'
                    : pendingInboxCount > 0
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-slate-200 text-slate-700'
                }`}
              >
                {pendingInboxCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={listView === 'mine'}
              onClick={() => setListView('mine')}
              className={`min-h-[40px] sm:min-h-[32px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                listView === 'mine'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
{tx("自分の申請")}
</button>
            {isManager && (
              <button
                type="button"
                role="tab"
                aria-selected={listView === 'all'}
                onClick={() => setListView('all')}
                className={`min-h-[40px] sm:min-h-[32px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  listView === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
{tx("全件（管理者）")}
</button>
            )}
          </div>

          {/* Search + mobile collapsible filter toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tx("件名・発行元・番号で検索")}
                className="w-full min-h-[40px] sm:min-h-[32px] pl-8 pr-2.5 rounded-lg border border-slate-300 text-base sm:text-xs bg-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpenMobile((v) => !v)}
              className="md:hidden min-h-[40px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 flex items-center gap-1 shrink-0 cursor-pointer"
              aria-expanded={filtersOpenMobile}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{tx('絞込')}{activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Filter bar: always visible on md+, collapsible on mobile */}
        <div
          className={`${filtersOpenMobile ? 'grid' : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200`}
        >
          <select
            value={filterDocType}
            onChange={(e) => setFilterDocType(e.target.value as 'all' | ApprovalDocType)}
            aria-label={tx("書類種別で絞り込み")}
            className="min-h-[44px] md:min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
          >
            <option value="all">{tx("種別: すべて")}</option>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {tx(APPROVAL_DOC_TYPE_LABELS[t])}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | ApprovalDocStatus)}
            aria-label={tx("ステータスで絞り込み")}
            className="min-h-[44px] md:min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
          >
            <option value="all">{tx("状態: すべて")}</option>
            {DOC_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tx(APPROVAL_DOC_STATUS_LABELS[s])}
              </option>
            ))}
          </select>

          <select
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            aria-label={tx("部門で絞り込み")}
            className="min-h-[44px] md:min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
          >
            <option value="all">{tx("部門: すべて")}</option>
            {EXPENSE_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {tx(d)}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filterDateFrom}
            onChange={(e) => setFilterDateFrom(e.target.value)}
            aria-label={tx("発行日（開始）")}
            className="min-h-[44px] md:min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
          />

          <input
            type="date"
            value={filterDateTo}
            onChange={(e) => setFilterDateTo(e.target.value)}
            aria-label={tx("発行日（終了）")}
            className="min-h-[44px] md:min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
          />

          <label className="min-h-[44px] md:min-h-[32px] px-2.5 rounded-lg border border-slate-300 bg-white flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
              className="w-4 h-4 accent-rose-600"
            />
            <span>{tx("期限超過のみ")}</span>
          </label>
        </div>

        {/* List content */}
        {filteredDocs.length === 0 ? (
          <div className="p-3 sm:p-4">
            <EmptyState
              icon={<FileCheck2 className="w-7 h-7" />}
              title={
                listView === 'inbox'
                  ? tx('承認待ちの書類はまだありません')
                  : listView === 'mine'
                    ? tx('申請した書類はまだありません')
                    : tx('条件に合う書類はありません')
              }
              description={
                listView === 'inbox'
                  ? tx('自分宛に申請された書類が届くと、ここに期限の近い順で表示されます。')
                  : tx('スマホ撮影やデモ見本から、すぐに申請・回覧の流れを試せます。')
              }
              action={
                listView !== 'inbox' ? (
                  <button
                    type="button"
                    onClick={() => openNewForm()}
                    className="min-h-[44px] sm:min-h-[34px] px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
{tx("書類を添付して申請")}
</button>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRunDemo('application')}
                      className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
{tx("デモ申請書で試す")}
</button>
                    <button
                      type="button"
                      onClick={() => void handleRunDemo('invoice')}
                      className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
{tx("デモ請求書で試す")}
</button>
                  </div>
                )
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop compact table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2 px-3 font-semibold">{tx("件名・発行元")}</th>
                    <th className="py-2 px-2.5 font-semibold whitespace-nowrap">{tx("種別")}</th>
                    <th className="py-2 px-2.5 font-semibold text-right whitespace-nowrap">{tx("金額")}</th>
                    <th className="py-2 px-2.5 font-semibold whitespace-nowrap">{tx("期限")}</th>
                    <th className="py-2 px-2.5 font-semibold whitespace-nowrap">{tx("申請者 / 承認者")}</th>
                    <th className="py-2 px-2.5 font-semibold whitespace-nowrap">{tx("状態")}</th>
                    <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">{tx("操作")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocs.map((d) => {
                    const overdue = isDocumentOverdue(d);
                    return (
                      <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 min-w-[210px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 truncate max-w-[280px]">
                              {d.title}
                            </span>
                            {d.priority === 'urgent' && <StatusBadge tone="red" label={tx("至急")} />}
                            {d.priority === 'high' && <StatusBadge tone="amber" label={tx("高")} />}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="truncate max-w-[180px]">{d.issuerOrRecipient}</span>
                            <span className="font-mono text-[10px]">{formatDocumentReceiptNumber(d.id)}</span>
                            <span>{tx('添付')}{d.attachments.length}{tx('枚')}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap text-slate-700 font-medium">
                          {tx(APPROVAL_DOC_TYPE_LABELS[d.docType])}
                        </td>
                        <td className="py-2 px-2.5 text-right whitespace-nowrap font-mono font-bold text-slate-900 tabular-nums">
                          {formatYen(d.amountInclTax)}
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          {d.dueDate ? (
                            <span
                              className={`font-mono font-semibold ${
                                overdue ? 'text-rose-700' : 'text-slate-700'
                              }`}
                            >
                              {d.dueDate}
                              {overdue ? tx(' 超過') : ''}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                          <div>{tx('申:')} {d.applicantName}</div>
                          <div>{tx('承:')} {d.approverName}</div>
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge
                              tone={DOC_STATUS_TONE[d.status]}
                              label={tx(APPROVAL_DOC_STATUS_LABELS[d.status])}
                            />
                            {d.linkedExpenseId && (
                              <StatusBadge tone="green" label={tx("精算連携済")} />
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedDocId(d.id)}
                            className="min-h-[30px] px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-[11px] font-bold text-slate-800 cursor-pointer transition-colors"
                          >
{tx("詳細・確認")}
</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card layout */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredDocs.map((d) => {
                const overdue = isDocumentOverdue(d);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDocId(d.id)}
                    className="w-full text-left px-3.5 py-3 hover:bg-slate-50 active:bg-slate-100 transition-colors space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 break-anywhere leading-snug">
                          {d.title}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {tx(APPROVAL_DOC_TYPE_LABELS[d.docType])} ・ {d.issuerOrRecipient}
                        </div>
                      </div>
                      <StatusBadge
                        tone={DOC_STATUS_TONE[d.status]}
                        label={tx(APPROVAL_DOC_STATUS_LABELS[d.status])}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 tabular-nums text-sm">
                        {formatYen(d.amountInclTax)}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {d.dueDate && (
                          <span
                            className={`text-[11px] font-mono font-semibold ${
                              overdue ? 'text-rose-700' : 'text-slate-600'
                            }`}
                          >
                            {tx('期限:')} {d.dueDate}
                            {overdue ? tx('（超過）') : ''}
                          </span>
                        )}
                        {d.priority === 'urgent' && <StatusBadge tone="red" label={tx("至急")} />}
                        {d.linkedExpenseId && <StatusBadge tone="green" label={tx("連携済")} />}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate">{tx('承認者:')} {d.approverName}</span>
                      <span className="font-mono shrink-0">{tx('添付')}{d.attachments.length}{tx('枚')}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Hidden camera & file inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleAttachFiles(e.target.files, true);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleAttachFiles(e.target.files, true);
          e.target.value = '';
        }}
      />

      {/* Create / Edit Modal (Full-screen sheet on mobile, compact 2-col on PC) */}
      {formOpen && form && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tx("書類添付・申請フォーム")}
        >
          <div className="bg-white w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  {form.isNew ? tx('書類を添付して申請') : tx('書類を修正・再申請')}
                </h3>
                <p className="text-[11px] text-slate-500">
{tx("受付番号:")} <span className="font-mono">{formatDocumentReceiptNumber(form.id)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setForm(null);
                }}
                aria-label={tx("閉じる")}
                className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scroll Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {/* Section 1: Image Attachment */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900">
                    {tx('1. 添付画像（必須・最大')}{DOC_ATTACHMENT_LIMITS.MAX_FILES_PER_DOC}{tx('枚）')}
                  </h4>
                  <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                    {formTotalCount}/{DOC_ATTACHMENT_LIMITS.MAX_FILES_PER_DOC}{tx('枚')} ・ {formatBytes(formTotalBytes)}/{formatBytes(DOC_ATTACHMENT_LIMITS.MAX_TOTAL_COMPRESSED_BYTES)}
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files) void handleAttachFiles(e.dataTransfer.files, true);
                  }}
                  className={`rounded-xl border-2 border-dashed p-3 transition-colors ${
                    isDragging ? 'border-slate-900 bg-slate-100' : 'border-slate-300 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCameraModalOpen(true)}
                      className="flex-1 min-h-[44px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
{tx("カメラで撮影")}
</button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
{tx("画像を選択（複数可）")}
</button>
                  </div>
                  <p className="text-[11px] text-slate-500 text-center mt-1.5">
{tx("PCではドラッグ＆ドロップも可。自動圧縮（1枚300KB以下）して無料OCRで項目を読み取ります。")}
</p>
                </div>

                {formErrors.attachments && (
                  <p className="text-xs font-semibold text-rose-700">{tx(formErrors.attachments)}</p>
                )}

                {ocrBusy && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{tx(ocrLabel)}</div>
                      {ocrPct !== null && (
                        <div className="h-1.5 bg-sky-200 rounded-full mt-1 overflow-hidden">
                          <div className="h-full bg-sky-600 transition-all" style={{ width: `${ocrPct}%` }} />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {ocrHint && (
                  <NoticeBanner type={ocrHint.startsWith('重複注意') ? 'warn' : 'info'}>
                    {tx(ocrHint)}
                  </NoticeBanner>
                )}

                {(form.existingAttachments.length > 0 || form.newAttachments.length > 0) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {form.existingAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] flex flex-col gap-1"
                      >
                        <div className="font-semibold text-slate-800 truncate">{att.fileName}</div>
                        <div className="text-slate-500 font-mono">
                          {tx('保存済')} {formatBytes(att.compressedSizeBytes)}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingAttachment(att.id)}
                          className="text-rose-700 font-semibold flex items-center gap-1 min-h-[32px] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {tx("削除")}
</button>
                      </div>
                    ))}
                    {form.newAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                          <img
                            src={att.dataUrl}
                            alt={att.fileName}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="p-1.5 flex items-center justify-between gap-1 text-[10px]">
                          <span className="truncate font-mono text-slate-600">
                            {formatBytes(att.compressedSizeBytes)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveNewAttachment(att.id)}
                            aria-label={tx(`${att.fileName} を削除`)}
                            className="text-rose-700 font-bold px-1.5 py-0.5 rounded hover:bg-rose-50 cursor-pointer min-h-[28px]"
                          >
{tx("削除")}
</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 2: Extracted Fields (PC 2-col, Mobile 1-col) */}
              <div className="space-y-2.5 border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-900">{tx("2. 書類の内容（確認・修正）")}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("書類種別")} <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={form.docType}
                      onChange={(e) => setForm({ ...form, docType: e.target.value as ApprovalDocType })}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    >
                      {DOC_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {tx(APPROVAL_DOC_TYPE_LABELS[t])}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("件名")} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder={tx("例: 12月分デザイン制作費請求")}
                      className={`w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border text-base sm:text-sm ${
                        formErrors.title ? 'border-rose-500 bg-rose-50/40' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {formErrors.title && <p className="text-[11px] text-rose-700 mt-0.5">{tx(formErrors.title)}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("発行者・提出先")} <span className="text-rose-600">*</span>
                      {form.confidenceFlags.issuerOrRecipient === 'low' && (
                        <span className="ml-1.5 text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
{tx("要確認")}
</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={form.issuerOrRecipient}
                      onChange={(e) => setForm({ ...form, issuerOrRecipient: e.target.value })}
                      placeholder={tx("例: 九州デザイン制作合同会社 / 総務担当")}
                      className={`w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border text-base sm:text-sm ${
                        formErrors.issuerOrRecipient
                          ? 'border-rose-500 bg-rose-50/40'
                          : form.confidenceFlags.issuerOrRecipient === 'low'
                            ? 'border-amber-400 bg-amber-50/50'
                            : 'border-slate-300 bg-white'
                      }`}
                    />
                    {formErrors.issuerOrRecipient && (
                      <p className="text-[11px] text-rose-700 mt-0.5">{tx(formErrors.issuerOrRecipient)}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("登録番号（インボイス・任意）")}
</label>
                    <input
                      type="text"
                      value={form.invoiceNumber}
                      onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                      placeholder={tx("例: T1234567890123")}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("発行日")} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="date"
                      value={form.issueDate}
                      onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                    {formErrors.issueDate && (
                      <p className="text-[11px] text-rose-700 mt-0.5">{tx(formErrors.issueDate)}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("支払・提出期限（任意）")}
</label>
                    <input
                      type="date"
                      value={form.dueDate}
                      onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("税込金額（円・任意／申請書は空欄可）")}
</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={form.amountInclTax}
                      onChange={(e) => setForm({ ...form, amountInclTax: e.target.value })}
                      placeholder={tx("金額なしの場合は空欄")}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-mono tabular-nums"
                    />
                    {formErrors.amountInclTax && (
                      <p className="text-[11px] text-rose-700 mt-0.5">{tx(formErrors.amountInclTax)}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("消費税額（円・任意）")}
</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={form.taxAmount}
                      onChange={(e) => setForm({ ...form, taxAmount: e.target.value })}
                      placeholder={tx("例: 3000")}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-mono tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("摘要・申請理由（任意）")}
</label>
                    <textarea
                      rows={2}
                      value={form.summary}
                      onChange={(e) => setForm({ ...form, summary: e.target.value })}
                      placeholder={tx("内容・目的・補足事項を入力")}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm leading-snug"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Routing */}
              <div className="space-y-2.5 border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-900">{tx("3. 申請・承認ルート")}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("部門")} <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    >
                      {EXPENSE_DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {tx(d)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("プロジェクト（任意）")}
</label>
                    <input
                      type="text"
                      value={form.project}
                      onChange={(e) => setForm({ ...form, project: e.target.value })}
                      placeholder={tx("例: 医療福祉Web案件")}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("承認者")} <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={form.approverUid}
                      onChange={(e) => {
                        const opt = approverOptions.find((o) => o.uid === e.target.value);
                        setForm({
                          ...form,
                          approverUid: e.target.value,
                          approverName: opt?.name || '',
                        });
                      }}
                      className={`w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border text-base sm:text-sm ${
                        formErrors.approverUid ? 'border-rose-500 bg-rose-50/40' : 'border-slate-300 bg-white'
                      }`}
                    >
                      <option value="">{tx("承認者を選択してください")}</option>
                      {approverOptions.map((o) => (
                        <option key={o.uid} value={o.uid}>
                          {tx(o.name)}
                        </option>
                      ))}
                    </select>
                    {formErrors.approverUid && (
                      <p className="text-[11px] text-rose-700 mt-0.5">{tx(formErrors.approverUid)}</p>
                    )}
                    {approverOptions.length === 0 && (
                      <p className="text-[11px] text-amber-800 mt-0.5">
{tx("他のワークスペースメンバーが未登録です。下書き保存は可能です。")}
</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
{tx("優先度")}
</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value as ApprovalDocPriority })}
                      className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
                    >
                      {(['low', 'normal', 'high', 'urgent'] as ApprovalDocPriority[]).map((p) => (
                        <option key={p} value={p}>
                          {tx(APPROVAL_DOC_PRIORITY_LABELS[p])}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Bottom Bar */}
            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 shrink-0 safe-pb">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSubmitForm('draft')}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
              >
{tx("下書き保存")}
</button>
              <button
                type="button"
                disabled={isSaving || ocrBusy}
                onClick={() => void handleSubmitForm('submitted')}
                className="min-h-[44px] sm:min-h-[36px] px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {tx('申請する')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail & Approval Modal */}
      {selectedDoc && (() => {
        const perms = getDocumentPermissions(
          selectedDoc,
          actorUid,
          globalRole,
          workspaceRole,
          isLocalPreview
        );
        const dupExpense = findDuplicateExpenseForDocument(selectedDoc, expenses);
        const activeImg = detailImages[activeImageIdx];
        const overdue = isDocumentOverdue(selectedDoc);

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={tx("書類詳細・承認")}
          >
            <div className="bg-white w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="px-4 py-3 border-b border-slate-200 flex items-start justify-between gap-2 shrink-0">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge
                      tone={DOC_STATUS_TONE[selectedDoc.status]}
                      label={tx(APPROVAL_DOC_STATUS_LABELS[selectedDoc.status])}
                    />
                    <StatusBadge tone="slate" label={tx(APPROVAL_DOC_TYPE_LABELS[selectedDoc.docType])} />
                    <StatusBadge
                      tone={DOC_PRIORITY_TONE[selectedDoc.priority]}
                      label={tx(`優先: ${APPROVAL_DOC_PRIORITY_LABELS[selectedDoc.priority]}`)}
                    />
                    {overdue && <StatusBadge tone="red" label={tx("期限超過")} />}
                    {selectedDoc.linkedExpenseId && (
                      <StatusBadge tone="green" label={tx("精算連携済")} />
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 break-anywhere">
                    {selectedDoc.title}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">
                    {formatDocumentReceiptNumber(selectedDoc.id)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDocId(null)}
                  aria-label={tx("閉じる")}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body: PC 2-col (Image viewer left / Details & actions right) */}
              <div className="flex-1 overflow-y-auto px-4 py-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: Attachment Viewer */}
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {tx('添付画像（')}{selectedDoc.attachments.length}{tx('枚）')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => (z === 2 ? 1.5 : z === 1.5 ? 1 : 1))}
                        aria-label={tx("縮小")}
                        className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] rounded border border-slate-300 bg-white flex items-center justify-center cursor-pointer"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] font-mono px-1.5">{zoomLevel}x</span>
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 2))}
                        aria-label={tx("拡大")}
                        className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] rounded border border-slate-300 bg-white flex items-center justify-center cursor-pointer"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-100 aspect-[4/3] overflow-auto relative flex items-center justify-center">
                    {detailLoadingChunks ? (
                      <div className="flex flex-col items-center gap-1.5 text-xs text-slate-600">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>{tx("分割画像を復元中...")}</span>
                      </div>
                    ) : activeImg?.dataUrl ? (
                      <img
                        src={activeImg.dataUrl}
                        alt={activeImg.meta.fileName}
                        style={{
                          width: `${zoomLevel * 100}%`,
                          maxWidth: zoomLevel === 1 ? '100%' : 'none',
                        }}
                        className="h-auto object-contain transition-all"
                      />
                    ) : (
                      <span className="text-xs text-slate-500 px-3 text-center">
                        {tx(activeImg?.error || '添付画像はありません')}
                      </span>
                    )}
                  </div>

                  {/* Integrity badge */}
                  {activeImg && !detailLoadingChunks && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          activeImg.hashOk ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {activeImg.hashOk ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
{tx("SHA-256改ざん検証済")}
</>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
{tx("ハッシュ不一致・要確認")}
</>
                        )}
                      </span>
                      <span className="font-mono text-slate-500 truncate max-w-[180px]">
                        {formatBytes(activeImg.meta.compressedSizeBytes)} / {activeImg.meta.chunkCount}{tx('分割')}
                      </span>
                    </div>
                  )}

                  {detailImages.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                      {detailImages.map((item, idx) => (
                        <button
                          key={item.meta.id}
                          type="button"
                          onClick={() => {
                            setActiveImageIdx(idx);
                            setZoomLevel(1);
                          }}
                          className={`min-h-[36px] px-2.5 rounded-md border text-[11px] font-bold shrink-0 cursor-pointer ${
                            idx === activeImageIdx
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {idx + 1}{tx('枚目')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right: Metadata, Expense Handoff, Decisions & History */}
                <div className="space-y-3 min-w-0">
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("発行者・提出先")}</dt>
                      <dd className="font-semibold text-slate-900 break-anywhere">{selectedDoc.issuerOrRecipient}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("金額（税込）")}</dt>
                      <dd className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                        {formatYen(selectedDoc.amountInclTax)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("発行日")}</dt>
                      <dd className="font-mono text-slate-800">{selectedDoc.issueDate}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("支払・提出期限")}</dt>
                      <dd className={`font-mono font-semibold ${overdue ? 'text-rose-700' : 'text-slate-800'}`}>
                        {selectedDoc.dueDate || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("申請者")}</dt>
                      <dd className="font-medium text-slate-800 break-anywhere">{selectedDoc.applicantName}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("承認者")}</dt>
                      <dd className="font-medium text-slate-800 break-anywhere">{selectedDoc.approverName}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("部門 / 案件")}</dt>
                      <dd className="text-slate-800 break-anywhere">
                        {tx(selectedDoc.department)}
                        {selectedDoc.project ? ` / ${selectedDoc.project}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">{tx("登録番号")}</dt>
                      <dd className="font-mono text-slate-800 break-anywhere">
                        {selectedDoc.invoiceNumber || '—'}
                      </dd>
                    </div>
                    {selectedDoc.summary && (
                      <div className="col-span-2 pt-1 border-t border-slate-200">
                        <dt className="text-[11px] text-slate-500">{tx("摘要・申請理由")}</dt>
                        <dd className="text-slate-800 whitespace-pre-wrap break-anywhere mt-0.5">
                          {selectedDoc.summary}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {selectedDoc.decisionReason && (
                    <NoticeBanner type={selectedDoc.status === 'approved' ? 'ok' : 'err'}>
                      <span className="font-bold">{tx("決裁コメント：")}</span>
                      {selectedDoc.decisionReason}
                    </NoticeBanner>
                  )}

                  {/* Duplicate expense warning */}
                  {dupExpense && !selectedDoc.linkedExpenseId && (
                    <NoticeBanner type="warn">
                      <span className="font-bold">{tx("二重計上注意：")}</span>
                      {tx('経費精算に類似データ（')}{dupExpense.vendorName} / ¥
                      {dupExpense.totalInclTax.toLocaleString()} / {dupExpense.issueDate}{tx('）が存在します。')}
                    </NoticeBanner>
                  )}

                  {/* Hand off to expense settlement */}
                  {perms.canHandOffToExpense && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDocId(null);
                        onHandOffToExpense(selectedDoc);
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ReceiptJapaneseYen className="w-4 h-4" />
{tx("経費精算申請へ引き継ぐ")}
</button>
                  )}

                  {selectedDoc.linkedExpenseId && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
{tx("経費精算に連携済み（ID:")} <span className="font-mono">{selectedDoc.linkedExpenseId}</span>）
                      </span>
                    </div>
                  )}

                  {/* Self-approval ban notice */}
                  {perms.isSelfApprovalBlocked && (
                    <NoticeBanner type="warn">
{tx("自分の申請書類は承認・差戻しできません（管理者を含む自己承認禁止）。")}
</NoticeBanner>
                  )}

                  {/* Approver controls */}
                  {(perms.canApprove || perms.canReturnOrReject) && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <label className="block text-xs font-bold text-slate-900">
{tx("承認・差戻し・却下（差戻し／却下は理由必須）")}
</label>
                      <textarea
                        rows={2}
                        value={decisionReason}
                        onChange={(e) => {
                          setDecisionReason(e.target.value);
                          setDecisionError('');
                        }}
                        placeholder={tx("承認コメント、または差戻し・却下の理由を入力")}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs"
                      />
                      {decisionError && (
                        <p className="text-xs font-semibold text-rose-700">{tx(decisionError)}</p>
                      )}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={decisionBusy}
                          onClick={() => void handleDecision('approved')}
                          className="min-h-[44px] sm:min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {tx("承認する")}
</button>
                        <button
                          type="button"
                          disabled={decisionBusy}
                          onClick={() => void handleDecision('returned')}
                          className="min-h-[44px] sm:min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> {tx("差戻す")}
</button>
                        <button
                          type="button"
                          disabled={decisionBusy}
                          onClick={() => void handleDecision('rejected')}
                          className="min-h-[44px] sm:min-h-[36px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> {tx("却下する")}
</button>
                      </div>
                    </div>
                  )}

                  {/* History Timeline */}
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      <History className="w-3.5 h-3.5" /> {tx("操作履歴")}
</h4>
                    <ol className="space-y-1 border-l-2 border-slate-200 pl-2.5 text-[11px]">
                      {(selectedDoc.history || []).map((h, i) => (
                        <li key={`${h.at}_${i}`}>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedHistoryEntry({ entry: h, index: i, doc: selectedDoc })
                            }
                            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 transition-colors cursor-pointer space-y-0.5 min-h-[40px] sm:min-h-[32px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="font-bold text-slate-900">
                                  {tx(APPROVAL_DOC_HISTORY_LABELS[h.action])}
                                </span>
                                <span className="text-slate-600">{h.actorName}</span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {h.at.slice(0, 16).replace('T', ' ')}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 shrink-0">
{tx("詳細")}
<ChevronRight className="w-3 h-3" />
                              </span>
                            </div>
                            {h.reason && (
                              <div className="text-slate-700 break-anywhere">{h.reason}</div>
                            )}
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 safe-pb">
                <div className="flex flex-wrap items-center gap-2">
                  {perms.canEdit && (
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedDoc)}
                      className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> {tx("修正・再申請")}
</button>
                  )}
                  {perms.canCancel && (
                    <button
                      type="button"
                      disabled={decisionBusy}
                      onClick={() => void handleCancel(selectedDoc)}
                      className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
{tx("申請を取り消す")}
</button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDocId(null)}
                  className="min-h-[44px] sm:min-h-[34px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer ml-auto"
                >
{tx("閉じる")}
</button>
              </div>
            </div>
          </div>
        );
      })()}

      <EventLogDetailModal
        detail={
          selectedHistoryEntry
            ? {
                id: `${selectedHistoryEntry.doc.id}_hist_${selectedHistoryEntry.index}`,
                sourceLabel: tx('書類操作履歴'),
                occurredAt: selectedHistoryEntry.entry.at.replace('T', ' ').slice(0, 19),
                eventType: tx(APPROVAL_DOC_HISTORY_LABELS[selectedHistoryEntry.entry.action]),
                status: tx(APPROVAL_DOC_STATUS_LABELS[selectedHistoryEntry.doc.status]),
                statusTone:
                  selectedHistoryEntry.entry.action === 'approved'
                    ? 'success'
                    : selectedHistoryEntry.entry.action === 'returned' ||
                      selectedHistoryEntry.entry.action === 'rejected'
                    ? 'danger'
                    : selectedHistoryEntry.entry.action === 'submitted'
                    ? 'info'
                    : 'neutral',
                actor: selectedHistoryEntry.entry.actorName,
                actorId: selectedHistoryEntry.entry.actorUid,
                workspace: workspaceId || undefined,
                targetLabel: tx(`${APPROVAL_DOC_TYPE_LABELS[selectedHistoryEntry.doc.docType]}：${selectedHistoryEntry.doc.title}`),
                targetId: selectedHistoryEntry.doc.id,
                summary:
                  selectedHistoryEntry.entry.reason ||
                  tx(`${selectedHistoryEntry.doc.title} に対して「${APPROVAL_DOC_HISTORY_LABELS[selectedHistoryEntry.entry.action]}」を実行しました。`),
                document: {
                  title: selectedHistoryEntry.doc.title,
                  docType: tx(APPROVAL_DOC_TYPE_LABELS[selectedHistoryEntry.doc.docType]),
                  createdBy: selectedHistoryEntry.entry.actorName,
                  createdAt: selectedHistoryEntry.entry.at.replace('T', ' ').slice(0, 19),
                  statusLabel: tx(APPROVAL_DOC_STATUS_LABELS[selectedHistoryEntry.doc.status]),
                  sections: [
                    {
                      heading: tx('書類情報'),
                      body: [
                        `受付番号: ${formatDocumentReceiptNumber(selectedHistoryEntry.doc.id)}`,
                        `部署: ${tx(selectedHistoryEntry.doc.department)}`,
                        `取引先: ${selectedHistoryEntry.doc.issuerOrRecipient || '—'}`,
                        `金額（税込）: ${
                          selectedHistoryEntry.doc.amountInclTax !== undefined &&
                          selectedHistoryEntry.doc.amountInclTax !== null
                            ? `¥${selectedHistoryEntry.doc.amountInclTax.toLocaleString()}`
                            : '—'
                        }`,
                        `添付数: ${selectedHistoryEntry.doc.attachments?.length || 0}件`,
                      ].join('\n'),
                    },
                    {
                      heading: tx('操作内容・理由'),
                      body:
                        selectedHistoryEntry.entry.reason ||
                        tx(`「${APPROVAL_DOC_HISTORY_LABELS[selectedHistoryEntry.entry.action]}」を実行しました。`),
                    },
                    ...(selectedHistoryEntry.doc.summary
                      ? [{ heading: tx('内容・備考'), body: selectedHistoryEntry.doc.summary }]
                      : []),
                  ],
                },
                relatedIds: [
                  {
                    label: tx('受付番号'),
                    value: formatDocumentReceiptNumber(selectedHistoryEntry.doc.id),
                  },
                  ...(selectedHistoryEntry.doc.linkedExpenseId
                    ? [
                        {
                          label: tx('経費ID'),
                          value: selectedHistoryEntry.doc.linkedExpenseId,
                        },
                      ]
                    : []),
                ],
                metadata: {
                  docType: tx(APPROVAL_DOC_TYPE_LABELS[selectedHistoryEntry.doc.docType]),
                  action: selectedHistoryEntry.entry.action,
                  department: tx(selectedHistoryEntry.doc.department),
                  amountInclTax: selectedHistoryEntry.doc.amountInclTax ?? null,
                  attachmentsCount: selectedHistoryEntry.doc.attachments?.length || 0,
                },
                images: (selectedHistoryEntry.doc.attachments || [])
                  .map((a) => {
                    const loaded = detailImages.find((d) => d.meta.id === a.id && d.dataUrl);
                    const url =
                      loaded?.dataUrl ||
                      a.thumbnailBase64 ||
                      getLocalThumbnail(a.sha256Hash) ||
                      '';
                    return url
                      ? {
                          id: a.id,
                          url,
                          title: a.fileName,
                          caption: `${formatBytes(a.compressedSizeBytes)}`,
                        }
                      : null;
                  })
                  .filter((img): img is NonNullable<typeof img> => Boolean(img)),
              }
            : null
        }
        onClose={() => setSelectedHistoryEntry(null)}
      />

      {/* Universal Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(file) => {
          void handleAttachFiles([file], true);
        }}
        title={tx(`${form ? APPROVAL_DOC_TYPE_LABELS[form.docType] : '書類'}のカメラ撮影`)}
      />
    </div>
  );
};

