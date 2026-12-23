import React, { useMemo, useState, useEffect } from 'react';
import { useTx } from '../i18n';
import { ORG_MEMBERS, ORG_METADATA, type OrgMember } from '../data/orgChartData';
import type { WebLead } from '../types/cloud';
import {
  computeLeadPipelineMetrics,
  computeMonthlySalesProgress,
  MONTHLY_SALES_TARGET_LABEL,
} from '../utils/leads';
import { Play, Terminal, Eye, Clock, ArrowRight, ShieldCheck, BriefcaseBusiness, Crown, ChevronRight, FileText, Download } from 'lucide-react';
import { EventLogDetailModal } from './EventLogDetailModal';
import type { EventLogDetail, EventLogGeneratedDocument, EventLogTone } from '../utils/eventLog';

const OPS_LOGS_STORAGE_KEY = 'assie-office-ops-logs-v1';

interface LogItem {
  id: string;
  time: string;
  agent: string;
  action: string;
  type: 'success' | 'audit' | 'gate' | 'supporter' | 'info';
}

interface LiveOperationsMonitorProps {
  leads?: WebLead[];
  members?: OrgMember[];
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
    task: '保存と安全の見守りをしています。',
    gateNote: '反映時は総司令Go必須',
  },
];

function buildGeneratedDocumentForLog(
  log: LogItem,
  leads: WebLead[],
  members: OrgMember[],
): EventLogGeneratedDocument {
  const metrics = computeLeadPipelineMetrics(leads);
  const leadSummaryLines =
    leads.length > 0
      ? leads.slice(0, 5).map((l, idx) => {
          return `${idx + 1}. ${l.clientName}／${l.projectName}（¥${(l.budgetJpy || 0).toLocaleString()} / 状態: ${l.status}）`;
        }).join('\n')
      : '現在登録されている案件はありません（案件台帳タブから追加できます）。';

  if (log.agent.includes('Jenny')) {
    return {
      title: '医療・福祉法人 調査リスト（7項目フォーマット抜粋）',
      docType: '調査レポート',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '社内確認用',
      sections: [
        {
          heading: '抽出サマリー',
          body: `登録案件数: ${leads.length}件 / website未存在: ${metrics.noWebsiteTargetCount}件\n調査方針: 公開情報のみを用い、7項目フォーマット（法人名・業種・URL有無・課題・提案構成・想定単価・状態）で整理しています。`,
        },
        {
          heading: '対象リスト（先頭5件）',
          body: leadSummaryLines,
        },
      ],
      note: '営業メール送信・外部連絡は社長Go承認後のみ実施します。',
    };
  }

  if (log.agent.includes('Chloe')) {
    return {
      title: '医療・福祉向け 標準6ページ提案資料 構成書',
      docType: '提案書ドラフト',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '社内下書き',
      sections: [
        {
          heading: 'ページ構成（標準6ページ）',
          body: '1. 表紙・導入目的（地域の安心感と信頼性）\n2. 法人案内・理念・アクセス\n3. サービス・診療／支援内容\n4. 空き状況・よくある質問\n5. 採用・連携医療機関向け案内\n6. お問い合わせ・見積条件・保守方針',
        },
        {
          heading: '関連案件状況',
          body: `対象候補（website未存在）: ${metrics.noWebsiteTargetCount}件 / 社長Go待ち: ${metrics.presidentGoCount}件`,
        },
      ],
      note: '外部提示前に価格・納期の最終確認（社長Go）が必要です。',
    };
  }

  if (log.agent.includes('Reed_Mow')) {
    return {
      title: '/sales-mail 営業メール文面ドラフト',
      docType: '営業下書き',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '社長Go待ち',
      sections: [
        {
          heading: '件名案',
          body: '［ご提案］公式ホームページ開設・地域向け情報発信のご相談（assie ,）',
        },
        {
          heading: '本文ドラフト',
          body: 'ご担当者様\n\n地域の医療・福祉法人の皆さまへ、見やすく安全な公式ホームページ立ち上げのご提案です。標準6ページ構成で、スマホ閲覧・お問い合わせ導線まで一貫して対応いたします。\n\n※ 送信前に相手先・金額・文面の最終確認をお願いいたします。',
        },
        {
          heading: '送信待ち状況',
          body: `社長Go待ち案件: ${metrics.presidentGoCount}件（全登録案件 ${leads.length}件）`,
        },
      ],
      note: '二段の鍵（社長Go）承認までは外部送信されません。',
    };
  }

  if (log.agent.includes('Neon')) {
    return {
      title: '内部監査・運用ルール点検レポート',
      docType: '監査レポート',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '点検合格',
      sections: [
        {
          heading: '点検項目と結果',
          body: `・Spark無料枠維持: 合格（追加課金API未使用）\n・二段の鍵（総司令Go / 社長Go）制御: 合格\n・組織メンバー登録数: ${members.length}名\n・社長Go待ち案件数: ${metrics.presidentGoCount}件\n・秘密情報自動マスク: 有効`,
        },
        {
          heading: '監査メモ',
          body: log.action,
        },
      ],
      note: '外部公開・データ削除・本番反映の前にはあっしぃ , の最終承認が必要です。',
    };
  }

  if (log.agent.includes('Manus')) {
    return {
      title: '公開情報リサーチ補助・ドラフト整理シート',
      docType: '作業レポート',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '稼働中（承認範囲内）',
      sections: [
        {
          heading: '処理内容',
          body: log.action,
        },
        {
          heading: '現在の対象データ概要',
          body: `連携案件数: ${leads.length}件 / website未存在: ${metrics.noWebsiteTargetCount}件\n担当組織人数: ${members.length}名`,
        },
      ],
      note: '事前承認された読取・下書き範囲のみ実行しています。',
    };
  }

  if (log.agent.includes('Rain') || log.agent.includes('Codex')) {
    return {
      title: '実装・保守・バックアップ点検記録',
      docType: '技術レポート',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '総司令Go対象',
      sections: [
        {
          heading: '点検・更新内容',
          body: log.action,
        },
        {
          heading: '対象体制',
          body: `組織メンバー数: ${members.length}名 / 管理案件数: ${leads.length}件\n本番反映および外部Git同期前にはビルド・テスト・秘密情報スキャンを実施します。`,
        },
      ],
      note: '本番反映は総司令Go承認後のみ実行します。',
    };
  }

  if (log.agent.includes('Adobe Firefly')) {
    return {
      title: 'fukuoka.website バナー・ビジュアル素材案ブリーフ',
      docType: '制作ブリーフ',
      createdBy: log.agent,
      createdAt: log.time,
      statusLabel: '社内確認用',
      sections: [
        {
          heading: '制作概要',
          body: log.action,
        },
        {
          heading: '構成ポイント',
          body: '・医療・福祉法人向けの安心感ある配色（クリーン・高コントラスト）\n・スマホ／PC両対応のアスペクト比\n・ブランド表記は「［ assie ，Productions - Fukuoka ．］」に統一',
        },
      ],
      note: '公開前に社長確認を実施します。',
    };
  }

  return {
    title: `${log.agent} 業務記録シート`,
    docType: LOG_TYPE_LABELS[log.type] || '業務記録',
    createdBy: log.agent,
    createdAt: log.time,
    statusLabel: log.type === 'gate' ? '二段の鍵制御' : '記録済',
    sections: [
      {
        heading: '記録内容',
        body: log.action,
      },
      {
        heading: '現在の組織・案件スナップショット',
        body: `稼働メンバー: ${members.length}名\n登録案件: ${leads.length}件（website未存在 ${metrics.noWebsiteTargetCount}件 / 社長Go待ち ${metrics.presidentGoCount}件）`,
      },
    ],
    note: '外部送信・決済・本番反映は必ず承認ゲート経由で行います。',
  };
}

