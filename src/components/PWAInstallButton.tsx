import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Share,
  X,
  Monitor,
  Apple,
  Terminal,
  FileDown,
  Info,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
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

export const PWAInstallButton: React.FC = () => {
  const { isInstalled, isInstallable, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformTargetId>(
    isIOS ? 'ios' : 'windows'
  );
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback | null>(null);
  const [isSavingDir, setIsSavingDir] = useState(false);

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

  const handleDownloadWindowsScript = () => {
    const filename = `setup-G-APPs-tools-${APP_VERSION}.ps1`;
    triggerDownload(filename, buildWindowsGAppsScript(getAppOrigin()));
    setSaveFeedback({
      type: 'success',
      message: `${filename} をダウンロードしました。保存先で右クリック「PowerShell で実行」すると G:\\APPs\\tools に配置されます。`,
    });
  };

  const handleDownloadWindowsCmd = () => {
    const filename = `Office-Org-Chart-${APP_VERSION}.cmd`;
    triggerDownload(filename, buildWindowsCmdLauncher(getAppOrigin()));
    setSaveFeedback({
      type: 'success',
      message: `${filename} を保存しました。G:\\APPs\\tools へ置いてダブルクリックするだけで専用アプリウィンドウで起動します。`,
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
      message: `${filename} をダウンロードしました。プロジェクト直下の packaging/${filename} として配置するとビルドコマンドをそのまま実行できます。`,
    });
  };

  const handleSaveToPickedFolder = async () => {
    const pickerWin = window as DirectoryPickerWindow;
    if (typeof pickerWin.showDirectoryPicker !== 'function') {
      setSaveFeedback({
        type: 'info',
        message:
          'このブラウザはフォルダ直接選択に対応していません。右の「起動ランチャー (.cmd) を保存」から G:\\APPs\\tools を保存先として指定してください。',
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
        message: `選択フォルダ「${rootDir.name}」直下へ起動ファイル群（.cmd / .ps1 / README）と packaging\\（electron-builder.json 等）を保存しました。`,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setSaveFeedback({
          type: 'info',
          message: 'フォルダ選択がキャンセルされました。',
        });
      } else {
        setSaveFeedback({
          type: 'info',
          message:
            '埋め込みプレビュー内ではブラウザのセキュリティ制限によりフォルダ直接選択がブロックされます。下の「起動ランチャー (.cmd) を保存」や各設定ファイルのダウンロードから G:\\APPs\\tools へ保存いただくか、別タブで開いて実行してください。',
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

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSaveFeedback(null);
          setShowGuideModal(true);
        }}
        aria-label="アプリ化・各OS版導入"
        className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors shadow-sm shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">アプリ化</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <h3 id="pwa-guide-title" className="text-base font-bold font-display">
                    Office Org Chart アプリ化・マルチプラットフォーム導入 ({APP_VERSION})
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Windows (G:\APPs\tools) / macOS / Linux / Android / iOS 対応
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="インストール案内を閉じる"
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Native PWA Install Action or Embedded / Browser Guidance */}
              {isInstallable ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-950">
                      {installGuidance.title}
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      {installGuidance.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowGuideModal(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    今すぐインストール
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-indigo-950">
                      {installGuidance.title}
                    </div>
                    <p className="text-xs text-indigo-900 mt-0.5 leading-relaxed">
                      {installGuidance.description}
                    </p>
                  </div>
                  {installGuidance.showPopoutLink && (
                    <a
                      href={getAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 inline-flex items-center gap-1.5 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      別タブで開く
                    </a>
                  )}
                </div>
              )}

              {/* OS Selector Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl">
                {PLATFORM_SPECS.map((spec) => (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlatform(spec.id);
                      setSaveFeedback(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      selectedPlatform === spec.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {spec.id === 'windows' && <Monitor className="w-3.5 h-3.5" />}
                    {(spec.id === 'macos' || spec.id === 'ios') && (
                      <Apple className="w-3.5 h-3.5" />
                    )}
                    {spec.id === 'linux' && <Terminal className="w-3.5 h-3.5" />}
                    {spec.id === 'android' && <Smartphone className="w-3.5 h-3.5" />}
                    {spec.label}
                  </button>
                ))}
              </div>

              {/* Active OS Details */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[11px] font-bold text-indigo-700 uppercase">
                      {activeSpec.label} 版 ({activeSpec.version})
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 mt-0.5">
                      配置先 / 配布形態: <code className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-slate-200">{activeSpec.targetPathOrStore}</code>
                    </h4>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-900">
                  <div className="font-bold text-slate-950">1. Web / PWA としてすぐ使う方法</div>
                  <p className="text-slate-700 leading-relaxed">{activeSpec.pwaMethod}</p>
                  {selectedPlatform === 'ios' && (
                    <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 flex items-center gap-2">
                      <Share className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Safari の「共有」→「ホーム画面に追加」で独立アプリとして起動します。</span>
                    </div>
                  )}
                </div>

                {selectedPlatform === 'windows' && (
                  <div className="p-4 rounded-xl bg-white border border-indigo-200 space-y-3">
                    <div>
                      <div className="text-xs font-bold text-slate-950">
                        G:\APPs\tools へ保存 ({APP_VERSION})
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        フォルダを選んで一括保存するか、起動ランチャー（<code className="font-mono">.cmd</code>）／自動配置スクリプト（<code className="font-mono">.ps1</code>）を <code className="font-mono">G:\APPs\tools</code> へ保存してください。
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isSavingDir}
                        onClick={handleSaveToPickedFolder}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        {isSavingDir ? '保存中...' : 'G:\\APPs\\tools フォルダを選択して保存'}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadWindowsCmd}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        起動ランチャー (.cmd) を保存
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadWindowsScript}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-900 border border-slate-300 text-xs font-semibold hover:bg-slate-200 inline-flex items-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        自動配置 (.ps1) を取得
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-950">
                    2. ネイティブバイナリ生成設定・コマンド（<code className="font-mono">packaging/</code>）
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto">
                    {activeSpec.nativeBuildCommand}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {isDesktopTarget ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDownloadPackagingFile('electron-builder.json')}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5"
                        >
                          <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                          electron-builder.json を取得
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPackagingFile('electron-main.cjs')}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5"
                        >
                          <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                          electron-main.cjs を取得
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDownloadPackagingFile('capacitor.config.json')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5 text-indigo-600" />
                        capacitor.config.json を取得
                      </button>
                    )}
                  </div>

                  {saveFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                        saveFeedback.type === 'success'
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border border-amber-200 text-amber-900'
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

                  <p className="text-[11px] text-slate-600 flex items-start gap-1.5 pt-1">
                    <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      クラウド上のビルド環境からお客様のローカル環境や G:\APPs\tools ドライブへ自動書き込みすることはできないため、上記ボタンから設定ファイル（<code className="font-mono">electron-builder.json</code> 等）をローカルへ保存して各 OS 環境でコマンドを実行してください。
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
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
