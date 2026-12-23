import React, { useState, useEffect } from 'react';
import { ORG_MEMBERS, ORG_METADATA } from '../data/orgChartData';
import { Globe, Check } from 'lucide-react';

interface AutomationPhase {
  id: string;
  phaseNumber: number;
  title: string;
  subtitle: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'completed';
  primaryAgentIds: string[];
  supporterInvolvement: string[];
  deliverables: string[];
}

const STORAGE_KEY = 'assie-automation-phases-ja-v2';

const INITIAL_PHASES: AutomationPhase[] = [
  {
    id: 'phase-1',
    phaseNumber: 1,
    title: 'フェーズ1：fukuoka.website 基盤構築・Firebase Spark無料同期',
    subtitle: '中核拠点・認証・Firestore本番環境整備',
    description:
      'https://www.fukuoka.website/ を事業の中核拠点として確立し、Firebase Authentication・Firestore・組織図11名・医療福祉案件台帳を社内利用専用・ゼロコスト（Spark無料枠）で稼働させます。',
    status: 'completed',
    primaryAgentIds: ['jennifer', 'jenny', 'ashi-ne'],
    supporterInvolvement: ['グルグルさん（Google AI Studio）（アプリ構築）', 'GitHub（データ保守）'],
    deliverables: ['fukuoka.website 連携基盤', '7項目調査フォーマット台帳', '組織図・ロール権限・招待管理'],
  },
  {
    id: 'phase-2',
    phaseNumber: 2,
    title: 'フェーズ2：医療・福祉Web制作案件の集中管理 & 二段ゲート運用',
    subtitle: 'website 未存在法人ターゲット抽出と承認フロー',
    description:
      'ホームページを持たない医療法人・介護福祉事業所をJennyが抽出し、Reed_Mow,が営業文面、Chloeが標準6ページ提案資料を作成。社長 あっしぃ , の「社長Go」を経て送信・進行管理へつなげます。',
    status: 'in-progress',
    primaryAgentIds: ['assie', 'jennifer', 'rain', 'chloe', 'reed-mow'],
    supporterInvolvement: ['Codex（コード同期）', 'Neon（内部監査点検）'],
    deliverables: ['医療・福祉ターゲット台帳', '/sales-mail 営業パイプライン', '見積書・業務委託契約書 社内雛形'],
  },
  {
    id: 'phase-3',
    phaseNumber: 3,
    title: 'フェーズ3：SNS発信・動画コンテンツ自動化・広報運用',
    subtitle: 'テキスト動画生成スタジオとSNS連携',
    description:
      'X・Instagram・Threads・Mastodon/Misskey・note の発信に加え、ブログ記事やサービス紹介文から短尺PR動画・絵コンテを量産し、紹介経由の相談案件を社内台帳へ集約します。',
    status: 'in-progress',
    primaryAgentIds: ['sakana-kun', 'muse', 'neon'],
    supporterInvolvement: ['Adobe Firefly（ビジュアル支援）', 'Codex（開発自動化）', 'GitHub（保守管理）'],
    deliverables: ['テキスト動画生成＆操作説明書', 'SNS 5媒体＋note 発信導線', '相談受付フォームの社内台帳起票'],
  },
  {
    id: 'phase-4',
    phaseNumber: 4,
    title: 'フェーズ4：fukuoka.website 完全稼働・経費精算＆実績報告の標準化',
    subtitle: '社内利用基盤の定着・自動精算・継続監査',
    description:
      '証憑撮影による経費精算・実績報告の自動作成と、医療・福祉Web制作案件の進行管理・保守対応を社内専用ワークスペースで統合運用し、Neonによる継続内部監査で安全性を維持します。',
    status: 'not-started',
    primaryAgentIds: ['assie', 'jennifer', 'neon'],
    supporterInvolvement: ['全公式サポーター（グルグルさん（Google AI Studio）・Adobe Firefly・Codex・GitHub・マスクさん（Grok）・Cloudflare・Value-Domain）'],
    deliverables: ['OCR経費精算・実績報告運用', 'Neon による継続内部監査', '社内規程・承認・監査ログ定着'],
  },
];

const STATUS_LABELS: Record<AutomationPhase['status'], string> = {
  'not-started': '未着手',
  'in-progress': '進行中',
  completed: '完了',
};