export const LiveOperationsMonitor: React.FC<LiveOperationsMonitorProps> = ({
  leads = [],
  members = ORG_MEMBERS,
  onNavigateTab,
}) => {
  const tx = useTx();
  const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);
  const leadMetrics = useMemo(() => computeLeadPipelineMetrics(leads), [leads]);
  const salesProgress = useMemo(
    () => computeMonthlySalesProgress(leadMetrics.wonRevenueJpy),
    [leadMetrics.wonRevenueJpy]
  );
  const [newLogAgent, setNewLogAgent] = useState<string>(members[0]?.name || 'あっしぃ ,');
  const [newLogAction, setNewLogAction] = useState<string>('');
  const [newLogType, setNewLogType] = useState<LogItem['type']>('success');
  const [logs, setLogs] = useState<LogItem[]>(() => {
    try {
      const raw = localStorage.getItem(OPS_LOGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    const nowStr = new Date().toLocaleTimeString('ja-JP');
    return [
      {
        id: 'init-org',
        time: nowStr,
        agent: 'あっしぃ ,（社長・総司令）',
        action: `実運用モニターを開始しました（組織メンバー ${members.length}名 / 登録案件 ${leads.length}件）。`,
        type: 'gate',
      },
      {
        id: 'init-audit',
        time: nowStr,
        agent: 'Neon（内部監査）',
        action: '二段の鍵（総司令Go / 社長Go）およびSpark無料枠保護が有効です。',
        type: 'audit',
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(OPS_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 100)));
    } catch {
      // Ignore storage quota errors
    }
  }, [logs]);

  const metrics = {
    tasksProcessed: logs.length,
    activeAgents: members.length,
  };

  const handleManualTrigger = () => {
    const manualLog: LogItem = {
      id: `log-${Date.now()}`,
      time: new Date().toLocaleTimeString('ja-JP'),
      agent: 'あっしぃ ,（社長・総司令）',
      action: `実運用点検を実施しました（メンバー ${members.length}名 / 案件 ${leads.length}件 / 社長Go待 ${leadMetrics.presidentGoCount}件）。`,
      type: 'gate',
    };
    setLogs((prev) => [manualLog, ...prev]);
  };

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLogAction.trim();
    if (!trimmed) return;
    const entry: LogItem = {
      id: `log-${Date.now()}`,
      time: new Date().toLocaleTimeString('ja-JP'),
      agent: newLogAgent || 'あっしぃ ,',
      action: trimmed,
      type: newLogType,
    };
    setLogs((prev) => [entry, ...prev]);
    setNewLogAction('');
  };

  const handleExportLogsCsv = () => {
    const esc = (v: string) => {
      const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const header = ['id', 'time', 'agent', 'type', 'action'];
    const rows = logs.map((l) => [l.id, l.time, l.agent, LOG_TYPE_LABELS[l.type], l.action].map(esc).join(','));
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ops-event-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Compact Live Monitor Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 rounded-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-bold mb-1.5">
            <Eye className="w-3.5 h-3.5" /> {tx("24時間フル稼働・社内運用モニター")}
          </div>
          <h3 className="text-base sm:text-xl font-bold font-display leading-snug">
            {tx("社内業務オートメーション稼働状況")}
          </h3>
          <p className="text-slate-300 text-xs mt-0.5 max-w-2xl leading-snug">
            <a href={ORG_METADATA.officialWebsite} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline">
              fukuoka.website
            </a>{' '}
            {tx("を中核に各担当が連携。外部送信・公開は「二段の鍵」で制御します。")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualTrigger}
            className="min-h-[44px] sm:min-h-[34px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:border-emerald-500 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> {tx("今すぐそろえる")}
          </button>
        </div>
      </div>

      {/* Compact Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
            24h
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-slate-500 font-semibold block truncate">{tx("稼働体制")}</span>
            <h4 className="text-sm sm:text-base font-bold font-display text-slate-900 truncate">{tx("正常稼働")}</h4>
            <p className="text-[10px] text-emerald-700 font-medium truncate">{tx("Spark無料枠")}</p>
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
            ¥
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-slate-500 font-semibold block truncate">{tx("Web案件見込")}</span>
            <h4 className="text-sm sm:text-base font-bold font-display text-slate-900 tabular-nums truncate">
              ¥{leadMetrics.activePipelineJpy.toLocaleString()}
            </h4>
            <p className="text-[10px] text-slate-500 tabular-nums truncate">
              {tx("受注")} ¥{leadMetrics.wonRevenueJpy.toLocaleString()}（{leadMetrics.winRatePercent}%）
            </p>
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-sm shrink-0">
            🔑
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-slate-500 font-semibold block truncate">{tx("未存在 / Go待")}</span>
            <h4 className="text-sm sm:text-base font-bold font-display text-slate-900 tabular-nums truncate">
              {leadMetrics.noWebsiteTargetCount}{tx("団体")} / {leadMetrics.presidentGoCount}{tx("件")}
            </h4>
            <p className="text-[10px] text-slate-500 tabular-nums truncate">
              {tx("全")}{leadMetrics.totalCount}{tx("件")} · {tx("処理")}{metrics.tasksProcessed}
            </p>
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col justify-between gap-1.5 min-w-0">
          <div>
            <span className="text-[11px] text-slate-500 font-semibold">{tx("クイック移動")}</span>
            <h4 className="text-sm font-bold font-display text-slate-900 mt-0.5">{tx("案件台帳・承認・権限管理へ移動")}</h4>
          </div>
          {onNavigateTab ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('leads')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:border-emerald-500"
              >
                <BriefcaseBusiness className="w-3 h-3" /> {tx("案件台帳")}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('gates')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold hover:border-emerald-500"
              >
                <ShieldCheck className="w-3 h-3" /> {tx("二段の鍵")}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('cloud')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-100 text-indigo-900 text-[11px] font-semibold hover:border-emerald-500"
              >
                <Crown className="w-3 h-3" /> {tx("クラウド・権限")}
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-600">{tx("fukuoka.website 連携稼働中")}</p>
          )}
        </div>
      </div>

      {/* Compact Monthly Sales Target Card */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs sm:text-sm font-bold text-slate-900">
              {tx(MONTHLY_SALES_TARGET_LABEL)}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold tabular-nums">
              {tx("達成率")} {salesProgress.achievementPct}%
            </span>
          </div>
          <p className="text-[11px] text-slate-600 tabular-nums break-anywhere">
            {tx("受注実績")} ¥{salesProgress.actualJpy.toLocaleString()} / {tx("目標")} ¥{salesProgress.targetJpy.toLocaleString()}
            {tx(salesProgress.remainingJpy > 0
              ? `（残額 ¥${salesProgress.remainingJpy.toLocaleString()}）`
              : '（目標達成）')}
          </p>
        </div>
        <div className="w-full sm:w-56 shrink-0 space-y-1">
          <div
            role="progressbar"
            aria-label={tx(MONTHLY_SALES_TARGET_LABEL)}
            aria-valuenow={Math.min(100, salesProgress.achievementPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${Math.min(100, salesProgress.achievementPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 24-Hour Continuous Monetization Cycle */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-lg font-bold font-display text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              {tx("24時間社内業務シフトサイクル（自動調査 → 提案作成 → 社長Go → 納品・監査）")}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {tx("深夜のターゲット発掘から日中の営業提案・夜間の開発保守まで24時間途切れず稼働し、外部送信と重要反映のみ社長承認ゲートで止めます。")}
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('video')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline self-start sm:self-center"
            >
              {tx("動画スタジオで集客クリップ作成")} <ArrowRight className="w-3.5 h-3.5" />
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
                <h5 className="text-sm font-bold text-slate-900">{tx(shift.phase)}</h5>
                <div className="text-[11px] font-semibold text-slate-500">{tx("担当:")} {tx(shift.agents)}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{tx(shift.task)}</p>
              </div>
              <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                {tx(shift.gateNote)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Agents & Supporters Status Grid */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-lg font-bold font-display text-slate-900">{tx("稼働中メンバー & 組織全体サポーター")}</h4>
            <p className="text-xs text-slate-500">{tx("全組織メンバーと公式サポート基盤の24時間稼働ステータス一覧です。")}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            {tx("24時間スタンバイ完了")}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => (
            <div key={m.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${m.avatarColor}`}>
                  {m.id === 'sakana-kun' ? 'さ' : m.name.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <h5 className="text-sm font-bold text-slate-900 truncate">{tx(m.name)}</h5>
                  <span className="text-[11px] text-slate-500 font-medium block truncate">
                    {tx(m.title)} · {tx(m.modelOrTool)}
                  </span>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                m.id === 'muse'
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-emerald-100 text-emerald-800'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${m.id === 'muse' ? 'bg-slate-400' : 'bg-emerald-600'}`} />
                {tx(m.id === 'muse' ? "未稼働" : "稼働中")}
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
                  <h5 className="text-sm font-bold text-slate-900 truncate">{tx(sup.name)}</h5>
                  <span className="text-[11px] text-indigo-700 font-medium block truncate">{tx(sup.role)}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> {tx("全体支援")}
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
            <h4 className="text-base font-bold font-display">{tx("イベントログ（クリックで資料を見る）")}</h4>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <button
              type="button"
              onClick={handleExportLogsCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:border-emerald-500 border border-slate-700 text-slate-200 font-sans text-[11px] font-semibold cursor-pointer"
            >
              <Download className="w-3 h-3" /> {tx("CSV出力")}
            </button>
            <span className="hidden sm:inline">{tx("中核拠点: fukuoka.website")}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
        </div>

        <form onSubmit={handleAddLog} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <select
            value={newLogAgent}
            onChange={(e) => setNewLogAgent(e.target.value)}
            className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
          >
            {members.map((m) => (
              <option key={m.id} value={m.name}>{m.name}</option>
            ))}
          </select>
          <select
            value={newLogType}
            onChange={(e) => setNewLogType(e.target.value as LogItem['type'])}
            className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
          >
            {(Object.keys(LOG_TYPE_LABELS) as LogItem['type'][]).map((t) => (
              <option key={t} value={t}>{LOG_TYPE_LABELS[t]}</option>
            ))}
          </select>
          <input
            type="text"
            value={newLogAction}
            onChange={(e) => setNewLogAction(e.target.value)}
            placeholder={tx("実施した作業・確認結果を記録...")}
            className="sm:col-span-5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-emerald-600 hover:border-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            {tx("ログ記録")}
          </button>
        </form>

        <div className="space-y-1.5 text-sm max-h-[70vh] overflow-y-auto pr-1">
          {logs.map((log) => (
            <button
              key={log.id}
              type="button"
              onClick={() => setSelectedLog(log)}
              className="w-full text-left p-2.5 sm:p-3 rounded-xl bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 border border-slate-700/60 hover:border-emerald-500 flex items-start justify-between gap-2 sm:gap-4 transition-colors cursor-pointer min-h-[44px]"
            >
              <div className="flex items-start gap-2 sm:gap-3 min-w-0">
                <span className="text-slate-400 text-[11px] shrink-0 tabular-nums">{log.time}</span>
                <div className="min-w-0 break-anywhere">
                  <span className="text-emerald-400 font-bold mr-1.5">[{tx(log.agent)}]</span>
                  <span className="text-slate-200">{tx(log.action)}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider whitespace-nowrap ${
                    log.type === 'success'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : log.type === 'audit'
                      ? 'bg-purple-500/20 text-purple-300'
                      : log.type === 'supporter'
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {tx(LOG_TYPE_LABELS[log.type])}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] text-indigo-300 font-sans font-semibold whitespace-nowrap">
                  <FileText className="w-3 h-3" />
                  <span className="hidden sm:inline">{tx("資料を見る")}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <EventLogDetailModal
        detail={
          selectedLog
            ? ({
                id: selectedLog.id,
                sourceLabel: tx('稼働モニター'),
                occurredAt: selectedLog.time,
                eventType: tx(LOG_TYPE_LABELS[selectedLog.type]),
                status: tx(LOG_TYPE_LABELS[selectedLog.type]),
                statusTone: (
                  selectedLog.type === 'success'
                    ? 'success'
                    : selectedLog.type === 'audit'
                    ? 'info'
                    : selectedLog.type === 'gate'
                    ? 'warning'
                    : 'neutral'
                ) as EventLogTone,
                actor: tx(selectedLog.agent),
                workspace: ORG_METADATA.systemName,
                targetLabel: tx('仕事の流れ'),
                summary: tx(selectedLog.action),
                document: buildGeneratedDocumentForLog(selectedLog, leads, members),
                metadata: {
                  logType: selectedLog.type,
                  mode: 'live-persisted',
                  leadTotalCount: leads.length,
                },
              } satisfies EventLogDetail)
            : null
        }
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
};
