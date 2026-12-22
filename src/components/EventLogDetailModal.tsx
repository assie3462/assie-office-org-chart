import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTx } from '../i18n';
import {
  X,
  Copy,
  Check,
  Clock,
  User,
  Building2,
  Target,
  Hash,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Image as ImageIcon,
  ZoomIn,
} from 'lucide-react';
import {
  buildEventLogCopyText,
  formatMetadataRows,
  formatValueForDisplay,
  sanitizeEventLogDetail,
  type EventLogDetail,
  type EventLogTone,
} from '../utils/eventLog';

interface EventLogDetailModalProps {
  detail: EventLogDetail | null;
  onClose: () => void;
}

const TONE_CLASSES: Record<EventLogTone, string> = {
  success: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  info: 'bg-sky-100 text-sky-900 border-sky-300',
  warning: 'bg-amber-100 text-amber-900 border-amber-300',
  danger: 'bg-rose-100 text-rose-900 border-rose-300',
  neutral: 'bg-slate-100 text-slate-800 border-slate-300',
};

export const EventLogDetailModal: React.FC<EventLogDetailModalProps> = ({
  detail,
  onClose,
}) => {
  const tx = useTx();
  const [copied, setCopied] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [expandedDoc, setExpandedDoc] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [goMsg, setGoMsg] = useState('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const safeDetail = useMemo(
    () => (detail ? sanitizeEventLogDetail(detail) : null),
    [detail]
  );

  const metadataRows = useMemo(
    () => formatMetadataRows(safeDetail?.metadata),
    [safeDetail]
  );

  const formattedJson = useMemo(() => {
    if (!safeDetail) return '';
    try {
      return JSON.stringify(
        {
          id: safeDetail.id,
          source: safeDetail.sourceLabel,
          occurredAt: safeDetail.occurredAt,
          eventType: safeDetail.eventType,
          status: safeDetail.status,
          actor: safeDetail.actor,
          actorId: safeDetail.actorId,
          workspace: safeDetail.workspace,
          targetLabel: safeDetail.targetLabel,
          targetId: safeDetail.targetId,
          summary: safeDetail.summary,
          beforeValue: safeDetail.beforeValue,
          afterValue: safeDetail.afterValue,
          relatedIds: safeDetail.relatedIds,
          imagesCount: safeDetail.images?.length || 0,
          metadata: safeDetail.metadata,
        },
        null,
        2
      );
    } catch {
      return '';
    }
  }, [safeDetail]);

  useEffect(() => {
    if (!detail) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    setCopied(false);
    setShowJson(false);
    setExpandedDoc(true);
    setSelectedImageIdx(0);
    setIsZoomed(false);
    setBrokenImages({});

    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isZoomed) {
          setIsZoomed(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown, true);
      restoreFocusRef.current?.focus?.();
    };
  }, [detail?.id]);

  if (!safeDetail) return null;

  const images = safeDetail.images || [];
  const activeImage = images[selectedImageIdx] || images[0] || null;
  const canPreviewDocument = Boolean(activeImage && !brokenImages[activeImage.id]);
  const attachmentCount = Number(safeDetail.metadata?.attachmentsCount || 0);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildEventLogCopyText(safeDetail));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const hasDiff =
    safeDetail.beforeValue !== undefined || safeDetail.afterValue !== undefined;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-log-detail-title"
        className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-slate-900 text-white flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold">
                {safeDetail.sourceLabel}
              </span>
              {safeDetail.status && (
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                    TONE_CLASSES[safeDetail.statusTone || 'neutral']
                  }`}
                >
                  {safeDetail.status}
                </span>
              )}
            </div>
            <h3
              id="event-log-detail-title"
              className="text-sm sm:text-base font-bold font-display leading-snug break-anywhere"
            >
              {safeDetail.eventType}
            </h3>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={tx("イベントログ詳細を閉じる")}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3 text-xs">
          {/* Summary */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-slate-500" /> {tx("概要・詳細メッセージ")}
</div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (canPreviewDocument) {
                  setIsZoomed(true);
                } else {
                  setExpandedDoc((v) => !v);
                }
              }}
              className="w-full text-left cursor-pointer"
              aria-label={canPreviewDocument ? '生成された書類を拡大表示' : expandedDoc ? '概要を折りたたむ' : '概要をすべて表示'}
              aria-expanded={canPreviewDocument ? undefined : expandedDoc}
            >
              <p className={`text-slate-900 leading-relaxed whitespace-pre-wrap break-anywhere ${expandedDoc ? '' : 'line-clamp-2 text-sm'}`}>
                {safeDetail.summary}
              </p>
              <span className="text-[10px] font-bold text-indigo-600">
                {canPreviewDocument
                  ? '生成された書類を拡大表示（クリック）'
                  : expandedDoc
                    ? '概要を折りたたむ'
                    : '概要をすべて表示'}
              </span>
            </button>
          </div>

          {attachmentCount > 0 && images.length === 0 && (
            <div role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              添付書類は {attachmentCount} 件ありますが、表示用画像を読み込めませんでした。書類詳細を開き直して再読み込みしてください。
            </div>
          )}

          {/GO|承認|待ち/.test(safeDetail.summary + safeDetail.eventType) && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setGoMsg('指令塔GO：進めてよし')} className="px-3 py-1 rounded font-bold text-white" style={{ background: '#00BFFF' }}>指令塔GO</button>
              <button type="button" onClick={() => setGoMsg('社長GO：送って・払ってよし')} className="px-3 py-1 rounded font-bold text-white" style={{ background: '#07B123' }}>社長GO</button>
              <button type="button" onClick={() => setGoMsg('止める：まだ進めない')} className="px-3 py-1 rounded font-bold text-white bg-red-600">止める</button>
              {goMsg && <span className="font-bold">{goMsg}</span>}
            </div>
          )}
          {/* Related Images Preview (omitted completely if none) */}
          {images.length > 0 && activeImage && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>関連イメージ・添付画像 ({images.length}枚)</span>
                </h4>
                {!brokenImages[activeImage.id] && (
                  <button
                    type="button"
                    onClick={() => setIsZoomed(true)}
                    className="min-h-[28px] px-2 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ZoomIn className="w-3 h-3" />
{tx("拡大表示")}
</button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                {brokenImages[activeImage.id] ? (
                  <div className="py-8 px-4 text-center text-[11px] text-slate-500">
{tx("画像を表示できません")}
</div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsZoomed(true)}
                    aria-label={`${activeImage.title || '関連画像'}を拡大表示`}
                    className="w-full block bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-zoom-in"
                  >
                    <img
                      src={activeImage.url}
                      alt={activeImage.title || '関連画像'}
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [activeImage.id]: true }))
                      }
                      className="w-full max-h-56 object-contain mx-auto"
                    />
                  </button>
                )}
                {(activeImage.title || activeImage.caption) && (
                  <div className="px-2.5 py-1.5 border-t border-slate-100 bg-white flex items-center justify-between gap-2 text-[10px] text-slate-600">
                    <span className="truncate font-semibold">{activeImage.title || '添付画像'}</span>
                    {activeImage.caption && <span className="truncate">{activeImage.caption}</span>}
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {images.map((img, idx) => {
                    const isSelected = idx === selectedImageIdx;
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        aria-label={`画像 ${idx + 1}: ${img.title || '添付画像'}`}
                        className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 bg-white cursor-pointer transition-all ${
                          isSelected
                            ? 'border-indigo-600 ring-2 ring-indigo-500/25'
                            : 'border-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {brokenImages[img.id] ? (
                          <div className="w-full h-full flex items-center justify-center text-[9px] text-slate-400 bg-slate-100">
{tx("不可")}
</div>
                        ) : (
                          <img
                            src={img.url}
                            alt={img.title || `サムネイル ${idx + 1}`}
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [img.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Core Attributes Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
              <dt className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3" /> {tx("発生日時")}
</dt>
              <dd className="text-slate-900 font-mono tabular-nums mt-0.5 break-anywhere">
                {safeDetail.occurredAt || '—'}
              </dd>
            </div>

            <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
              <dt className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                <User className="w-3 h-3" /> {tx("実行者")}
</dt>
              <dd className="text-slate-900 font-medium mt-0.5 break-anywhere">
                {safeDetail.actor}
                {safeDetail.actorId && (
                  <span className="block font-mono text-[10px] text-slate-500 break-all">
                    ID: {safeDetail.actorId}
                  </span>
                )}
              </dd>
            </div>

            {safeDetail.workspace && (
              <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
                <dt className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> {tx("ワークスペース")}
</dt>
                <dd className="text-slate-900 mt-0.5 break-anywhere">
                  {safeDetail.workspace}
                </dd>
              </div>
            )}

            {(safeDetail.targetLabel || safeDetail.targetId) && (
              <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
                <dt className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                  <Target className="w-3 h-3" /> {tx("対象")}
</dt>
                <dd className="text-slate-900 mt-0.5 break-anywhere">
                  {safeDetail.targetLabel || '—'}
                  {safeDetail.targetId && (
                    <span className="block font-mono text-[10px] text-slate-500 break-all">
                      ID: {safeDetail.targetId}
                    </span>
                  )}
                </dd>
              </div>
            )}

            <div className="p-2.5 rounded-lg border border-slate-200 bg-white sm:col-span-2">
              <dt className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                <Hash className="w-3 h-3" /> {tx("ログID")}
</dt>
              <dd className="text-slate-800 font-mono text-[11px] mt-0.5 break-all">
                {safeDetail.id}
              </dd>
            </div>
          </dl>

          {/* Related IDs */}
          {safeDetail.relatedIds && safeDetail.relatedIds.length > 0 && (
            <div className="space-y-1">
              <h4 className="text-[11px] font-bold text-slate-700">{tx("関連ID")}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {safeDetail.relatedIds.map((item, idx) => (
                  <div
                    key={`${item.label}_${idx}`}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <span className="text-[10px] font-semibold text-slate-600 shrink-0">
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-slate-900 break-all text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Before / After Diff */}
          {hasDiff && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-rose-50/70 border border-rose-200 space-y-1">
                <div className="text-[10px] font-bold text-rose-800">{tx("変更前")}</div>
                <pre className="text-[11px] font-mono text-rose-950 whitespace-pre-wrap break-anywhere overflow-x-auto">
                  {formatValueForDisplay(safeDetail.beforeValue)}
                </pre>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
                <div className="text-[10px] font-bold text-emerald-800">{tx("変更後")}</div>
                <pre className="text-[11px] font-mono text-emerald-950 whitespace-pre-wrap break-anywhere overflow-x-auto">
                  {formatValueForDisplay(safeDetail.afterValue)}
                </pre>
              </div>
            </div>
          )}

          {/* Structured Metadata Table */}
          {metadataRows.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {tx("メタデータ（秘密情報は自動マスク）")}
</h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-[11px]">
                  <tbody className="divide-y divide-slate-100">
                    {metadataRows.map((row) => (
                      <tr key={row.key} className="bg-white">
                        <th className="py-1.5 px-2.5 bg-slate-50 font-semibold text-slate-600 align-top w-1/3 break-anywhere">
                          {row.key}
                        </th>
                        <td className="py-1.5 px-2.5 text-slate-900 font-mono align-top break-anywhere whitespace-pre-wrap">
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Collapsible Formatted JSON */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowJson((prev) => !prev)}
              className="w-full min-h-[40px] sm:min-h-[34px] px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>{showJson ? "📄 資料を閉じる" : "📄 資料を見る"}</span>
              {showJson ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {showJson && (
              <div className="p-2 grid grid-cols-2 gap-1 text-[11px]">
                {Object.entries(JSON.parse(formattedJson || '{}')).filter(([k]) => k !== 'metadata').map(([k, v]) => (
                  <button key={k} type="button" onClick={() => setExpandedCard(expandedCard === k ? null : k)} className="text-left border rounded p-1 cursor-pointer">
                    <b>{{id:'番号',source:'出どころ',occurredAt:'日時',eventType:'種類',status:'状態',actor:'担当',actorId:'担当番号',workspace:'場所',targetLabel:'対象',targetId:'対象番号',summary:'内容',beforeValue:'前',afterValue:'後',relatedIds:'関連',imagesCount:'画像数',metadata:'その他'}[k] || k}</b><span className={expandedCard === k ? 'block break-all' : 'block truncate'}>{typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0 safe-pb">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
{tx("コピーしました")}
</>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
{tx("内容をコピー")}
</>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[34px] px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
{tx("閉じる")}
</button>
        </div>
      </div>

      {/* Enlarged Image Lightbox Overlay */}
      {isZoomed && activeImage && !brokenImages[activeImage.id] && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/90 flex flex-col items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={tx("画像の拡大表示")}
          onClick={(e) => {
            e.stopPropagation();
            setIsZoomed(false);
          }}
        >
          <div
            className="w-full max-w-4xl max-h-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white gap-2">
              <div className="min-w-0 text-xs sm:text-sm font-bold truncate">
                {activeImage.title || '添付画像プレビュー'}
              </div>
              <button
                type="button"
                onClick={() => setIsZoomed(false)}
                aria-label={tx("拡大表示を閉じる")}
                className="min-w-[44px] min-h-[40px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{tx("拡大を閉じる")}</span>
              </button>
            </div>
            <div className="w-full flex-1 flex items-center justify-center overflow-auto rounded-xl bg-black/50 p-2 max-h-[82dvh]">
              <img
                src={activeImage.url}
                alt={activeImage.title || '拡大画像'}
                className="max-w-full max-h-[78dvh] object-contain rounded"
              />
            </div>
            {activeImage.caption && (
              <p className="text-xs text-slate-300 text-center max-w-xl break-anywhere">
                {activeImage.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
