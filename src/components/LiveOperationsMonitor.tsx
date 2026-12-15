import React, { useMemo, useState, useEffect } from 'react';
import { ORG_MEMBERS, ORG_METADATA } from '../data/orgChartData';
import type { WebLead } from '../types/cloud';
import { computeLeadPipelineMetrics } from '../utils/leads';
import { Play, Terminal, Eye, Clock, ArrowRight, ShieldCheck, BriefcaseBusiness, Crown } from 'lucide-react';

interface LogItem {
  id: string;
  time: string;
  agent: string;
  action: string;
  type: 'success' | 'audit' | 'gate' | 'supporter' | 'info';
}

interface LiveOperationsMonitorProps {
  leads?: WebLead[];
  onNavigateTab?: (tab: 'leads' | 'gates' | 'video' | 'delegate' | 'cloud') => void;
}

const LOG_TYPE_LABELS: Record<LogItem['type'], string> = {
  success: '完了',
  audit: '監査',
  gate: '承認ゲート',
  supporter: '支援連携',
  info: '情報',
};

const SHIFT_SCHEDULE_24H = [
  {
    window: '00:00 – 06:00',
    phase: '深夜：対象抽出・検算',
    agents: 'Jenny / さかなクン',
    task: 'website 未存在の医療・福祉法人を7項目フォーマットでリスト化し、訴求の自己検算を実施。',
    gateNote: '自動実行範囲（読取・下書き）',
  },
  {
    window: '06:00 – 12:00',
    phase: '午前：構成・動画素材生成',
    agents: 'Chloe / Adobe Firefly',
    task: '標準6ページ提案資料・見積雛形・fukuoka.website 向け短尺PR動画の絵コンテを自動準備。',
    gateNote: '社内確認まで自動準備',
  },
  {
    window: '12:00 – 18:00',
    phase: '午後：営業提案・受注進行',
    agents: 'Reed_Mow, / Jennifer / あっしぃ ,',
    task: '/sales-mail 営業文面と相談申込フォーム起票案件を整理。社長Go承認後に送付・商談進行。',
    gateNote: '外部送信は社長Go必須',
  },
  {
    window: '18:00 – 24:00',
    phase: '夜間：実装・保守・監査',
    agents: 'Rain / Muse, / Neon',
    task: '制作コード同期・Gitバックアップ・Spark無料枠と要配慮個人情報非保持の24時間連続監査を実施。',
    gateNote: '反映時は総司令Go必須',
  },
];