export const OfficeAutomationRoadmap: React.FC = () => {
  const [phases, setPhases] = useState<AutomationPhase[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AutomationPhase[];
        return parsed.map((p) => ({
          ...p,
          primaryAgentIds: Array.from(
            new Set((p.primaryAgentIds || []).map((id) => (id === 'manus' ? 'neon' : id)))
          ),
        }));
      }
    } catch {
      // fallback
    }
    return INITIAL_PHASES;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(phases));
    } catch {
      // ignore
    }
  }, [phases]);

  const handleStatusChange = (id: string, newStatus: 'not-started' | 'in-progress' | 'completed') => {
    setPhases((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p))
    );
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-lg border border-indigo-900/40 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold tracking-wider">
              <Globe className="w-3.5 h-3.5" /> fukuoka.website 社内運用・自動化ハブ
            </div>
            <h3 className="text-lg sm:text-xl font-bold font-display">社内業務運用・自動化ロードマップ</h3>
            <p className="text-slate-300 text-xs max-w-2xl leading-snug">
              <a
                href={ORG_METADATA.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 font-semibold underline hover:text-emerald-300"
              >
                fukuoka.website
              </a>{' '}
              を中核に、Manus・Neon・Jennifer らが連携する社内業務自動化の進行計画です（社内専用・Paid廃止）。
            </p>
          </div>

          <div className="bg-white/10 p-4 rounded-xl border border-white/10 shrink-0 space-y-1.5 min-w-[200px]">
            <span className="text-[11px] font-bold tracking-wider text-slate-300 block">全体の進捗状況</span>
            <div className="text-2xl font-bold font-display text-emerald-400 tabular-nums">
              {phases.filter((p) => p.status === 'completed').length} / {phases.length} フェーズ完了
            </div>
            <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden mt-2">
              <div
                className="bg-emerald-400 h-full transition-all duration-500"
                style={{
                  width: `${(phases.filter((p) => p.status === 'completed').length / phases.length) * 100}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Roadmap Phases */}
      <div className="space-y-6">
        {phases.map((phase) => {
          const isCompleted = phase.status === 'completed';
          const isInProgress = phase.status === 'in-progress';

          return (
            <div
              key={phase.id}
              className={`bg-white rounded-2xl p-6 sm:p-8 border transition-all shadow-sm ${
                isInProgress
                  ? 'border-indigo-500 ring-2 ring-indigo-500/10 shadow-md'
                  : isCompleted
                  ? 'border-emerald-200 bg-emerald-50/10'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg font-display shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isInProgress
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    0{phase.phaseNumber}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800'
                            : isInProgress
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {STATUS_LABELS[phase.status]}
                      </span>
                      <span className="text-xs text-slate-500">· {phase.subtitle}</span>
                    </div>
                    <h4 className="text-xl font-bold font-display text-slate-900">{phase.title}</h4>
                  </div>
                </div>

                {/* Status Toggle */}
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start md:self-auto" role="tablist">
                  {(['not-started', 'in-progress', 'completed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={phase.status === st}
                      onClick={() => handleStatusChange(phase.id, st)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        phase.status === st
                          ? st === 'completed'
                            ? 'bg-emerald-600 text-white border-emerald-400 shadow-xs'
                            : st === 'in-progress'
                            ? 'bg-indigo-600 text-white border-emerald-400 shadow-xs'
                            : 'bg-slate-900 text-white border-emerald-400 shadow-xs'
                          : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
                      }`}
                    >
                      {STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description & Details */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-6">
                <div className="lg:col-span-2 space-y-4">
                  <p className="text-slate-700 text-sm leading-relaxed">{phase.description}</p>

                  <div>
                    <span className="text-xs font-bold tracking-wider text-slate-400 block mb-2">
                      主な成果物・実装項目
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {phase.deliverables.map((del, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700 flex items-center gap-2"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{del}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Assigned Agents & Supporters */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-4">
                  <div>
                    <span className="text-[11px] font-bold tracking-wider text-slate-400 block mb-2">
                      担当エージェント・責任者
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {phase.primaryAgentIds.map((agId) => {
                        const member = ORG_MEMBERS.find((m) => m.id === agId);
                        if (!member) return null;
                        return (
                          <span
                            key={agId}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs"
                          >
                            <span className="w-2 h-2 rounded-full bg-indigo-600" />
                            {member.name} ({member.modelOrTool})
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold tracking-wider text-slate-400 block mb-2">
                      組織全体サポーター連携
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {phase.supporterInvolvement.map((sup, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs font-medium inline-flex items-center gap-1"
                        >
                          🤝 {sup}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
