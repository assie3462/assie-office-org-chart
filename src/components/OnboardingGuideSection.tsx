import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface OnboardingChapter {
  id: number;
  badge: string;
  title: string;
  subtitle: string;
  narration: string;
  bullets: string[];
  concreteSteps: string[];
  highlightUi: string;
  accentHex: string;
  targetTab: 'monitor' | 'org-chart' | 'leads' | 'gates' | 'cloud';
  targetButtonLabel: string;
}

const ONBOARDING_CHAPTERS: OnboardingChapter[] = [
  {
    id: 1,
    badge: '第1章 / 全体像',
    title: 'Office Org Chart ってどんな場所？',
    subtitle: '入社初日は、まずこの3つの画面だけ覚えれば大丈夫です。',
    narration:
      'ようこそ、あしぃプロダクションズ福岡へ。このアプリは、会社のみんなの役割がわかる「組織図」と、お仕事の進み具合を見る「案件台帳」をひとつにまとめた場所です。',
    bullets: [
      '上のメニューから見たい画面をいつでも切り替えられます。',
      '最初は「稼働モニター」と「組織図」を見るだけで全体の流れがわかります。',
      'AIメンバーと人間のチームが、fukuoka.website を中心に協力して動いています。',
    ],
    concreteSteps: [
      '① 画面上部のメニューバーにある「稼働モニター」を押すと、今日の24時間シフトと進行中の案件数がすぐ見えます。',
      '② 隣にある「組織図」を押すと、社長「あっしぃ ,」をはじめ11名の担当カードが一覧で表示されます。',
      '③ わからない用語が出たら、右端の「仕様書を表示」ボタンか「Jennifer相談室」でいつでも確認できます。',
    ],
    highlightUi: '上部タブ：稼働モニター ／ 組織図 ／ Web案件・医療福祉',
    accentHex: '#10b981',
    targetTab: 'monitor',
    targetButtonLabel: '稼働モニターを見る',
  },
  {
    id: 2,
    badge: '第2章 / ログイン',
    title: 'ログインのしかたと最初の権限について',
    subtitle: '右上のボタンから、迷わず1分でログインできます。',
    narration:
      '右上の「ログイン」ボタンを押すと、Googleアカウント、またはメールアドレスで入れます。初めて登録した方は、まちがって大事なデータを消さないよう、最初は「閲覧者・無料プラン」からスタートします。',
    bullets: [
      'Googleアカウントでログインすると、確認メールの手間なくすぐ使えます。',
      'メール登録の場合は、届いた確認メールのリンクを押してから画面を更新してください。',
      '編集が必要になったら、管理者（あっしぃ ,）に「編集者」への変更をお願いできます。',
    ],
    concreteSteps: [
      '① 画面右上の「ログイン」ボタンを押して、認証画面を開きます。',
      '② 「Googleアカウントでログイン」を押すか、メールアドレスと6文字以上のパスワードを入れて「アカウントを作成」を押します。',
      '③ ログイン直後は安全のため「閲覧者 · 無料プラン」と表示されます。組織図を編集したい場合は管理者へ権限変更を依頼してください。',
    ],
    highlightUi: '右上「ログイン」ボタン → Googleまたはメールで認証',
    accentHex: '#6366f1',
    targetTab: 'cloud',
    targetButtonLabel: 'ログイン・権限画面を開く',
  },
  {
    id: 3,
    badge: '第3章 / 組織図',
    title: '組織図の見方と、クラウド保存・読込',
    subtitle: '誰が何の担当なのか、カードを押して確認できます。',
    narration:
      '「組織図」タブでは、社長のあっしぃを先頭に、司令塔のジェニファーや営業のリードモウなどが並んでいます。カードを押すと詳しい仕事内容が見られます。「編集者」以上の人はクラウドへ保存もできます。',
    bullets: [
      '検索ボックスに名前や「GPT」「営業」などを入れるとすぐ見つかります。',
      '「業務台帳一覧」ボタンを押すと、表形式でも見やすく確認できます。',
      '変更した内容は「クラウド保存」ボタンで安全にFirestoreへ残せます。',
    ],
    concreteSteps: [
      '① 画面のいちばん上にある「組織図」ボタンを押し、見たい人のカード（例：「Jennifer」や「Reed_Mow,」）を1回クリックします。',
      '② 詳細ウィンドウが開き、「主な担当業務」「使える権限」「報告先」をやさしい日本語で確認できます。',
      '③ 「編集者」または「管理者」の人は、右上の「クラウド保存」を押すとインターネット上の安全な保管場所（Firestore）に保存でき、「クラウド・権限」タブの「Firestoreから再読込」で最新データを取り出せます。',
    ],
    highlightUi: '「組織ツリー ／ 業務台帳一覧」切替 ＆「クラウド保存」',
    accentHex: '#0ea5e9',
    targetTab: 'org-chart',
    targetButtonLabel: '組織図を見てみる',
  },
  {
    id: 4,
    badge: '第4章 / 安全ルール',
    title: '大切なルール「二段の鍵」（社長Go・総司令Go）',
    subtitle: 'お客様への連絡やお金が関わる操作は、必ず確認をはさみます。',
    narration:
      'この会社でいちばん大切なルールが「二段の鍵」です。AIがメールの下書きやページを作ってくれても、お客様への送信や公開、お金のかかる設定は、必ず社長の「Go」の承認が出てから実行します。',
    bullets: [
      '下調べや下書きの作成は、承認なしでスピーディに進めて大丈夫です。',
      '外部へのメール送信・Web公開の前は「社長Go」を待ちます。',
      'プログラム反映や有料機能の設定は「総司令Go」で最終確認します。',
    ],
    concreteSteps: [
      '① 社内用の調べもの（Jenny）や資料下書き（Chloe）は、そのまま進めてOKです。',
      '② お客様へ送る営業メール（Reed_Mow,）やWeb公開の直前になったら、状態を「社長Go承認待ち」にして報告します。',
      '③ 上部メニュー「二段の鍵」タブを開くと、「どの作業が承認必須か」をシミュレーションボタンで体験できます。',
    ],
    highlightUi: '「二段の鍵」タブで承認フローをいつでも試せます',
    accentHex: '#f59e0b',
    targetTab: 'gates',
    targetButtonLabel: '二段の鍵を確認する',
  },
  {
    id: 5,
    badge: '第5章 / 案件管理',
    title: 'Web案件台帳と「website 未存在」5団体の確認',
    subtitle: 'ホームページがまだ無い医療・福祉の団体様をサポートします。',
    narration:
      '「Web案件・医療福祉」タブでは、まだ公式ホームページをお持ちでない医療や福祉の団体様をリストで管理しています。現在は5団体が登録されており、そのうち1件が社長Goの承認待ちになっています。',
    bullets: [
      '各案件の状態は「新規発掘 → ヒアリング → 提案 → 社長Go待ち → 受注確定」と進みます。',
      '現在 5団体（うち1件が社長Go承認待ち・1件が受注確定・3件が調査/提案中）です。',
      '困ったときは「Jennifer相談室」でいつでも質問できます。',
    ],
    concreteSteps: [
      '① 「Web案件・医療福祉」タブを開くと、ホームページがまだ無い医療・福祉の5団体の情報と予算合計が表示されます。',
      '② ステータス絞り込みで「社長Go承認待ち」を選ぶと、いま最終確認が必要な1件（社会福祉法人 つくし福祉会 デイサービスあおば／見込 ¥350,000／担当: Jenny）をすぐ確認できます。',
      '③ 新しい団体が見つかったら「医療・福祉案件を追加」（編集者以上）から登録し、「Firestoreへ一括保存」で記録を残せます。',
    ],
    highlightUi: '稼働モニター「5 団体 / 1 件Go待」↔ 案件台帳が連動',
    accentHex: '#14b8a6',
    targetTab: 'leads',
    targetButtonLabel: 'Web案件台帳を開く',
  },
  {
    id: 6,
    badge: '第6章 / 料金と成長',
    title: '無料プランと有料プラン・申込の流れ',
    subtitle: '最初は無料から。必要なときだけ管理者へ利用申込を送れます。',
    narration:
      '無料プランでは15名までの閲覧や基本保存が使えます。16名以上の登録、CSVファイルの出力、AIへの個別タスク指示などを使いたいときは、「クラウド・権限」タブから有料プランの申込を送ると、管理者が確認して専用スイッチをオンにします。',
    bullets: [
      '勝手にクレジットカード課金されることはありません（現在は管理者確認による承認制です）。',
      'お申し込みやご相談は fukuoka.website からもいつでも行えます。',
      'ご自身の権限や有料設定を勝手に書き換える操作はセキュリティで防がれています。',
    ],
    concreteSteps: [
      '① 「クラウド・権限」タブを開くと、画面上部に「無料プラン（¥0）」と「有料プラン（¥4,800/月想定）」の違い一覧がわかりやすく並んでいます。',
      '② 有料機能を使いたいときは、その下の「有料プラン利用申込（承認申請）」欄に会社名・メモを入力して送信します。',
      '③ 管理者（あっしぃ ,）が管理者専用画面で「承認して有料フラグON」を押すと、すぐにCSV出力・最大500名登録・AIタスク指示が使えるようになります。',
    ],
    highlightUi: '「クラウド・権限」タブ → 料金プラン比較 ＆ 有料プラン申込',
    accentHex: '#8b5cf6',
    targetTab: 'cloud',
    targetButtonLabel: '料金プランを見る',
  },
];

