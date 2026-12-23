import React, { useState } from 'react';
import {
  X,
  FileText,
  ExternalLink,
  Calendar,
  MapPin,
  Shield,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Users,
  GitBranch,
  ArrowRight,
  Workflow,
  Settings,
} from 'lucide-react';
import { ORG_METADATA } from '../data/orgChartData';
import type { ActiveTab } from '../utils/tabOrder';

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
}

const TAB_GUIDE_ITEMS: Array<{ id: ActiveTab; label: string; role: string }> = [
  { id: 'documents', label: '書類添付・承認', role: '請求書・領収書・申請書を撮影/添付し、上長承認から経費精算へ引き継ぎます。' },
  { id: 'monitor', label: '稼働モニター', role: '24時間稼働状況・Manus含むメンバー稼働状態・ログ詳細（画像拡大）を確認します。' },
  { id: 'attendance', label: '出退勤', role: 'ログイン本人限定で出勤・休憩・退勤を打刻し、修正申請と月間CSV出力を行います。' },
  { id: 'accounting', label: '決算・申告・資金', role: '複式簿記仕訳、試算表・損益・貸借・消費税集計、会計CSV出力と資金化試算を行います。' },
  { id: 'org-chart', label: '組織図', role: '11名とサポーターの役割・支援関係・稼働状態をツリー／業務一覧で確認・編集します。' },
  { id: 'leads', label: 'Web案件', role: 'Webサイト未存在の医療・福祉団体の開拓管理、見積・営業文面下書きを作成します。' },
  { id: 'expenses', label: '経費精算・実績報告', role: '領収書を無料OCRまたは手入力で精算し、承認後に実績報告書・CSVを作成します。' },
  { id: 'automation', label: '運用ロードマップ', role: 'fukuoka.website を中核とした社内業務自動化の進行フェーズを確認します。' },
  { id: 'video', label: '動画・操作説明', role: '新入社員向けのゆっくり解説動画と、文章からの短尺動画・絵コンテ作成を行います。' },
  { id: 'delegate', label: 'AIタスク指示', role: 'Manus・Jenny・Neon 等へ社内作業を指示し、実行結果台帳を管理します。' },
  { id: 'gates', label: '二段の鍵', role: 'クレジット解禁・実装反映（総司令Go）と外部送信（社長Go）の手順を確認します。' },
  { id: 'assistant', label: 'Jennifer相談室', role: '組織図・運用ルール・案件進め方について司令塔Jenniferに質問できます。' },
  { id: 'cloud', label: 'クラウド・権限', role: 'ログイン、招待コード管理、ロール変更、監査ログ確認、社内窓口への連絡を行います。' },
];

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
}) => {
  const [viewTab, setViewTab] = useState<'summary' | 'orgspec'>('summary');

  if (!isOpen) return null;

  const handleJump = (tabId: ActiveTab) => {
    if (onNavigateTab) {
      onNavigateTab(tabId);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="アプリ全体まとめ・最新仕様ガイド"
        className="relative w-full h-full sm:h-auto max-w-4xl bg-white sm:rounded-2xl shadow-2xl sm:border sm:border-slate-200 overflow-hidden flex flex-col sm:max-h-[90vh] safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-display truncate">
                アプリ全体まとめ・仕様ガイド
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                ［ assie ，Productions - Fukuoka ．］統括センター 福岡拠点
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-full bg-white/10 hover:border-emerald-500 text-white transition-colors shrink-0 cursor-pointer"
            aria-label="仕様ビューアを閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex items-center gap-1.5 px-4 pt-2.5 pb-1.5 border-b border-slate-200 bg-white shrink-0" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'summary'}
            onClick={() => setViewTab('summary')}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
              viewTab === 'summary'
                ? 'border-emerald-400 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-emerald-500'
            }`}
          >
            アプリ全体まとめ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'orgspec'}
            onClick={() => setViewTab('orgspec')}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
              viewTab === 'orgspec'
                ? 'border-emerald-400 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-emerald-500'
            }`}
          >
            公式組織図 原文情報
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50 text-xs text-slate-700 leading-relaxed">
          {viewTab === 'summary' ? (
            <>
              {/* 1. このアプリでできること */}
              <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  1. このアプリでできること
                </h3>
                <p>
                  あしぃプロダクションズ福岡の社内業務（書類添付・承認、出退勤、経費精算・実績報告書、決算・確定申告作成支援、組織図・稼働確認、医療・福祉Web案件管理、AI業務支援）を 1 つの画面にまとめた社内専用ダッシュボードです。
                </p>
              </section>

              {/* 2. タブ一覧と各タブの役割 */}
              <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    2. タブ一覧と各タブの役割
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    ※ 左端の「タブ固定」でバーを上部に固定し並び順をロックできます
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TAB_GUIDE_ITEMS.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 block">{item.label}</span>
                        <span className="text-[11px] text-slate-600">{item.role}</span>
                      </div>
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => handleJump(item.id)}
                          className="shrink-0 px-2 py-1 rounded bg-white border border-slate-300 text-[11px] font-semibold text-indigo-600 hover:border-emerald-500 inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          開く
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* 3. 基本の流れ */}
              <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Workflow className="w-4 h-4 text-sky-600 shrink-0" />
                  3. 基本の流れ
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">① 書類〜経費・実績報告</div>
                    <p className="text-[11px] text-slate-600">
                      「書類添付・承認」で撮影・添付し提出 → 上長が承認 → 「経費精算・実績報告」へ引き継ぎ、OCR確認後に精算承認 → 「実績報告書」とCSVを出力します。
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">② 決算・申告作成支援</div>
                    <p className="text-[11px] text-slate-600">
                      「決算・申告・資金」で承認済書類・経費から仕訳を自動生成 → 試算表・損益計算書・貸借対照表・消費税を確認 → 会計CSVを出力し、本人が申告手続きを行います。
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">③ 出退勤管理</div>
                    <p className="text-[11px] text-slate-600">
                      ログイン本人限定で端末生体認証またはその場カメラ確認を使って出勤・休憩・退勤を打刻 → 修正が必要な場合は修正申請・上長承認 → 月間集計CSVを出力します。
                    </p>
                  </div>
                </div>
              </section>

              {/* 4. メンバーと役割 */}
              <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                  4. メンバーと役割
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
                    <span className="font-bold text-slate-900">あっしぃ ,（社長・総司令）</span>：クレジット解禁・実装（総司令Go）／外部送信（社長Go）の最終判断。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Jennifer（司令塔・企画）</span>：設計・一次承認・プロジェクト統括。Ashi-ne , と共同で経理担当。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Muse,（副社長・技術実行）</span>：資産保管・Git版管理・オフィス自動化基盤の実行統括。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Neon（内部監査／実務実行 · 稼働中）</span>：内部監査・規約点検および承認範囲内の定型実務を実行。
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200">
                    <span className="font-bold text-emerald-900">Manus（自律タスク・調査実行 · 稼働中）</span>：公開情報の調査整理、比較表・下書き作成、事前承認範囲の定型連携を担当。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">ジェニー / Jenny（調査 · 稼働中）</span>：7項目フォーマット調査・医療福祉案件収集。<strong>Ashi-ne ，の支援</strong>も担当。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">さかなクン（研究開発 · 稼働中）</span>：実験設計・評価・自己検算。<strong>Reed_Mow ，の支援</strong>も担当。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Ashi-ne ,（事務・経理）</span>：事務・記録・証憑整理・Jenniferと共同経理（<strong>支援：ジェニー</strong>）。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Reed_Mow ,（営業）</span>：あっしぃ , と連携した営業メール代行（/sales-mail・社長Go必須／<strong>支援：さかなクン</strong>）。
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">Rain（開発）／ Chloe（編集・文書）</span>：コード実装（二段の鍵後）／社内標準文書の整備。
                  </div>
                  <div className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-200 sm:col-span-2">
                    <span className="font-bold text-indigo-950">公式全体サポーター（稼働中）</span>：<strong>グルグルさん</strong>（アプリ構築・総合開発支援）、Adobe Firefly（画像支援）、Codex（開発支援）、GitHub（保守）、マスクさん（Grok・調べもの・相談の手伝い）、Cloudflare（Workersなどの支援）、Value-Domain（ドメイン管理・DNS管理など）。
                  </div>
                </div>
              </section>

              {/* 5. 現在の設定 & 6. 権限と承認のルール */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Settings className="w-4 h-4 text-indigo-600 shrink-0" />
                    5. 現在の設定
                  </h3>
                  <ul className="space-y-1 text-[11px] list-disc pl-4">
                    <li><strong>利用区分</strong>：社内利用専用（Paid・外部販売・有料プランは廃止済）</li>
                    <li><strong>資本金</strong>：0（現状）</li>
                    <li><strong>毎月の売上目標</strong>：20万円（¥200,000）</li>
                    <li><strong>運用基盤</strong>：Firebase Spark 無料範囲（課金なし・ブラウザ内OCR併用）</li>
                  </ul>
                </section>

                <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                    6. 権限と承認のルール
                  </h3>
                  <ul className="space-y-1 text-[11px] list-disc pl-4">
                    <li><strong>権限階層</strong>：システム管理者／WS管理者／編集者／閲覧者（新規登録は閲覧者で開始）</li>
                    <li><strong>自己承認禁止</strong>：書類承認・経費精算・打刻修正は申請者本人による承認や支払処理を禁止</li>
                    <li><strong>差戻し・却下</strong>：実行時は理由入力が必須（監査ログへ自動記録）</li>
                    <li><strong>二段の鍵</strong>：課金・実装は「総司令Go」、対外送信・公開は「社長Go」が必須</li>
                  </ul>
                </section>
              </div>

              {/* 7. GitHub常時更新 & 8. 残る制約 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <section className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-slate-800 shrink-0" />
                    7. GitHub常時更新
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    機能変更の完了ごとに、APIキー・トークン・パスワード・個人情報・実データCSVが混入していないことを確認し、GitHub同期パネルから対象ブランチへ通常プッシュ（強制プッシュ禁止）して最新状態を維持します。
                  </p>
                </section>

                <section className="bg-amber-50 p-4 rounded-xl border border-amber-200 space-y-2">
                  <h3 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    8. 残る制約（重要）
                  </h3>
                  <ul className="space-y-1 text-[11px] text-amber-900 list-disc pl-4">
                    <li><strong>OCR結果の確認必須</strong>：AIやブラウザOCRの金額・日付・税率は必ず原本と目視照合してください。</li>
                    <li><strong>申告送信は本人手続き</strong>：決算・確定申告は下書き集計とCSV出力までであり、e-Tax等の電子申告は本人が手続きします。</li>
                    <li><strong>原本・顔情報の非保存</strong>：書類原本ファイルやカメラ確認時の顔画像・生体データはクラウドへ保存しません（書類の暗号化分割添付のみ上限内で保存）。</li>
                  </ul>
                </section>
              </div>
            </>
          ) : (
            <>
              {/* Metadata Banner */}
              <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block font-medium">運営拠点</span>
                    <span className="text-xs font-bold text-slate-800 break-anywhere">{ORG_METADATA.systemName}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block font-medium">基準日</span>
                    <span className="text-xs font-bold text-slate-800">{ORG_METADATA.date}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block font-medium">承認ゲート</span>
                    <span className="text-xs font-bold text-slate-800 break-anywhere">二段の鍵（総司令Go / 社長Go）</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-slate-600 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block font-medium">基本設定</span>
                    <span className="text-xs font-bold text-slate-800">資本金0（現状）／目標月20万円</span>
                  </div>
                </div>
              </div>

              {/* Document Content Text View */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold font-display text-slate-900">公式組織図 構成定義（11名＋全体サポーター）</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    ワークスペース内の公式仕様書（PDF）および最新運用指示に基づく日本語版組織構成一覧です。
                  </p>
                </div>

                <div className="space-y-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="text-emerald-700 font-bold">
                    【 assie ，Productions - Fukuoka ．】公式組織図
                  </div>
                  <div className="pl-3 border-l-2 border-emerald-500 space-y-1">
                    <p><strong className="text-slate-900">社長・総司令:</strong> あっしぃ ,（クレジット解禁／外部送信「社長Go」／実装段階「総司令Go」）</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-indigo-700">司令塔・企画 Jennifer</span>
                      <p className="text-slate-600 mt-0.5">GPT. 設計・承認・統括。経理を Ashi-ne, と共同担当</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-blue-700">副社長・技術実行 Muse,</span>
                      <p className="text-slate-600 mt-0.5">保管・版管理・自動化の実行層</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-purple-700">内部監査／実務実行 Neon（稼働中）</span>
                      <p className="text-slate-600 mt-0.5">内部監査・規約点検および承認範囲内の定型実務タスクを実行</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-emerald-300">
                      <span className="font-bold text-emerald-700">自律タスク・調査実行 Manus（稼働中）</span>
                      <p className="text-slate-600 mt-0.5">公開情報のリサーチ補助・資料下書き・事前承認範囲内の定型連携</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-amber-700">事務・経理 Ashi-ne,</span>
                      <p className="text-slate-600 mt-0.5">事務・記録・証憑整理。Jenniferと共同経理（Ashi-ne ，の支援：ジェニー）</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-violet-700">営業 Reed_Mow,</span>
                      <p className="text-slate-600 mt-0.5">あっしぃ , と連携し営業メール代行 (/sales-mail・社長Go制／Reed_Mow ，の支援：さかなクン)</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-sky-700">調査 Jenny（ジェニー · 稼働中）</span>
                      <p className="text-slate-600 mt-0.5">Gemini. 7項目フォーマットで収集。Ashi-ne ，の支援も担当</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-cyan-700">研究開発 さかなクン（稼働中）</span>
                      <p className="text-slate-600 mt-0.5">Sakana AI. 実験設計・評価・自己検算。Reed_Mow ，の支援も担当</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-800">開発 Rain</span>
                      <p className="text-slate-600 mt-0.5">GitHub Copilot. 実装は二段ゲート後</p>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-rose-700">編集・文書 Chloe</span>
                      <p className="text-slate-600 mt-0.5">Claude. 社内標準文書の整備（社内まで）</p>
                    </div>
                  </div>

                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900">公式全体サポーター（稼働中）：</span>
                    <span className="text-slate-600">グルグルさん（アプリ構築・総合開発支援）、Adobe Firefly、Codex、GitHub、マスクさん（Grok）、Cloudflare、Value-Domain</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <a
            href={ORG_METADATA.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-medium text-xs hover:border-emerald-500 transition-colors shadow-xs"
          >
            <ExternalLink className="w-3.5 h-3.5 text-indigo-600" />
            原文PDFを別タブで開く
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white font-medium text-xs hover:border-emerald-500 transition-colors shadow-sm cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