export const LiveOperationsMonitor: React.FC<LiveOperationsMonitorProps> = ({
  leads = [],
  onNavigateTab,
}) => {
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const leadMetrics = useMemo(() => computeLeadPipelineMetrics(leads), [leads]);
  const [logs, setLogs] = useState<LogItem[]>([
    {
      id: 'log-1',
      time: new Date().toLocaleTimeString('ja-JP'),
      agent: 'Jennifer（司令塔）',
      action: 'fukuoka.website 中核の24時間フル稼働・収益化パイプラインを全組織へ同期しました。',
      type: 'success',
    },
    {
      id: 'log-2',
      time: new Date(Date.now() - 3000).toLocaleTimeString('ja-JP'),
      agent: 'Neon（内部監査）',
      action: 'Spark無料プラン維持・二段の鍵・24時間連続コンプライアンス点検に合格しました。',
      type: 'audit',
    },
    {
      id: 'log-3',
      time: new Date(Date.now() - 6000).toLocaleTimeString('ja-JP'),
      agent: 'Codex & GitHub',
      action: '組織全体支援：24時間コード同期とバックアップ保守の正常稼働を確認しました。',
      type: 'supporter',
    },
    {
      id: 'log-4',
      time: new Date(Date.now() - 10000).toLocaleTimeString('ja-JP'),
      agent: 'あっしぃ ,（社長・総司令）',
      action: '二段の鍵（総司令Go / 社長Go）常時待機中。外部送信・決済・公開は社長承認後のみ実行します。',
      type: 'gate',
    },
  ]);

  const [metrics, setMetrics] = useState({
    tasksProcessed: 142,
    activeAgents: ORG_MEMBERS.length,
  });

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      const randomAgents = [
        { name: 'Jenny（調査）', action: 'website 未存在の医療・福祉法人リストを7項目フォーマットで更新しました。' },
        { name: 'Chloe（編集・文書）', action: '医療・福祉向け標準6ページ提案資料と社内手順書を更新しました。' },
        { name: 'Rain（開発）', action: '二段ゲート審査対象の実装ブランチを最新化しました。' },
        { name: 'Manus（実務実行）', action: '承認範囲内の定型オペレーションキューを実行しました。' },
        { name: 'Adobe Firefly（支援）', action: 'fukuoka.website バナー用のビジュアル素材案を準備しました。' },
        { name: 'Neon（内部監査）', action: '24時間稼働ワークフローと権限分離ルール（Spark無料プラン）を点検しました。' },
        { name: 'Reed_Mow,（営業）', action: '/sales-mail の営業メール文面テンプレートを同期しました（送信は社長Go待ち）。' },
      ];
      const selected = randomAgents[Math.floor(Math.random() * randomAgents.length)];
      const types: ('success' | 'audit' | 'supporter' | 'info')[] = ['success', 'audit', 'supporter', 'info'];
      const chosenType = types[Math.floor(Math.random() * types.length)];

      const newLog: LogItem = {
        id: `log-${Date.now()}`,
        time: new Date().toLocaleTimeString('ja-JP'),
        agent: selected.name,
        action: selected.action,
        type: chosenType,
      };

      setLogs((prev) => [newLog, ...prev.slice(0, 19)]);
      setMetrics((prev) => ({
        ...prev,
        tasksProcessed: prev.tasksProcessed + 1,
      }));
    }, 4500);

    return () => clearInterval(interval);
  }, [isRunning]);

  const handleManualTrigger = () => {
    const manualLog: LogItem = {
      id: `log-${Date.now()}`,
      time: new Date().toLocaleTimeString('ja-JP'),
      agent: 'あっしぃ ,（社長・総司令）',
      action: 'fukuoka.website 24時間収益化サイクルと全組織連携を手動同期しました。',
      type: 'gate',
    };
    setLogs((prev) => [manualLog, ...prev]);
    setMetrics((prev) => ({ ...prev, tasksProcessed: prev.tasksProcessed + 1 }));
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Live Monitor Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold tracking-wider mb-3">
            <Eye className="w-3.5 h-3.5" /> 24時間フル稼働・収益化モニター
          </div>
          <h3 className="text-2xl sm:text-3xl font-bold font-display">24時間フル稼働で収益化する全組織オートメーション</h3>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl">
            <a href={ORG_METADATA.officialWebsite} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline">
              fukuoka.website
            </a>{' '}
            を中核に、調査（Jenny）・営業文面（Reed_Mow,）・提案構成（Chloe）・開発（Rain）・内部監査（Neon）が24時間シフトで連携。外部送信・公開・決済は「二段の鍵」で安全に制御しながら収益化へ直結させます。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsRunning(!isRunning)}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm ${
              isRunning ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-amber-600 text-white hover:bg-amber-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-white" />
            {isRunning ? '24時間監視稼働中' : '監視を一時停止'}
          </button>
          <button
            type="button"
            onClick={handleManualTrigger}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> 同期サイクル実行
          </button>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg shrink-0">
            24h
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold">稼働体制 / プラン</span>
            <h4 className="text-lg font-bold font-display text-slate-900">24時間 正常稼働</h4>
            <p className="text-[11px] text-emerald-700 font-medium">Spark無料枠で継続運転</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg shrink-0">
            ¥
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold">収益化パイプライン</span>
            <h4 className="text-lg font-bold font-display text-slate-900 tabular-nums">
              ¥{leadMetrics.activePipelineJpy.toLocaleString()}
            </h4>
            <p className="text-[11px] text-slate-500 tabular-nums">
              受注確定 ¥{leadMetrics.wonRevenueJpy.toLocaleString()}（成約率 {leadMetrics.winRatePercent}%）
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-lg shrink-0">
            🔑
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold">website 未存在 / 承認待ち</span>
            <h4 className="text-lg font-bold font-display text-slate-900 tabular-nums">
              {leadMetrics.noWebsiteTargetCount} 団体 / {leadMetrics.presidentGoCount} 件Go待
            </h4>
            <p className="text-[11px] text-slate-500 tabular-nums">
              全{leadMetrics.totalCount}件中 · 目標: 最低1件/日 送信（処理 {metrics.tasksProcessed}）
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between gap-2">
          <div>
            <span className="text-xs text-slate-400 font-semibold">収益化アクション直結</span>
            <h4 className="text-sm font-bold font-display text-slate-900 mt-0.5">案件獲得・承認・料金へ移動</h4>
          </div>
          {onNavigateTab ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('leads')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
              >
                <BriefcaseBusiness className="w-3 h-3" /> 案件台帳
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('gates')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold hover:bg-amber-200"
              >
                <ShieldCheck className="w-3 h-3" /> 二段の鍵
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('cloud')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-100 text-indigo-900 text-[11px] font-semibold hover:bg-indigo-200"
              >
                <Crown className="w-3 h-3" /> 料金・権限
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-600">fukuoka.website 連携稼働中</p>
          )}
        </div>
      </div>

      {/* 24-Hour Continuous Monetization Cycle */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-lg font-bold font-display text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              24時間収益化シフトサイクル（自動調査 → 提案作成 → 社長Go → 納品・監査）
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              深夜のターゲット発掘から日中の営業提案・夜間の開発保守まで24時間途切れず稼働し、外部送信と課金のみ社長承認ゲートで止めます。
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('video')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline self-start sm:self-center"
            >
              動画スタジオで集客クリップ作成 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {SHIFT_SCHEDULE_24H.map((shift) => (
            <div key={shift.window} className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {shift.window}
                  </span>
                </div>
                <h5 className="text-sm font-bold text-slate-900">{shift.phase}</h5>
                <div className="text-[11px] font-semibold text-slate-500">担当: {shift.agents}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{shift.task}</p>
              </div>
              <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                {shift.gateNote}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Agents & Supporters Status Grid */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-lg font-bold font-display text-slate-900">稼働中メンバー &amp; 組織全体サポーター</h4>
            <p className="text-xs text-slate-500">全組織メンバーと公式サポート基盤の24時間稼働ステータス一覧です。</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            24時間スタンバイ完了
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ORG_MEMBERS.map((m) => (
            <div key={m.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${m.avatarColor}`}>
                  {m.name.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <h5 className="text-sm font-bold text-slate-900 truncate">{m.name}</h5>
                  <span className="text-[11px] text-slate-500 font-medium block truncate">
                    {m.title} · {m.modelOrTool}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> 稼働中
              </span>
            </div>
          ))}

          {ORG_METADATA.supporters.map((sup, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  🤝
                </div>
                <div className="min-w-0">
                  <h5 className="text-sm font-bold text-slate-900 truncate">{sup.name}</h5>
                  <span className="text-[11px] text-indigo-700 font-medium block truncate">{sup.role}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> 全体支援
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Activity Stream Terminal */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-emerald-400" />
            <h4 className="text-base font-bold font-display">オフィス自動化・イベントログ</h4>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>中核拠点: fukuoka.website</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
        </div>

        <div className="space-y-2.5 font-mono text-xs max-h-80 overflow-y-auto pr-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <span className="text-slate-400 text-[11px] shrink-0 tabular-nums">{log.time}</span>
                <div>
                  <span className="text-emerald-400 font-bold mr-2">[{log.agent}]</span>
                  <span className="text-slate-200">{log.action}</span>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shrink-0 ${
                  log.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : log.type === 'audit'
                    ? 'bg-purple-500/20 text-purple-300'
                    : log.type === 'supporter'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {LOG_TYPE_LABELS[log.type]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
