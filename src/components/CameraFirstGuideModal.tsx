import React, { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';

const HIDE_KEY = 'assie_camera_first_guide_hidden_v1';

/**
 * アプリ初回表示時の日本語説明モーダル。
 * 英語の「Camera access request」が出ても意味が分かるよう先に案内する。
 * カメラ許可済み、または「次回から表示しない」選択済みなら出さない。
 */
export const CameraFirstGuideModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hideNextTime, setHideNextTime] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;
    const onPermissionChange = () => {
      if (permissionStatus?.state === 'granted') setIsOpen(false);
    };

    void (async () => {
      try {
        if (localStorage.getItem(HIDE_KEY) === '1') return;
      } catch {
        // 保存できない環境でも案内は出す
      }
      try {
        permissionStatus =
          (await navigator.permissions?.query({ name: 'camera' as PermissionName })) ?? null;
        if (cancelled) return;
        if (permissionStatus?.state === 'granted') return;
        permissionStatus?.addEventListener?.('change', onPermissionChange);
      } catch {
        // 判定できない環境では案内を出す
      }
      if (!cancelled) setIsOpen(true);
    })();

    return () => {
      cancelled = true;
      permissionStatus?.removeEventListener?.('change', onPermissionChange);
    };
  }, []);

  if (!isOpen) return null;

  const handleClose = () => {
    if (hideNextTime) {
      try {
        localStorage.setItem(HIDE_KEY, '1');
      } catch {
        // 保存できなくても閉じる
      }
    }
    setIsOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="カメラの許可について"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Camera className="w-4 h-4 text-emerald-600" />
            カメラの許可について
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="閉じる"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          英語で「<strong>Camera access request</strong>」と出たら、<br />カメラを使ってよいか聞いています。
        </p>
        <ul className="text-sm leading-relaxed space-y-1.5">
          <li className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
            <strong className="text-emerald-800">Allow Camera access</strong>
            <span className="text-slate-700"> ＝ カメラ許可（使うならこちら）</span>
          </li>
          <li className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
            <strong className="text-slate-800">Disallow</strong>
            <span className="text-slate-700"> ＝ 許可しない（カメラは使えません）</span>
          </li>
        </ul>
        <p className="text-sm text-slate-700 leading-relaxed">
          カメラを使うときは「<strong>Allow Camera access</strong>」を<br />押してください。一度許可すると、次からは自動で使えます。
        </p>

        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hideNextTime}
            onChange={(e) => setHideNextTime(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
          次回から表示しない
        </label>

        <button
          type="button"
          onClick={handleClose}
          className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
        >
          閉じる
        </button>
      </div>
    </div>
  );
};
