import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Filter,
  Globe,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  LayoutTemplate,
  FileSpreadsheet,
} from 'lucide-react';
import type { OrgMember } from '../data/orgChartData';
import type { LeadChannel, LeadStatus, WebLead } from '../types/cloud';
import {
  buildLeadsCsv,
  computeLeadPipelineMetrics,
  LEAD_CHANNEL_LABELS,
  LEAD_STATUS_LABELS,
} from '../utils/leads';

interface WebDesignPipelinePanelProps {
  leads: WebLead[];
  members: OrgMember[];
  canEdit: boolean;
  isSignedIn: boolean;
  isSavingCloud: boolean;
  cloudLeadCount: number;
  onSaveLead: (lead: WebLead, isNew: boolean) => Promise<void>;
  onDeleteLead: (lead: WebLead) => Promise<void>;
  onSaveAllLeadsToCloud: () => Promise<void>;
  onOpenAuth: () => void;
}

const NOTE_PRESET_TAGS = [
  'website 未存在（独自ドメインなし）',
  'WAM NET / 介護サービス公表のみ掲載',
  'Googleマップにウェブサイト未登録',
  '看護師・介護士 採用ページ要望',
  '診療案内・WEB予約導線の構築',
];

const ESTIMATE_CONTRACT_TEMPLATE = `【御見積書・業務委託契約 雛形（医療・福祉Webサイト新規立ち上げパック）】
発信元: ［ assie, Productions - Fukuoka . ］ (https://www.fukuoka.website/)
対象: website 未存在の医療法人・社会福祉法人・介護/福祉事業所様

1. ご提供プラン・標準料金（想定）
  - ライト立ち上げ（LP＋基本案内3ページ）: ¥180,000（税込）
  - スタンダード医療・福祉パック（6ページ＋採用・見学予約フォーム＋スマホ/MEO/SEO基礎）: ¥350,000（税込）
  - 保守・更新サポート（任意・月額プラン）: ¥9,800/月〜
2. 納期目安: ご契約・素材ご提供後 2〜4週間
3. お支払い・請求条件: 銀行振込（請求書・領収書発行対応）
4. 解約・返金ルール: 制作着手前は全額返金、デザイン工程着手後は進捗実費精算
5. 要配慮個人情報保護: 患者様・利用者様の個人情報は制作環境に保管いたしません。`;

const SNS_CHANNELS = [
  { name: 'X (旧Twitter)', role: '福岡の中小事業者・医療福祉向けWeb制作事例・採用改善Tips発信', url: 'https://x.com/' },
  { name: 'Instagram', role: '制作デザイン実績ビジュアル・ビフォーアフター投稿', url: 'https://www.instagram.com/' },
  { name: 'Threads', role: '日々の制作進捗・無料相談枠のお知らせ', url: 'https://www.threads.net/' },
  { name: 'Mastodon / Misskey', role: 'エンジニア・自治体・福祉コミュニティ向けオープン情報発信', url: 'https://misskey.io/' },
  { name: 'note', role: '「website 未存在の介護・福祉事業所が集客・採用を変える方法」長文記事', url: 'https://note.com/' },
];

type SubView = 'pipeline' | 'fukuoka-kit' | 'kintone-templates';

