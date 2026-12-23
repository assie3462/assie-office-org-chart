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
  FolderOpen,
  Monitor,
  Share,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_VERSION,
  PLATFORM_SPECS,
  buildCapacitorConfigJson,
  buildElectronBuilderJson,
  buildElectronMainCjs,
  buildPackagingConfigFiles,
  buildWindowsCmdLauncher,
  buildWindowsGAppsBundleFiles,
  buildWindowsGAppsScript,
  getPWAInstallGuidance,
  type PlatformTargetId,
} from '../lib/pwaHelpers';

interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

interface SaveFeedback {
  type: 'success' | 'info' | 'error';
  message: string;
}

const EASY_STEPS: Record<PlatformTargetId, string[]> = {
  windows: [
    'Microsoft Edge または Chrome でこのアプリを開きます。',
    'アドレスバー右端の「アプリをインストール」アイコンを押します（または下の .cmd ランチャーを保存して開くだけ）。',
    'デスクトップにアイコンが追加され、専用ウィンドウで起動します。',
  ],
  macos: [
    'Safari または Chrome でこのアプリを開きます。',
    'Safari は「共有」→「Dock に追加」、Chrome はアドレスバー右端のインストールアイコンを押します。',
    'Dock / Launchpad からワンクリックで起動できます。',
  ],
  linux: [
    'Chrome または Edge でこのアプリを開きます。',
    'アドレスバー右端のインストールアイコンを押します。',
    'アプリメニューから独立ウィンドウで起動できます。',
  ],
  android: [
    'Chrome でこのアプリを開きます。',
    '右上の「⋮」メニュー →「アプリをインストール」（または「ホーム画面に追加」）を押します。',
    'ホーム画面のアイコンから全画面アプリとして起動できます（コマンド不要）。',
  ],
  ios: [
    'Safari でこのアプリを開きます。',
    '画面下の「共有」ボタン（□↑）→「ホーム画面に追加」を押します。',
    'ホーム画面のアイコンから全画面アプリとして起動できます（コマンド不要）。',
  ],
};

