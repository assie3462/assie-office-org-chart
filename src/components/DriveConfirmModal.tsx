import React from 'react';
import { AlertTriangle, ShieldAlert, X, Loader2 } from 'lucide-react';
import type { DriveConfirmSpec } from '../lib/driveHelpers';

interface DriveConfirmModalProps {
  spec: DriveConfirmSpec | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DriveConfirmModal: React.FC<DriveConfirmModalProps> = ({
  spec,
  busy,
  onConfirm,
  onCancel,
}) => {
  if (!spec) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`p-5 flex items-center justify-between ${
            spec.isDestructive ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {spec.isDestructive ? (
              <ShieldAlert className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
            )}
            <h3 id="drive-confirm-title" className="text-base font-bold font-display">
              {spec.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="確認ダイアログを閉じる"
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-900 leading-relaxed">{spec.message}</p>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="text-slate-600 font-semibold">対象ファイル</div>
            <div className="font-bold text-slate-950 break-all">{spec.targetFile.name}</div>
            {spec.nextName && (
              <div className="pt-1 text-indigo-700 font-semibold break-all">
                変更後: {spec.nextName}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 ${
              spec.isDestructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {spec.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