export const WebDesignPipelinePanel: React.FC<WebDesignPipelinePanelProps> = ({
  leads,
  members,
  canEdit,
  isSignedIn,
  isSavingCloud,
  cloudLeadCount,
  onSaveLead,
  onDeleteLead,
  onSaveAllLeadsToCloud,
  onOpenAuth,
}) => {
  const [subView, setSubView] = useState<SubView>('pipeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // Inline create / edit form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [projectName, setProjectName] = useState('公式サイト新規構築（website 未存在）');
  const [channel, setChannel] = useState<LeadChannel>('fukuoka_web');
  const [budgetJpy, setBudgetJpy] = useState('350000');
  const [status, setStatus] = useState<LeadStatus>('new_lead');
  const [assigneeId, setAssigneeId] = useState('reed-mow');
  const [notes, setNotes] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Public application preview form state
  const [appOrgName, setAppOrgName] = useState('');
  const [appContact, setAppContact] = useState('');
  const [appPlan, setAppPlan] = useState('スタンダード医療・福祉パック（¥350,000）');
  const [appSubmitted, setAppSubmitted] = useState(false);

  // AI Prospecting / Sales Generator
  const [aiLoadingAgent, setAiLoadingAgent] = useState<string | null>(null);
  const [aiOutput, setAiOutput] = useState<{
    agentName: string;
    requiresGate: string;
    text: string;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedAi, setCopiedAi] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  const metrics = useMemo(() => computeLeadPipelineMetrics(leads), [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesSearch =
        !q ||
        lead.clientName.toLowerCase().includes(q) ||
        lead.projectName.toLowerCase().includes(q) ||
        lead.notes.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;
      const matchesChannel = channelFilter === 'all' || lead.channel === channelFilter;
      return matchesSearch && matchesStatus && matchesChannel;
    });
  }, [leads, searchQuery, statusFilter, channelFilter]);

  const openCreateForm = () => {
    setEditingLeadId(null);
    setClientName('');
    setProjectName('公式サイト新規構築（website 未存在）');
    setChannel('fukuoka_web');
    setBudgetJpy('350000');
    setStatus('new_lead');
    setAssigneeId('reed-mow');
    setNotes('website 未存在の医療・福祉関連法人/事業所。');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (lead: WebLead) => {
    setEditingLeadId(lead.id);
    setClientName(lead.clientName);
    setProjectName(lead.projectName);
    setChannel(lead.channel);
    setBudgetJpy(String(lead.budgetJpy));
    setStatus(lead.status);
    setAssigneeId(lead.assigneeId);
    setNotes(lead.notes);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!clientName.trim() || !projectName.trim()) {
      setFormError('企業・団体名と案件タイトルは必須です。');
      return;
    }

    const parsedBudget = Number(budgetJpy.replace(/[^0-9]/g, '')) || 0;
    const isNew = !editingLeadId;
    const payload: WebLead = {
      id: editingLeadId || `lead_${Date.now()}`,
      clientName: clientName.trim(),
      projectName: projectName.trim(),
      channel,
      budgetJpy: parsedBudget,
      status,
      assigneeId: assigneeId || 'reed-mow',
      notes: notes.trim(),
    };

    setFormSaving(true);
    try {
      await onSaveLead(payload, isNew);
      setIsFormOpen(false);
      setEditingLeadId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '案件の保存に失敗しました。');
    } finally {
      setFormSaving(false);
    }
  };

  const handleStatusChange = async (lead: WebLead, nextStatus: LeadStatus) => {
    if (!canEdit) return;
    try {
      await onSaveLead({ ...lead, status: nextStatus }, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ステータス更新に失敗しました。');
    }
  };

  const handleExportCsv = () => {
    const csv = buildLeadsCsv(filteredLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fukuoka-web-medical-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    try {
      const text = await file.text();
      const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
      if (lines.length <= 1) {
        setImportNotice('CSVにデータ行が見つかりませんでした。');
        return;
      }
      let added = 0;
      for (const line of lines.slice(1, 31)) {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (!cols[1] && !cols[0]) continue;
        const lead: WebLead = {
          id: `lead_imp_${Date.now()}_${added}`,
          clientName: cols[1] || cols[0] || '医療・福祉事業所',
          projectName: cols[2] || '公式サイト新規構築（website 未存在）',
          channel: 'direct_sales',
          budgetJpy: Number(String(cols[4] || '350000').replace(/[^0-9]/g, '')) || 350000,
          status: 'new_lead',
          assigneeId: 'jenny',
          notes: cols[7] || 'CSVインポート（website 未存在確認対象）',
        };
        await onSaveLead(lead, true);
        added += 1;
      }
      setImportNotice(`${added}件の医療・福祉ターゲットをCSVから取り込みました。`);
    } catch {
      setImportNotice('CSVの読み込みに失敗しました。UTF-8形式をご確認ください。');
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const runAiAssist = async (
    agentId: 'jenny' | 'reed-mow' | 'chloe',
    agentName: string,
    agentTool: string,
    prompt: string
  ) => {
    setAiLoadingAgent(agentId);
    setAiError(null);
    setCopiedAi(false);
    try {
      const res = await fetch('/api/agent-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          agentName,
          agentTool,
          taskPrompt: prompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AIエージェントの実行に失敗しました。');
      }
      setAiOutput({
        agentName: data.agentName || agentName,
        requiresGate: data.requiresGate || 'None',
        text: data.resultText || '',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '通信エラーが発生しました。');
    } finally {
      setAiLoadingAgent(null);
    }
  };

  const handleCopyAi = async () => {
    if (!aiOutput?.text) return;
    try {
      await navigator.clipboard.writeText(aiOutput.text);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 2000);
    } catch {
      // Clipboard API fallback ignored if disallowed in sandbox
    }
  };

  const handlePublicApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appOrgName.trim() || !appContact.trim() || !canEdit) return;
    await onSaveLead(
      {
        id: `lead_app_${Date.now()}`,
        clientName: appOrgName.trim(),
        projectName: `${appPlan} 申込フォーム経由`,
        channel: 'fukuoka_web',
        budgetJpy: appPlan.includes('180,000') ? 180000 : 350000,
        status: 'hearing',
        assigneeId: 'reed-mow',
        notes: `連絡先: ${appContact.trim()} / website 未存在・制作申込フォームより受付`,
      },
      true
    );
    setAppSubmitted(true);
    setAppOrgName('');
    setAppContact('');
    setTimeout(() => setAppSubmitted(false), 3000);
  };

  const getStatusBadgeStyle = (s: LeadStatus) => {
    switch (s) {
      case 'won':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'president_go':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'proposal':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      case 'hearing':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'lost':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      default:
        return 'bg-teal-50 text-teal-800 border-teal-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Focus Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-300">
            <Globe className="w-4 h-4" />
            <span>ターゲット: 医療・福祉関連企業・団体（ website 未存在 ）</span>
          </div>
          <h2 className="text-2xl font-bold font-display tracking-tight">
            医療・福祉Webデザイン案件 集中獲得 &amp; fukuoka.website 収益化ハブ
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            <a
              href="https://www.fukuoka.website/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-300 underline font-semibold inline-flex items-center gap-1"
            >
              https://www.fukuoka.website/
              <ExternalLink className="w-3 h-3" />
            </a>{' '}
            を核に、公式Webサイト未存在のクリニック・訪問看護・介護事業所・福祉団体への営業・見積・送付管理と、kintone型業務台帳を一元管理します。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15"
            >
              ログインしてクラウド同期
            </button>
          )}
          {isSignedIn && canEdit && (
            <button
              type="button"
              disabled={isSavingCloud}
              onClick={onSaveAllLeadsToCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {isSavingCloud ? '保存中...' : `Firestoreへ一括保存 (${cloudLeadCount}件同期済)`}
            </button>
          )}
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        {[
          { id: 'pipeline', label: '1. 医療・福祉 案件獲得台帳', icon: FileSpreadsheet },
          { id: 'fukuoka-kit', label: '2. fukuoka.website 料金・申込・SNS・雛形', icon: Share2 },
          { id: 'kintone-templates', label: '3. kintone業務テンプレート & 連携ルール', icon: LayoutTemplate },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubView(item.id as SubView)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                subView === item.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">進行中パイプライン総額</div>
          <div className="text-2xl font-bold font-display text-slate-900 mt-1 tabular-nums">
            ¥{metrics.activePipelineJpy.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">登録案件 {metrics.totalCount} 件</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">受注確定売上</div>
          <div className="text-2xl font-bold font-display text-emerald-700 mt-1 tabular-nums">
            ¥{metrics.wonRevenueJpy.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">クローズ成約率 {metrics.winRatePercent}%</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-teal-600 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">website 未存在・医療福祉ターゲット</div>
          <div className="text-2xl font-bold font-display text-slate-900 mt-1 tabular-nums">
            {metrics.noWebsiteTargetCount} 団体
          </div>
          <div className="text-xs text-slate-500 mt-1">fukuoka.website 集中提案対象</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">社長Go 承認待ち（送信前確認）</div>
          <div className="text-2xl font-bold font-display text-amber-700 mt-1 tabular-nums">
            {metrics.presidentGoCount} 件
          </div>
          <div className="text-xs text-slate-500 mt-1">日次目標: 最低1件/日 送付（二段の鍵）</div>
        </div>
      </div>

      {subView === 'pipeline' && (
        <>
          {/* AI Prospecting & Outreach Hub */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  AIエージェント 医療・福祉Web案件 集中獲得アシスト
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  調査（Jenny）・営業文面（Reed_Mow）・提案構成（Chloe）へ1クリック指示し、社長Go承認後に送信します。
                </p>
              </div>
              <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 self-start">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                外部メール送信・公開は「社長Go」必須
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={aiLoadingAgent !== null}
                onClick={() =>
                  runAiAssist(
                    'jenny',
                    'Jenny',
                    'Gemini',
                    'website 未存在の福岡・九州圏内の医療法人、クリニック、訪問看護、デイサービス、就労継続支援事業所などの医療福祉関連企業・団体を効率よく抽出するための調査手順と7項目ターゲット分析を作成してください。中核サイトは https://www.fukuoka.website/ です。'
                  )
                }
                className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors disabled:opacity-50"
              >
                <div className="text-xs font-bold text-indigo-700">1. Jenny（調査・7項目フォーマット）</div>
                <div className="text-xs text-slate-700 font-medium mt-1">
                  website 未存在の医療福祉法人・団体の発掘リスト作成プラン
                </div>
              </button>

              <button
                type="button"
                disabled={aiLoadingAgent !== null}
                onClick={() =>
                  runAiAssist(
                    'reed-mow',
                    'Reed_Mow',
                    'Sales Email / /sales-mail',
                    '公式Webサイトが未存在の医療・福祉関連企業・団体（診療所・介護事業所・福祉NPO）向けに、https://www.fukuoka.website/ を実績中核とした丁寧で信頼感のある初回Web制作提案メール文面を作成してください。採用改善・ご家族への安心感・スマホ対応のメリットを強調し、送信前に社長Goが必要である旨も付記してください。'
                  )
                }
                className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors disabled:opacity-50"
              >
                <div className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  2. Reed_Mow（営業・社長Go制）
                </div>
                <div className="text-xs text-slate-700 font-medium mt-1">
                  website 未存在・医療福祉向け 初回提案メール文面を生成
                </div>
              </button>

              <button
                type="button"
                disabled={aiLoadingAgent !== null}
                onClick={() =>
                  runAiAssist(
                    'chloe',
                    'Chloe',
                    'Claude',
                    'website 未存在の医療・福祉事業所向けに、低予算・短納期で受注しやすい標準6ページ構成案（トップ、法人理念、サービス/診療案内、スタッフ採用、空き状況・見学予約、アクセス/個人情報方針）とfukuoka.website標準仕様書を作成してください。'
                  )
                }
                className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors disabled:opacity-50"
              >
                <div className="text-xs font-bold text-blue-700">3. Chloe（文書・制作パッケージ）</div>
                <div className="text-xs text-slate-700 font-medium mt-1">
                  医療・福祉事業所向け 標準6ページ提案パッケージ案
                </div>
              </button>
            </div>

            {aiLoadingAgent && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>{aiLoadingAgent} が提案を作成しています...</span>
              </div>
            )}

            {aiError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {aiError}
              </div>
            )}

            {aiOutput && (
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <span>出力担当: {aiOutput.agentName}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-medium">
                      Gate: {aiOutput.requiresGate}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAi}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedAi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedAi ? 'コピー完了' : '文面をコピー'}
                  </button>
                </div>
                <div className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto bg-white p-3.5 rounded-lg border border-slate-200">
                  {aiOutput.text}
                </div>
              </div>
            )}
          </div>

          {/* Kintone-style Action & Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            {importNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {importNotice}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="法人名・団体名・website 未存在メモで検索..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    aria-label="ステータス絞り込み"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700"
                  >
                    <option value="all">全ステータス</option>
                    {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {LEAD_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="獲得チャネル絞り込み"
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700"
                  >
                    <option value="all">全チャネル</option>
                    {(Object.keys(LEAD_CHANNEL_LABELS) as LeadChannel[]).map((ch) => (
                      <option key={ch} value={ch}>
                        {LEAD_CHANNEL_LABELS[ch]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <>
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvImport}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      CSV取込
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV出力
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    医療・福祉案件を追加
                  </button>
                )}
              </div>
            </div>

            {/* Inline Lead Form */}
            {isFormOpen && canEdit && (
              <form
                onSubmit={handleFormSubmit}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4 mt-2"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    {editingLeadId ? 'Web案件情報を編集' : '新規 医療・福祉（website 未存在）案件登録'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    閉じる
                  </button>
                </div>

                {formError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="lead-client-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      医療・福祉 企業・団体名 *
                    </label>
                    <input
                      id="lead-client-name"
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="例: 医療法人 博多あおばクリニック"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="lead-project-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      制作案件タイトル *
                    </label>
                    <input
                      id="lead-project-name"
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="例: 公式サイト新規構築（website 未存在）"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="lead-budget" className="block text-xs font-semibold text-slate-700 mb-1">
                      見込金額（円）
                    </label>
                    <input
                      id="lead-budget"
                      type="number"
                      min={0}
                      max={100000000}
                      step={10000}
                      value={budgetJpy}
                      onChange={(e) => setBudgetJpy(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="lead-channel" className="block text-xs font-semibold text-slate-700 mb-1">
                      獲得チャネル
                    </label>
                    <select
                      id="lead-channel"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as LeadChannel)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {(Object.keys(LEAD_CHANNEL_LABELS) as LeadChannel[]).map((ch) => (
                        <option key={ch} value={ch}>
                          {LEAD_CHANNEL_LABELS[ch]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lead-status" className="block text-xs font-semibold text-slate-700 mb-1">
                      案件ステータス
                    </label>
                    <select
                      id="lead-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LeadStatus)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {LEAD_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lead-assignee" className="block text-xs font-semibold text-slate-700 mb-1">
                      担当者（組織メンバー）
                    </label>
                    <select
                      id="lead-assignee"
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label htmlFor="lead-notes" className="text-xs font-semibold text-slate-700">
                      連絡先・website 未存在状況・送付管理メモ（要配慮個人情報は入力不可）
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {NOTE_PRESET_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setNotes((prev) => (prev ? `${prev} ${tag}` : tag))}
                          className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-600 hover:bg-slate-100"
                        >
                          + {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    id="lead-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="代表電話・メール送付日・返信有無・website 未存在確認状況..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    disabled={formSaving}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    {formSaving ? '保存中...' : editingLeadId ? '更新を保存' : '案件を登録'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Kintone-style Deals Ledger Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">企業・団体 / 案件内容・送付メモ</th>
                    <th className="py-3 px-4 font-semibold">獲得チャネル</th>
                    <th className="py-3 px-4 font-semibold text-right">見込金額</th>
                    <th className="py-3 px-4 font-semibold">ステータス</th>
                    <th className="py-3 px-4 font-semibold">担当</th>
                    <th className="py-3 px-4 font-semibold text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeads.map((lead) => {
                    const assignee = members.find((m) => m.id === lead.assigneeId);
                    return (
                      <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-3.5 px-4 max-w-md">
                          <div className="font-bold text-slate-900 text-sm">{lead.clientName}</div>
                          <div className="font-medium text-indigo-700 mt-0.5">{lead.projectName}</div>
                          {lead.notes && (
                            <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                              {lead.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                          {LEAD_CHANNEL_LABELS[lead.channel]}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-bold font-mono tabular-nums text-slate-900">
                          ¥{lead.budgetJpy.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {canEdit ? (
                            <select
                              aria-label={`${lead.clientName} のステータス`}
                              value={lead.status}
                              onChange={(e) => handleStatusChange(lead, e.target.value as LeadStatus)}
                              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${getStatusBadgeStyle(lead.status)}`}
                            >
                              {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((st) => (
                                <option key={st} value={st}>
                                  {LEAD_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-semibold ${getStatusBadgeStyle(lead.status)}`}
                            >
                              {LEAD_STATUS_LABELS[lead.status]}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                          {assignee ? assignee.name : lead.assigneeId}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          {canEdit ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditForm(lead)}
                                className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-700 hover:bg-indigo-50"
                                aria-label={`${lead.clientName} を編集`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteLead(lead)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                                aria-label={`${lead.clientName} を削除`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">閲覧のみ</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredLeads.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        条件に一致する医療・福祉Web案件がありません。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subView === 'fukuoka-kit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pricing & Package */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h3 className="text-base font-bold font-display text-slate-900">
              fukuoka.website 料金表・サービス紹介構成（収益化設計）
            </h3>
            <p className="text-xs text-slate-600">
              対象: 福岡・九州を中心とした「website 未存在・老朽化」の医療法人・福祉事業所。スマホ対応＋採用＋見学導線を標準搭載します。
            </p>
            <div className="space-y-3">
              {[
                {
                  name: 'ライト立ち上げパック（LP＋3P）',
                  price: '¥180,000',
                  desc: 'Googleマップ連携・基本診療/事業所案内・代表問い合わせフォーム',
                },
                {
                  name: 'スタンダード医療・福祉パック（6P）',
                  price: '¥350,000',
                  desc: '法人理念・サービス詳細・採用ページ・空き状況/予約・SEO/AIO基礎対策',
                },
                {
                  name: 'Office Org Chart SaaS（業務組織クラウド）',
                  price: '無料 ¥0 / 有料想定 ¥4,800/月',
                  desc: '組織図＋kintone型案件台帳＋ロール権限管理（現時点はフラグ管理のみ）',
                },
              ].map((tier) => (
                <div key={tier.name} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{tier.name}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{tier.desc}</div>
                  </div>
                  <div className="text-xs font-bold font-mono tabular-nums text-indigo-700 shrink-0">
                    {tier.price}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Direct Application Form Preview -> Adds to Lead Table */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h3 className="text-base font-bold font-display text-slate-900">
              公開申込・制作相談フォーム（そのまま案件台帳へ登録）
            </h3>
            <p className="text-xs text-slate-600">
              fukuoka.website に埋め込む制作申込フォームの実働プレビューです。送信すると上記「医療・福祉 案件台帳」に自動起票されます。
            </p>
            {appSubmitted && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                制作相談を受付し、案件獲得台帳へ登録しました。
              </div>
            )}
            <form onSubmit={handlePublicApplicationSubmit} className="space-y-3">
              <div>
                <label htmlFor="pub-org" className="block text-xs font-semibold text-slate-700 mb-1">
                  法人名・事業所名 *
                </label>
                <input
                  id="pub-org"
                  type="text"
                  required
                  value={appOrgName}
                  onChange={(e) => setAppOrgName(e.target.value)}
                  placeholder="例: 社会福祉法人 筑紫ケアセンター"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label htmlFor="pub-contact" className="block text-xs font-semibold text-slate-700 mb-1">
                  ご連絡先（メールまたは代表電話）*
                </label>
                <input
                  id="pub-contact"
                  type="text"
                  required
                  value={appContact}
                  onChange={(e) => setAppContact(e.target.value)}
                  placeholder="例: info@example.jp / 092-xxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label htmlFor="pub-plan" className="block text-xs font-semibold text-slate-700 mb-1">
                  希望プラン
                </label>
                <select
                  id="pub-plan"
                  value={appPlan}
                  onChange={(e) => setAppPlan(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option>スタンダード医療・福祉パック（¥350,000）</option>
                  <option>ライト立ち上げパック（¥180,000）</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!canEdit}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                相談を案件台帳に起票する
              </button>
            </form>
          </section>

          {/* SNS & note Channels */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h3 className="text-base font-bold font-display text-slate-900">
              SNS・note 集客連携（SEO / AIO 対策ハブ）
            </h3>
            <div className="space-y-2">
              {SNS_CHANNELS.map((sns) => (
                <div key={sns.name} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{sns.name}</div>
                    <div className="text-[11px] text-slate-600">{sns.role}</div>
                  </div>
                  <a
                    href={sns.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-indigo-600 hover:underline shrink-0"
                  >
                    開く
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Estimate & Contract Template */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-display text-slate-900">
                見積書・契約書 雛形（請求・解約条件込）
              </h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(ESTIMATE_CONTRACT_TEMPLATE);
                    setCopiedTemplate(true);
                    setTimeout(() => setCopiedTemplate(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedTemplate ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedTemplate ? 'コピー済' : '雛形コピー'}
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed font-sans">
              {ESTIMATE_CONTRACT_TEMPLATE}
            </pre>
          </section>
        </div>
      )}

      {subView === 'kintone-templates' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: '1. 医療・福祉 website 未存在 顧客台帳',
              role: '営業（Reed_Mow）/ 調査（Jenny）',
              summary: '事業所名・連絡先・Web有無・送信ログ・社長Go承認ステータスを一元管理し、CSV入出力で外部リストを取り込めます。',
              actionLabel: '台帳へ新規レコード起票',
              presetClient: '新規 福祉・医療ターゲット事業所',
              presetProject: '公式サイト新規構築（website 未存在）',
            },
            {
              title: '2. 制作進行・公開承認フロー',
              role: '編集文書（Chloe）/ 開発（Rain）',
              summary: 'ヒアリング → 6ページ構成案 → 制作実装 → 社長Go公開確認 の順で二段の鍵（総司令Go/社長Go）と監査ログを記録します。',
              actionLabel: '進行テンプレートで案件追加',
              presetClient: '制作進行中 クリニック案件',
              presetProject: '6ページ構築＋採用ページ（公開前確認）',
            },
            {
              title: '3. 日報・管理業務レコード',
              role: '事務・経理（Ashi-ne）/ 監査（Neon）',
              summary: '見積・請求発行状況や問い合わせ対応記録を同一ワークスペースで管理。要配慮個人情報は一切保存せず安全運用します。',
              actionLabel: '管理業務レコードを追加',
              presetClient: '定例請求・保守運用フォロー先',
              presetProject: '月次保守・請求確認タスク',
            },
          ].map((tpl) => (
            <div key={tpl.title} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-xs">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-indigo-700">{tpl.role}</div>
                <h3 className="text-base font-bold font-display text-slate-900">{tpl.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{tpl.summary}</p>
              </div>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  setSubView('pipeline');
                  setEditingLeadId(null);
                  setClientName(tpl.presetClient);
                  setProjectName(tpl.presetProject);
                  setIsFormOpen(true);
                }}
                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                {tpl.actionLabel}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

