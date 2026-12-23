import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Apple,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Monitor,
  Share,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_VERSION,
  buildCapacitorConfigJson,
  buildElectronBuilderJson,
  buildElectronMainCjs,
  buildWindowsGAppsScript,
  type PlatformTargetId,
} from '../lib/pwaHelpers';

interface SaveFeedback {
  type: 'success' | 'info';
  message: string;
}

const BEGINNER_PLATFORMS: Array<{
  id: PlatformTargetId;
  label: string;
  shortLabel: string;
  headline: string;
  steps: Array<{ title: string; detail: string }>;
  tip?: string;
}> = [
  {
    id: 'ios',
    label: 'iPhone / iPad',
    shortLabel: 'iPhone',
    headline: 'Safari から 10 秒でホーム画面に追加できます',
    steps: [
      { title: 'Safari でこのページを開く', detail: '青い方位磁針アイコンの「Safari」を使ってください。' },
      { title: '下の「共有」ボタンを押す', detail: '四角から上矢印が出ているマーク（□↑）です。' },
      { title: '「ホーム画面に追加」→「追加」', detail: 'ホーム画面にアイコンが並び、アプリのように開けます。' },
    ],
    tip: 'LINE や他のアプリの中から開いた場合は、まず Safari で開き直してください。',
  },
  {
    id: 'android',
    label: 'Android スマホ',
    shortLabel: 'Android',
    headline: 'Chrome から 10 秒でホーム画面に追加できます',
    steps: [
      { title: 'Chrome でこのページを開く', detail: 'いつもの丸い「Chrome」アプリで開いてください。' },
      { title: '右上の「⋮」（縦3つ点）を押す', detail: 'メニュー画面が開きます。' },
      { title: '「アプリをインストール」を押す', detail: 'ホーム画面にアイコンが追加されます（見つからない場合は「ホーム画面に追加」）。' },
    ],
    tip: '難しい操作やパスワード入力はいりません。',
  },
  {
    id: 'windows',
    label: 'Windows パソコン',
    shortLabel: 'Windows',
    headline: 'いちばん簡単な方法は、下のボタンを押すだけです',
    steps: [
      { title: '下の「起動ファイルをダウンロード」を押す', detail: '小さなファイルがパソコンに保存されます。' },
      { title: '保存したファイルをダブルクリック', detail: '専用のアプリ画面で大きく開きます。' },
      { title: 'よく使うならデスクトップに置く', detail: '次回からアイコンを押すだけですぐ開けます。' },
    ],
    tip: 'Edge や Chrome のアドレスバー右端にあるインストールアイコンからも追加できます。',
  },
  {
    id: 'macos',
    label: 'Mac パソコン',
    shortLabel: 'Mac',
    headline: 'Safari や Chrome からすぐ Dock に追加できます',
    steps: [
      { title: 'Safari（または Chrome）で開く', detail: 'いつも使っているブラウザでそのまま使えます。' },
      { title: '「共有」→「Dock に追加」を押す', detail: 'Chrome の場合はアドレスバー右端のアイコンを押します。' },
      { title: '「追加」を押したら完了', detail: '下の Dock からワンクリックで開けます。' },
    ],
  },
  {
    id: 'linux',
    label: 'Linux パソコン',
    shortLabel: 'Linux',
    headline: 'Chrome / Edge の画面右端から追加できます',
    steps: [
      { title: 'Chrome または Edge で開く', detail: 'アドレスバーの右側を見てください。' },
      { title: 'インストールアイコンを押す', detail: '確認画面が出るので「インストール」を選びます。' },
      { title: 'アプリ一覧から起動', detail: '独立したウィンドウで使えます。' },
    ],
  },
];

function detectInitialPlatform(isIOS: boolean): PlatformTargetId {
  if (isIOS) return 'ios';
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}

