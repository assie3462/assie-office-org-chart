import React, { useEffect, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';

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
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100"><Camera className="w-4.5 h-4.5 text-emerald-700" /></span>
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

        <p className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-[15px] text-slate-800 leading-relaxed">
          英語で「<strong className="text-slate-900">Camera access request</strong>」と出たら、カメラを使ってよいか聞いています。
        </p>
        <ul className="text-sm leading-relaxed space-y-1.5">
          <li className="flex items-start gap-2 rounded-xl bg-emerald-50 border-2 border-emerald-300 px-3 py-2.5">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span><strong className="inline-block rounded-full bg-neutral-800 px-2.5 py-0.5 text-[15px] font-bold text-white">Allow Camera access</strong>
            <span className="text-slate-700"> ＝ カメラ許可（使うならこちら）</span></span>
          </li>
          <li className="flex items-start gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2.5">
            <X className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
            <span><strong className="inline-block rounded-full bg-black px-2.5 py-0.5 text-[15px] font-normal text-white">Disallow</strong>
            <span className="text-slate-600"> ＝ 許可しない（カメラは使えません）</span></span>
          </li>
        </ul>
        <p className="text-[15px] text-slate-800 leading-relaxed">
          ※ カメラを使うときは「<strong className="inline-block rounded-full bg-neutral-800 px-2.5 py-0.5 text-[15px] font-bold text-white">Allow Camera access</strong>」を押してください。一度許可すると、次からは自動で使えます。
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