interface OnboardingGuideSectionProps {
  onNavigateTab: (tab: 'monitor' | 'org-chart' | 'leads' | 'gates' | 'cloud') => void;
}

export const OnboardingGuideSection: React.FC<OnboardingGuideSectionProps> = ({
  onNavigateTab,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [slowMode, setSlowMode] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 1 within chapter

  const chapter = ONBOARDING_CHAPTERS[chapterIndex];
  const chapterDurationMs = slowMode ? 14000 : 9500;

  // Optional gentle Japanese speech synthesis when user enables audio
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (!isPlaying || !voiceEnabled) return;

    try {
      const utter = new SpeechSynthesisUtterance(
        `${chapter.title}。${chapter.narration}`
      );
      utter.lang = 'ja-JP';
      utter.rate = slowMode ? 0.8 : 0.96;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }

    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [chapterIndex, isPlaying, voiceEnabled, slowMode, chapter.title, chapter.narration]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const tickMs = 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + tickMs / chapterDurationMs;
        if (next >= 1) {
          setChapterIndex((curr) => {
            if (curr + 1 >= ONBOARDING_CHAPTERS.length) {
              setIsPlaying(false);
              return 0;
            }
            return curr + 1;
          });
          return 0;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, chapterDurationMs]);

  // Draw crisp, calm 16:9 Japanese onboarding video slide on HTML5 canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft accent glow
    ctx.fillStyle = `${chapter.accentHex}22`;
    ctx.beginPath();
    ctx.arc(w - 140, 120, 220, 0, Math.PI * 2);
    ctx.fill();

    // Top bar
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(40, 32, w - 80, 48);
    ctx.fillStyle = chapter.accentHex;
    ctx.fillRect(40, 32, 8, 48);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px "Noto Sans JP", sans-serif';
    ctx.fillText(
      `新入社員向け ゆっくり操作説明動画  ｜  ${chapter.badge}`,
      64,
      62
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `${chapterIndex + 1} / ${ONBOARDING_CHAPTERS.length}  (${slowMode ? '0.75x ゆっくり' : '1.0x 標準'})`,
      w - 56,
      62
    );
    ctx.textAlign = 'left';

    // Main title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Noto Sans JP", sans-serif';
    ctx.fillText(chapter.title, 48, 140);

    // Subtitle
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px "Noto Sans JP", sans-serif';
    ctx.fillText(chapter.subtitle, 48, 178);

    // Highlight UI pill box
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(48, 208, w - 96, 52);
    ctx.strokeStyle = chapter.accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 208, w - 96, 52);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px "Noto Sans JP", sans-serif';
    ctx.fillText(`操作ポイント： ${chapter.highlightUi}`, 68, 240);

    // Bullet points (revealed calmly as chapter progresses, or all visible when paused)
    const activeRevealCount = isPlaying
      ? Math.min(3, Math.floor(progress * 3.4) + 1)
      : 3;

    chapter.bullets.forEach((line, idx) => {
      const y = 304 + idx * 54;
      const isVisible = idx < activeRevealCount;
      ctx.globalAlpha = isVisible ? 1 : 0.25;

      ctx.fillStyle = chapter.accentHex;
      ctx.beginPath();
      ctx.arc(62, y - 6, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), 62, y - 1);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#f8fafc';
      ctx.font = '19px "Noto Sans JP", sans-serif';
      ctx.fillText(line, 86, y);
    });
    ctx.globalAlpha = 1;

    // Bottom calm subtitle / narration caption bar
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(40, h - 104, w - 80, 72);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 14px "Noto Sans JP", sans-serif';
    ctx.fillText('ナレーション字幕（ゆっくり解説）', 56, h - 78);

    ctx.fillStyle = '#ffffff';
    ctx.font = '16px "Noto Sans JP", sans-serif';
    const caption = chapter.narration;
    if (caption.length > 52) {
      ctx.fillText(caption.slice(0, 52), 56, h - 52);
      ctx.fillText(caption.slice(52, 108), 56, h - 32);
    } else {
      ctx.fillText(caption, 56, h - 46);
    }
  }, [chapter, chapterIndex, progress, isPlaying, slowMode]);

  const handleSelectChapter = (idx: number) => {
    setChapterIndex(idx);
    setProgress(0);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            新入社員向け・はじめてガイド（無料・追加課金なし）
          </div>
          <h3 className="text-xl sm:text-2xl font-bold font-display">
            新入社員向け操作説明動画（誰でもわかるゆっくり解説）
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            再生ボタンを押すと、ログイン・組織図・二段の鍵・案件台帳・料金ルールを順番にゆっくり解説します。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSlowMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              slowMode
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-white/10 border-white/20 text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {slowMode ? '速度: 0.75x（ゆっくり）' : '速度: 1.0x（標準）'}
          </button>

          <button
            type="button"
            onClick={() => setVoiceEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              voiceEnabled
                ? 'bg-indigo-500/30 border-indigo-400/60 text-white'
                : 'bg-white/10 border-white/20 text-slate-200'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {voiceEnabled ? '音声案内 ON' : '音声案内 OFF'}
          </button>
        </div>
      </div>

      {/* Video Player + Controls */}
      <div className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Canvas Video Frame */}
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shadow-md">
              <canvas
                ref={canvasRef}
                width={960}
                height={540}
                className="w-full h-auto block"
                aria-label={`新入社員向け操作説明動画: ${chapter.title}`}
              />
            </div>

            {/* Scrubber & Controls */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-100"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectChapter(
                        (chapterIndex - 1 + ONBOARDING_CHAPTERS.length) %
                          ONBOARDING_CHAPTERS.length
                      )
                    }
                    className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    aria-label="前の章へ"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {isPlaying ? '一時停止する' : '説明動画を再生する'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleSelectChapter((chapterIndex + 1) % ONBOARDING_CHAPTERS.length)
                    }
                    className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    aria-label="次の章へ"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateTab(chapter.targetTab)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                >
                  <span>{chapter.targetButtonLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Chapter List & Calm Text Explanation */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              目次（クリックで好きな章から再生）
            </div>

            <div className="space-y-2">
              {ONBOARDING_CHAPTERS.map((ch, idx) => {
                const active = idx === chapterIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChapter(idx)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold ${
                          active ? 'text-emerald-300' : 'text-indigo-600'
                        }`}
                      >
                        {ch.badge}
                      </span>
                      {active && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-semibold">
                          選択中
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold mt-1">{ch.title}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Written Step-by-Step Onboarding Text Manual */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div>
            <h4 className="text-base font-bold font-display text-slate-900">
              文章でゆっくり読める・新入社員向け操作説明書
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              動画を見終えたあとの復習や、手元で確認しながら操作するときの手順書です。
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ONBOARDING_CHAPTERS.map((ch) => (
              <div
                key={ch.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="inline-block text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded shrink-0">
                      {ch.badge}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 truncate min-w-0">
                      {ch.highlightUi}
                    </span>
                  </div>
                  <h5 className="text-sm font-bold text-slate-900">{ch.title}</h5>
                  <p className="text-xs text-slate-600 leading-relaxed">{ch.narration}</p>

                  <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-700">具体的な操作手順</p>
                    <ul className="space-y-1.5">
                      {ch.concreteSteps.map((step) => (
                        <li key={step} className="text-xs text-slate-800 leading-relaxed flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateTab(ch.targetTab)}
                  className="w-full py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100 transition-colors"
                >
                  {ch.targetButtonLabel}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