function getDeveloperCommand(platform: PlatformTargetId): string {
  switch (platform) {
    case 'android':
      return [
        'cd <office-org-chartのフォルダ>',
        'npm install && npm run build',
        'npm install -D @capacitor/cli @capacitor/android',
        'npm install @capacitor/core',
        'npx cap add android && npx cap sync android && npx cap open android',
      ].join('\n');
    case 'ios':
      return [
        'cd <office-org-chartのフォルダ>',
        'npm install && npm run build',
        'npm install -D @capacitor/cli @capacitor/ios',
        'npm install @capacitor/core',
        'npx cap add ios && npx cap sync ios && npx cap open ios',
      ].join('\n');
    case 'windows':
      return [
        'cd <office-org-chartのフォルダ>',
        'npm install && npm run build',
        'npx electron-builder --config packaging/electron-builder.json --win',
      ].join('\n');
    case 'macos':
      return [
        'cd <office-org-chartのフォルダ>',
        'npm install && npm run build',
        'npx electron-builder --config packaging/electron-builder.json --mac',
      ].join('\n');
    case 'linux':
      return [
        'cd <office-org-chartのフォルダ>',
        'npm install && npm run build',
        'npx electron-builder --config packaging/electron-builder.json --linux',
      ].join('\n');
  }
}