function getDeveloperCommand(platform: PlatformTargetId): string {
  switch (platform) {
    case 'android':
      return [
        '# 1. プロジェクトフォルダへ移動（System32では実行不可）',
        'cd <office-org-chartのフォルダ>',
        '',
        '# 2. 依存関係とビルドを実行',
        'npm install && npm run build',
        '',
        '# 3. Capacitor（Android用）を追加して同期・起動',
        'npm install -D @capacitor/cli @capacitor/android',
        'npm install @capacitor/core',
        'npx cap add android',
        'npx cap sync android',
        'npx cap open android',
      ].join('\n');
    case 'ios':
      return [
        '# 1. プロジェクトフォルダへ移動（Mac / Xcode が必要）',
        'cd <office-org-chartのフォルダ>',
        '',
        '# 2. 依存関係とビルドを実行',
        'npm install && npm run build',
        '',
        '# 3. Capacitor（iOS用）を追加して同期・起動',
        'npm install -D @capacitor/cli @capacitor/ios',
        'npm install @capacitor/core',
        'npx cap add ios',
        'npx cap sync ios',
        'npx cap open ios',
      ].join('\n');
    case 'windows':
      return [
        '# 1. プロジェクトフォルダへ移動（System32では実行不可）',
        'cd <office-org-chartのフォルダ>',
        '',
        '# 2. ビルドして Windows アプリ (.exe) を作成',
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
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformTargetId>(
    isIOS ? 'ios' : 'windows'
  );
  const [showDevSection, setShowDevSection] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback | null>(null);
  const [isSavingDir, setIsSavingDir] = useState(false);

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

  const activeSpec =
    PLATFORM_SPECS.find((p) => p.id === selectedPlatform) || PLATFORM_SPECS[0];

  const isEmbedded = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const installGuidance = getPWAInstallGuidance({
    isInstallable,
    isIOS,
    isEmbedded,
  });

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
      setSaveFeedback({
        type: 'info',
        message: 'コマンドをコピーできませんでした。表示されているテキストを手動で選択してコピーしてください。',
      });
    }
  };

  const handleDownloadWindowsScript = () => {
    const filename = `setup-G-APPs-tools-${APP_VERSION}.ps1`;
    triggerDownload(filename, buildWindowsGAppsScript(getAppOrigin()));
    setSaveFeedback({
      type: 'success',
      message: `${filename} を保存しました。右クリック →「PowerShell で実行」すると G:\\APPs\\tools に配置されます。`,
    });
  };

  const handleDownloadWindowsCmd = () => {
    const filename = `Office-Org-Chart-${APP_VERSION}.cmd`;
    triggerDownload(filename, buildWindowsCmdLauncher(getAppOrigin()));
    setSaveFeedback({
      type: 'success',
      message: `${filename} を保存しました。ダブルクリックするだけで専用アプリとして起動します。`,
    });
  };

  const handleDownloadPackagingFile = (
    filename: 'electron-builder.json' | 'electron-main.cjs' | 'capacitor.config.json'
  ) => {
    const content =
      filename === 'electron-builder.json'
        ? buildElectronBuilderJson()
        : filename === 'electron-main.cjs'
          ? buildElectronMainCjs(getAppOrigin())
          : buildCapacitorConfigJson();
    triggerDownload(filename, content);
    setSaveFeedback({
      type: 'success',
      message: `${filename} を保存しました。プロジェクトの packaging/ フォルダへ配置してください。`,
    });
  };

  const handleSaveToPickedFolder = async () => {
    const pickerWin = window as DirectoryPickerWindow;
    if (typeof pickerWin.showDirectoryPicker !== 'function') {
      setSaveFeedback({
        type: 'info',
        message: 'このブラウザはフォルダ直接選択に対応していません。「起動ランチャー (.cmd)」ボタンから保存してください。',
      });
      return;
    }

    setIsSavingDir(true);
    try {
      const rootDir = await pickerWin.showDirectoryPicker({ mode: 'readwrite' });
      const packagingDir = await rootDir.getDirectoryHandle('packaging', { create: true });
      const files = buildWindowsGAppsBundleFiles(getAppOrigin());
      const pkgFiles = buildPackagingConfigFiles(getAppOrigin());

      for (const file of files) {
        const fileHandle = await rootDir.getFileHandle(file.filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(file.content);
        await writable.close();
      }

      for (const pkgFile of pkgFiles) {
        const fileHandle = await packagingDir.getFileHandle(pkgFile.filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(pkgFile.content);
        await writable.close();
      }

      setSaveFeedback({
        type: 'success',
        message: `「${rootDir.name}」フォルダへ起動ファイル群と packaging/ を保存しました。`,
      });
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setSaveFeedback({ type: 'info', message: 'フォルダ選択をキャンセルしました。' });
      } else {
        setSaveFeedback({
          type: 'info',
          message: 'プレビュー枠内ではフォルダ直接選択が制限されています。「別タブで開く」か「起動ランチャー (.cmd)」をお使いください。',
        });
      }
    } finally {
      setIsSavingDir(false);
    }
  };

  const isDesktopTarget =
    selectedPlatform === 'windows' ||
    selectedPlatform === 'macos' ||
    selectedPlatform === 'linux';

  const devCommand = getDeveloperCommand(selectedPlatform);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSaveFeedback(null);
          setCopiedCmd(false);
          setShowGuideModal(true);
        }}
        aria-label="アプリ化・各OS版導入"
        className="min-h-[36px] sm:min-h-[32px] flex items-center gap-1 px-2.5 rounded-lg bg-emerald-600 text-white font-semibold text-[11px] hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-slate-900 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="pwa-guide-title" className="text-sm sm:text-base font-bold font-display text-white truncate">
                    アプリ化ガイド
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    スマホ・PCですぐ使えます（コマンド不要）
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="閉じる"
                className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center text-slate-300 hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Top Quick Action */}
              {isInstallable ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-emerald-950">おすすめ：今すぐアプリ追加</div>
                    <p className="text-[11px] text-emerald-800 leading-relaxed">
                      ボタンを押すだけでホーム画面・デスクトップに追加されます。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowGuideModal(false);
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    今すぐ追加
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-indigo-950">{installGuidance.title}</div>
                    <p className="text-[11px] text-indigo-900 leading-relaxed">
                      {installGuidance.description}
                    </p>
                  </div>
                  {installGuidance.showPopoutLink && (
                    <a
                      href={getAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      別タブで開く
                    </a>
                  )}
                </div>
              )}

              {/* OS Tabs */}
              <div className="grid grid-cols-5 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                {PLATFORM_SPECS.map((spec) => {
                  const active = selectedPlatform === spec.id;
                  const shortLabel = spec.id === 'ios' ? 'iOS' : spec.label;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlatform(spec.id);
                        setSaveFeedback(null);
                        setCopiedCmd(false);
                      }}
                      className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {spec.id === 'windows' && <Monitor className="w-3.5 h-3.5 shrink-0" />}
                      {(spec.id === 'macos' || spec.id === 'ios') && <Apple className="w-3.5 h-3.5 shrink-0" />}
                      {spec.id === 'linux' && <Terminal className="w-3.5 h-3.5 shrink-0" />}
                      {spec.id === 'android' && <Smartphone className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">{shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Section 0: Direct Instant Downloads */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    今すぐダウンロード（ビルド済みファイル）
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    即保存可
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href="/downloads/Office-Org-Chart-v0.12.cmd"
                    download="Office-Org-Chart-v0.12.cmd"
                    className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    Windows 起動アプリ (.cmd)
                  </a>
                  <a
                    href="/downloads/office-org-chart-web-v0.12.tar.gz"
                    download="office-org-chart-web-v0.12.tar.gz"
                    className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    Web 配布パック (.tar.gz)
                  </a>
                  <a
                    href="/downloads/setup-windows-v0.12.ps1"
                    download="setup-windows-v0.12.ps1"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <FileDown className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                    Windows 自動配置 (.ps1)
                  </a>
                  <a
                    href="/downloads/office-org-chart-packaging-v0.12.tar.gz"
                    download="office-org-chart-packaging-v0.12.tar.gz"
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <FileDown className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                    全OSビルド設定パック
                  </a>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    <strong>.exe / .dmg / .AppImage / .apk</strong> は GitHub Actions（<code className="font-mono">build-apps.yml</code>）でクラウド自動生成できます。同期後に <strong>Run workflow</strong> を押してください。
                  </p>
                  <a
                    href="https://github.com/assie3462/office-org-chart/actions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Actions を開く
                  </a>
                </div>
              </div>

              {/* Section 1: Easy Steps (Recommended) */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    ① かんたん導入（{activeSpec.label}・コマンド不要）
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    おすすめ
                  </span>
                </div>

                <ol className="space-y-2">
                  {EASY_STEPS[selectedPlatform].map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-900 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                {selectedPlatform === 'ios' && (
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 flex items-center gap-2">
                    <Share className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Safari 以外のブラウザでは「ホーム画面に追加」が出ないことがあります。</span>
                  </div>
                )}

                {selectedPlatform === 'windows' && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Windows 用クイック起動ファイル（G:\APPs\tools 対応）
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadWindowsCmd}
                        className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5 shrink-0" />
                        起動ランチャー (.cmd)
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadWindowsScript}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5 shrink-0" />
                        自動配置 (.ps1)
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isSavingDir}
                      onClick={handleSaveToPickedFolder}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      {isSavingDir ? '保存中...' : 'フォルダを選んで一括保存（G:\\APPs\\tools）'}
                    </button>
                  </div>
                )}
              </div>

              {/* Section 2: Developer Native Build (Collapsible) */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <button
                  type="button"
                  onClick={() => setShowDevSection((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100 cursor-pointer"
                >
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      ② 開発者向け：ローカルで直接ビルドする場合
                    </span>
                    <span className="text-[10px] text-slate-500">
                      PowerShell / ターミナルでパッケージ化したい場合のみ
                    </span>
                  </div>
                  {showDevSection ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {showDevSection && (
                  <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-200">
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>C:\Windows\System32</strong> では実行できません（エラーになります）。必ず先にプロジェクトフォルダ（<code className="font-mono">office-org-chart</code>）へ移動してから実行してください。
                      </span>
                    </div>

                    <div className="relative">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold text-slate-500">
                          {activeSpec.label} 用コマンド手順
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyCommand}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
                        >
                          {copiedCmd ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              コピー済
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              コピー
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-950 border border-slate-300 text-emerald-400 text-[11px] leading-relaxed font-mono overflow-x-auto whitespace-pre">
                        {devCommand}
                      </pre>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isDesktopTarget ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadPackagingFile('electron-builder.json')}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                            electron-builder.json
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPackagingFile('electron-main.cjs')}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                            electron-main.cjs
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadPackagingFile('capacitor.config.json')}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                          capacitor.config.json
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {saveFeedback && (
                <div
                  role="status"
                  className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                    saveFeedback.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border border-amber-200 text-amber-800'
                  }`}
                >
                  {saveFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span>{saveFeedback.message}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[10px] text-slate-500">Office Org Chart {APP_VERSION}</span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-900 text-xs font-semibold hover:bg-slate-300 cursor-pointer"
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
