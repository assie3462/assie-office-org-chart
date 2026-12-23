import React, { useState } from 'react';
import {
  Clapperboard,
  BookOpen,
  Sparkles,
  Loader2,
  Download,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Wand2,
  FileText,
  Users,
  Cloud,
  BriefcaseBusiness,
  Lock,
} from 'lucide-react';
import {
  buildVideoScenePrompt,
  SOURCE_KIND_LABELS,
  validateVideoGenerationInput,
  VIDEO_PRESETS,
  type VideoAspectRatio,
  type VideoResolution,
  type VideoSourceKind,
} from '../utils/videoPrompt';

interface VideoStudioPanelProps {
  onNavigateTab?: (tab: 'org-chart' | 'leads' | 'gates' | 'cloud') => void;
}

export const VideoStudioPanel: React.FC<VideoStudioPanelProps> = ({ onNavigateTab }) => {
  const [subView, setSubView] = useState<'generator' | 'manual'>('generator');
  const [sourceKind, setSourceKind] = useState<VideoSourceKind>('product');
  const [sourceText, setSourceText] = useState<string>(VIDEO_PRESETS[0].sourceText);
  const [visualStyle, setVisualStyle] = useState<string>(VIDEO_PRESETS[0].visualStyle);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [durationSec, setDurationSec] = useState<number>(10);
  const [resolution, setResolution] = useState<VideoResolution>('720p');

  const [scriptLoading, setScriptLoading] = useState(false);
  const [generatedStoryboard, setGeneratedStoryboard] = useState<string | null>(null);
  const [scriptError, setScriptError] = useState<string | null>(null);

  const [videoLoading, setVideoLoading] = useState(false);
  const [videoResultUrl, setVideoResultUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    mimeType: string;
    duration: string;
    aspectRatio: string;
    resolution: string;
  } | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const applyPreset = (presetId: string) => {
    const preset = VIDEO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSourceKind(preset.sourceKind);
    setSourceText(preset.sourceText);
    setVisualStyle(preset.visualStyle);
    setAspectRatio(preset.aspectRatio);
    setDurationSec(preset.durationSec);
    setVideoError(null);
    setScriptError(null);
  };

  const handleBuildStoryboard = async () => {
    const check = validateVideoGenerationInput({
      sourceText,
      sourceKind,
      aspectRatio,
      durationSec,
      resolution,
      visualStyle,
    });
    if (!check.valid) {
      setScriptError(check.error || '入力内容を確認してください。');
      return;
    }

    setScriptLoading(true);
    setScriptError(null);
    try {
      const res = await fetch('/api/video-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: check.cleanedText,
          sourceKind,
          aspectRatio,
          duration: check.normalizedDuration,
          visualStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '絵コンテ・動画プロンプトの生成に失敗しました。');
      }
      setGeneratedStoryboard(data.storyboard || '');
    } catch (err) {
      setScriptError(err instanceof Error ? err.message : '絵コンテ生成中にエラーが発生しました。');
    } finally {
      setScriptLoading(false);
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateVideoGenerationInput({
      sourceText,
      sourceKind,
      aspectRatio,
      durationSec,
      resolution,
      visualStyle,
    });
    if (!check.valid) {
      setVideoError(check.error || '入力内容を確認してください。');
      return;
    }

    setVideoLoading(true);
    setVideoError(null);
    try {
      const promptToSend = buildVideoScenePrompt({
        sourceText: check.cleanedText,
        sourceKind,
        aspectRatio,
        durationSec,
        resolution,
        visualStyle,
      });

      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToSend,
          aspectRatio,
          duration: check.normalizedDuration,
          resolution,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '動画の生成に失敗しました。');
      }

      if (!data.videoDataUrl) {
        throw new Error('生成結果から動画データを取得できませんでした。');
      }

      setVideoResultUrl(data.videoDataUrl);
      setVideoMeta({
        mimeType: data.mimeType || 'video/mp4',
        duration: data.duration || check.normalizedDuration,
        aspectRatio: data.aspectRatio || aspectRatio,
        resolution: data.resolution || resolution,
      });
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : '動画生成リクエストに失敗しました。');
    } finally {
      setVideoLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-bold">
            <Clapperboard className="w-3.5 h-3.5" />
            テキスト動画制作 &amp; 操作説明書
          </div>
          <h2 className="text-lg sm:text-xl font-bold font-display tracking-tight">
            ブログ・案内文から短尺動画を生成
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-snug">
            紹介記事・SNS台本・医療福祉向け案内文から短尺動画・絵コンテを作成できます。アプリ全体のまとめは右上の「仕様書」からも確認できます。
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800 p-1.5 rounded-xl border border-slate-700 shrink-0 self-start lg:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'generator'}
            onClick={() => setSubView('generator')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              subView === 'generator'
                ? 'bg-indigo-600 text-white border-emerald-400 shadow-xs'
                : 'border-transparent text-slate-300 hover:text-white hover:border-emerald-500'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            動画生成スタジオ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'manual'}
            onClick={() => setSubView('manual')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              subView === 'manual'
                ? 'bg-indigo-600 text-white border-emerald-400 shadow-xs'
                : 'border-transparent text-slate-300 hover:text-white hover:border-emerald-500'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            操作説明書（マニュアル）
          </button>
        </div>
      </div>

      {subView === 'generator' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Form */}
          <form
            onSubmit={handleGenerateVideo}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">1. 元テキストと映像条件の設定</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  プリセットを選ぶか、お手持ちの文章をそのまま貼り付けてください。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubView('manual')}
                className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5" />
                操作説明書を見る
              </button>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">サンプルテンプレート（ワンクリック読込）</span>
              <div className="flex flex-wrap gap-2">
                {VIDEO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 hover:border-emerald-500 hover:text-indigo-800 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Source kind & Aspect / Duration / Resolution */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="video-source-kind" className="block text-xs font-semibold text-slate-700 mb-1">
                  文章の種類
                </label>
                <select
                  id="video-source-kind"
                  value={sourceKind}
                  onChange={(e) => setSourceKind(e.target.value as VideoSourceKind)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  {(Object.keys(SOURCE_KIND_LABELS) as VideoSourceKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {SOURCE_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="video-aspect" className="block text-xs font-semibold text-slate-700 mb-1">
                  画面比率
                </label>
                <select
                  id="video-aspect"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="16:9">16:9（Web・横長）</option>
                  <option value="9:16">9:16（SNS・縦長）</option>
                </select>
              </div>

              <div>
                <label htmlFor="video-duration" className="block text-xs font-semibold text-slate-700 mb-1">
                  動画の長さ（秒）
                </label>
                <select
                  id="video-duration"
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs tabular-nums"
                >
                  {[5, 8, 10, 12, 15].map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}秒
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="video-resolution" className="block text-xs font-semibold text-slate-700 mb-1">
                  解像度
                </label>
                <select
                  id="video-resolution"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as VideoResolution)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="360p">360p（軽量）</option>
                  <option value="720p">720p（標準HD）</option>
                  <option value="1080p">1080p（高画質）</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="video-source-text" className="block text-xs font-semibold text-slate-700 mb-1">
                元テキスト（ブログ記事・台本・商品/サービス説明）*
              </label>
              <textarea
                id="video-source-text"
                rows={5}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="例：ブログ記事の抜粋、紹介動画のナレーション台本、医療・福祉サイト制作サービスの説明文..."
                className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="video-visual-style" className="block text-xs font-semibold text-slate-700 mb-1">
                映像テイスト・雰囲気（任意）
              </label>
              <input
                id="video-visual-style"
                type="text"
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value)}
                placeholder="例：清潔感のある自然光、安心感のあるクリニック、シネマティック"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            {/* Paid model notice */}
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <p className="font-semibold">二段の鍵・有料APIモデルに関するご注意</p>
                <p className="mt-0.5 text-amber-800 leading-relaxed">
                  AI絵コンテ構成案の作成は通常キー（無料枠対象）で動作しますが、実動画ファイルの生成（<code className="font-mono">gemini-omni-1.2-flash</code>）は有料APIキーが設定されている場合のみ実行されます。外部公開・営業送信前は「社長Go」の承認を行ってください。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={scriptLoading || videoLoading}
                onClick={handleBuildStoryboard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
              >
                {scriptLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                ) : (
                  <Wand2 className="w-4 h-4 text-indigo-600" />
                )}
                {scriptLoading ? '絵コンテ作成中...' : '先にAI絵コンテ・構成案を作成'}
              </button>

              <button
                type="submit"
                disabled={videoLoading || scriptLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 shadow-sm"
              >
                {videoLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-300" />
                    <span>動画を生成中（最大数分）...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>テキストから短尺動画を生成</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right: Output & Storyboard */}
          <div className="lg:col-span-5 space-y-5">
            {/* Video Preview Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">2. 生成動画プレビュー</h3>
                {videoMeta && (
                  <span className="text-[11px] font-mono text-slate-600">
                    {videoMeta.aspectRatio} · {videoMeta.duration} · {videoMeta.resolution}
                  </span>
                )}
              </div>

              {videoError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">動画生成を実行できませんでした</p>
                    <p className="leading-relaxed">{videoError}</p>
                  </div>
                </div>
              )}

              {videoLoading ? (
                <div className="aspect-video rounded-xl bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                  <div className="text-xs font-semibold">映像クリップをレンダリングしています...</div>
                  <p className="text-[11px] text-slate-400">処理には1〜3分ほどかかる場合があります。</p>
                </div>
              ) : videoResultUrl ? (
                <div className="space-y-3">
                  <video
                    src={videoResultUrl}
                    controls
                    playsInline
                    className="w-full rounded-xl bg-black border border-slate-200 max-h-80"
                  />
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      生成完了
                    </span>
                    <a
                      href={videoResultUrl}
                      download={`assie-video-${Date.now()}.mp4`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:border-emerald-500"
                    >
                      <Download className="w-3.5 h-3.5" />
                      MP4をダウンロード
                    </a>
                  </div>
                </div>
              ) : (
                <div className="aspect-video rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Clapperboard className="w-8 h-8 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">ここに生成された動画が表示されます</p>
                  <p className="text-[11px] text-slate-500">
                    左側のフォームにテキストを入力し、「テキストから短尺動画を生成」を押してください。
                  </p>
                </div>
              )}
            </div>

            {/* Storyboard Output Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                3. AI絵コンテ・構成案（Chloe / Jenny 連携メモ）
              </h3>

              {scriptError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  {scriptError}
                </div>
              )}

              {generatedStoryboard ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                  {generatedStoryboard}
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  「先にAI絵コンテ・構成案を作成」を押すと、入力テキストを元にカット割り・テロップ案・ナレーション要約を日本語で整理します。
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Comprehensive Japanese Operation Manual (操作説明書) */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold font-display text-slate-900">
                  Office Org Chart 操作説明書（［ assie ，Productions - Fukuoka ．］公式マニュアル）
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  初めてご利用になる担当者様向けに、テキスト動画生成および組織図・案件台帳・クラウド権限管理の基本操作をまとめています。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubView('generator')}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 self-start sm:self-auto"
              >
                動画生成スタジオへ戻る
              </button>
            </div>

            {/* Section 1: Video Generation Steps */}
            <section className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clapperboard className="w-4 h-4 text-indigo-600" />
                1. テキストから短尺動画を生成する手順
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-indigo-700">STEP 1：文章・条件を選ぶ</div>
                  <p className="text-slate-600 leading-relaxed">
                    ブログ記事・台本・サービス説明のいずれかを選択し、本文を入力します（プリセット読込も利用できます）。Web掲載用は「16:9」、SNS縦型ショートは「9:16」がおすすめです。
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-indigo-700">STEP 2：絵コンテ確認（任意）</div>
                  <p className="text-slate-600 leading-relaxed">
                    「先にAI絵コンテ・構成案を作成」を押すと、カット割りやテロップ構成案を事前に確認できます。この工程は標準キーで動作します。
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-indigo-700">STEP 3：動画生成・保存</div>
                  <p className="text-slate-600 leading-relaxed">
                    「テキストから短尺動画を生成」を押すと MP4 クリップを生成します。プレビュー再生後、「MP4をダウンロード」で保存できます（※実動画生成には有料APIキーが必要です）。
                  </p>
                </div>
              </div>
            </section>

            {/* Section 2: Core Modules Guide */}
            <section className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                2. 主な機能タブの操作ガイド（詳細はヘッダー右「仕様書」を参照）
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">組織図・稼働モニター（Manus稼働中）</span>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('org-chart')}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        開く →
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    社長 あっしぃ ,・Jennifer・Muse,・Neon・Manus（稼働中）ら11名と支援関係（Ashi-ne ，支援：ジェニー／Reed_Mow ，支援：さかなクン）を確認できます。
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <BriefcaseBusiness className="w-3.5 h-3.5 text-indigo-600" />
                      Web案件（目標 月20万円）
                    </span>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('leads')}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        開く →
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    website 未存在の医療・福祉団体の開拓台帳です。CSV入出力、見積雛形、Jenny・Reed_Mow,・Chloe による文面下書き生成が使えます。
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                      クラウド・権限管理（社内専用・無料範囲）
                    </span>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('cloud')}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        開く →
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Firebase Spark無料範囲で運用します。新規登録は閲覧者で開始し、書類添付・出退勤・経費精算・決算下書きはロール権限と自己承認禁止ルールで保護されます。
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      二段の鍵（総司令Go ／ 社長Go）
                    </span>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('gates')}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        開く →
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    課金・コード反映は総司令Go、営業メール・動画・Web外部公開は社長Goが必須です。要配慮個人情報・顔画像・書類原本は保存しません。
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