export const PWAInstallButton: React.FC = () => {
  const { isInstalled, isInstallable, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformTargetId>(() =>
    detectInitialPlatform(isIOS)
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [feedback, setFeedback] = useState<SaveFeedback | null>(null);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (isInstalled) {
    return null;
  }

  const activePlatform =
    BEGINNER_PLATFORMS.find((p) => p.id === selectedPlatform) || BEGINNER_PLATFORMS[0];

  const isEmbedded = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const getAppUrl = () =>
    typeof window !== 'undefined' ? window.location.href : 'https://www.fukuoka.website/';

  const getAppOrigin = () =>
    typeof window !== 'undefined' ? window.location.origin : 'https://www.fukuoka.website';

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(getDeveloperCommand(selectedPlatform));
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setFeedback({ type: 'info', message: 'コピーできませんでした。文字を選んでコピーしてください。' });
    }
  };

  const isDesktopTarget =
    selectedPlatform === 'windows' ||
    selectedPlatform === 'macos' ||
    selectedPlatform === 'linux';

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelectedPlatform(detectInitialPlatform(isIOS));
          setFeedback(null);
          setCopiedCmd(false);
          setShowGuideModal(true);
        }}
        aria-label="アプリとして追加"
        className="min-h-[36px] sm:min-h-[32px] flex items-center gap-1 px-2.5 rounded-lg bg-emerald-600 text-white font-semibold text-[11px] hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">アプリ化</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-slate-900 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="pwa-guide-title" className="text-base font-bold font-display text-white">
                    アプリとして使う
                  </h3>
                  <p className="text-xs text-slate-400">
                    無料・むずかしい設定なしで追加できます
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="閉じる"
                className="w-9 h-9 rounded-lg border border-slate-300 flex items-center justify-center text-slate-300 hover:border-emerald-500 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Primary Action Banner when available */}
              {isInstallable ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="text-sm font-bold text-emerald-950">
                    この端末にそのまま追加できます
                  </div>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    下の緑のボタンを押すだけで、ホーム画面やデスクトップにアイコンが追加されます。
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowGuideModal(false);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:border-emerald-500 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    今すぐアプリを追加する
                  </button>
                </div>
              ) : isEmbedded ? (
                <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 space-y-3">
                  <div className="text-xs font-bold text-indigo-950">
                    まずは別タブで開いてください
                  </div>
                  <p className="text-xs text-indigo-900 leading-relaxed">
                    今の画面枠の中からはアプリを追加できません。下のボタンで別タブに開くと、そのまま追加できます。
                  </p>
                  <a
                    href={getAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    別タブで開く
                  </a>
                </div>
              ) : null}

              {/* Device Selector */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  使っている端末を選んでください
                </div>
                <div className="grid grid-cols-5 gap-1.5" role="tablist">
                  {BEGINNER_PLATFORMS.map((p) => {
                    const active = selectedPlatform === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedPlatform(p.id);
                          setFeedback(null);
                          setCopiedCmd(false);
                        }}
                        className={`py-2.5 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-500'
                        }`}
                      >
                        {p.id === 'windows' && <Monitor className="w-4 h-4 shrink-0" />}
                        {(p.id === 'macos' || p.id === 'ios') && <Apple className="w-4 h-4 shrink-0" />}
                        {p.id === 'linux' && <Terminal className="w-4 h-4 shrink-0" />}
                        {p.id === 'android' && <Smartphone className="w-4 h-4 shrink-0" />}
                        <span className="truncate max-w-full">{p.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Beginner Steps Card */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                <div>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {activePlatform.label} でのやり方
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                    {activePlatform.headline}
                  </h4>
                </div>

                <ol className="space-y-3">
                  {activePlatform.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 leading-snug">
                          {step.title}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {step.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>

                {selectedPlatform === 'ios' && (
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex items-center gap-2.5">
                    <Share className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>このマーク（共有）を押して「ホーム画面に追加」を探してください。</span>
                  </div>
                )}

                {selectedPlatform === 'windows' && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <a
                      href="/downloads/Office-Org-Chart-v0.12.cmd"
                      download="Office-Org-Chart-v0.12.cmd"
                      className="w-full py-3 px-4 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:border-emerald-500 inline-flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      起動ファイルをダウンロード（Windows）
                    </a>
                    <p className="text-[11px] text-slate-500 text-center">
                      開くだけで専用ウィンドウで起動します（インストール作業なし）
                    </p>
                  </div>
                )}

                {activePlatform.tip && (
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                    💡 {activePlatform.tip}
                  </div>
                )}
              </div>

              {/* Reassurance Note */}
              <div className="text-[11px] text-slate-500 text-center leading-relaxed px-2">
                データやログインはそのまま引き継がれます。<br />
                やめたいときは、他のアプリと同じようにアイコンを削除するだけです。
              </div>

              {feedback && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{feedback.message}</span>
                </div>
              )}

              {/* Advanced Section (Collapsed by Default) */}
              <div className="pt-1 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full py-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <span>詳しい方向け（配布ファイル・自動ビルド設定）</span>
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                {showAdvanced && (
                  <div className="mt-2 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <a
                        href="/downloads/office-org-chart-web-v0.12.tar.gz"
                        download="office-org-chart-web-v0.12.tar.gz"
                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-600" />
                        Web 配布パック
                      </a>
                      <a
                        href="/downloads/office-org-chart-packaging-v0.12.tar.gz"
                        download="office-org-chart-packaging-v0.12.tar.gz"
                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                        全OSビルド設定一式
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          triggerDownload(`setup-windows-${APP_VERSION}.ps1`, buildWindowsGAppsScript(getAppOrigin()));
                          setFeedback({ type: 'success', message: 'Windows 自動配置スクリプトを保存しました。' });
                        }}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Windows 配置 (.ps1)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const fn = isDesktopTarget ? 'electron-builder.json' : 'capacitor.config.json';
                          const content = isDesktopTarget ? buildElectronBuilderJson() : buildCapacitorConfigJson();
                          triggerDownload(fn, content);
                          setFeedback({ type: 'success', message: `${fn} を保存しました。` });
                        }}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        {isDesktopTarget ? 'electron-builder.json' : 'capacitor.config.json'}
                      </button>
                    </div>

                    {isDesktopTarget && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerDownload('electron-main.cjs', buildElectronMainCjs(getAppOrigin()));
                          setFeedback({ type: 'success', message: 'electron-main.cjs を保存しました。' });
                        }}
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold hover:border-emerald-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        electron-main.cjs を保存
                      </button>
                    )}

                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span>.exe / .dmg / .apk は GitHub Actions で自動作成可</span>
                      <a
                        href="https://github.com/assie3462/office-org-chart/actions"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-slate-900 text-white font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        開く
                      </a>
                    </div>

                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>コマンドは <code className="font-mono">C:\Windows\System32</code> ではなく、<code className="font-mono">office-org-chart</code> フォルダ内で実行してください。</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500">{activePlatform.label} 用コマンド</span>
                        <button
                          type="button"
                          onClick={handleCopyCommand}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-800 hover:border-emerald-500 cursor-pointer"
                        >
                          {copiedCmd ? <><Check className="w-3 h-3 text-emerald-600" />コピー済</> : <><Copy className="w-3 h-3" />コピー</>}
                        </button>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-300 text-emerald-400 text-[11px] leading-relaxed font-mono overflow-x-auto whitespace-pre">
                        {getDeveloperCommand(selectedPlatform)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-5 py-2 rounded-lg bg-slate-200 text-slate-900 text-xs font-bold hover:border-emerald-500 cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
