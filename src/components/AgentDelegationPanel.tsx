import React, { useState } from 'react';
import { ORG_MEMBERS } from '../data/orgChartData';
import { Send, Bot, Loader2, Sparkles, ShieldCheck, CheckCircle2, ArrowRight, AlertCircle, Lock } from 'lucide-react';
import type { PlanTier } from '../types/cloud';
import { canUsePaidFeature } from '../utils/billing';

interface DelegatedTask {
  id: string;
  agentName: string;
  agentTool: string;
  taskPrompt: string;
  resultText: string;
  requiresGate: string;
  timestamp: string;
}

interface AgentDelegationPanelProps {
  planTier?: PlanTier;
  onOpenPricing?: () => void;
}

export const AgentDelegationPanel: React.FC<AgentDelegationPanelProps> = ({
  planTier = 'free',
  onOpenPricing,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>('jennifer');
  const [taskPrompt, setTaskPrompt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tasks, setTasks] = useState<DelegatedTask[]>([]);
  const [activeTab, setActiveTab] = useState<'delegate' | 'ledger'>('delegate');
  const canDelegate = canUsePaidFeature(planTier, 'agent_delegation');

  const selectedAgent = ORG_MEMBERS.find((m) => m.id === selectedAgentId) || ORG_MEMBERS[1];

  const samplePrompts: Record<string, string[]> = {
    jennifer: [
      'fukuoka.website を核とした今四半期の収益化ロードマップとタスク配分を設計してください',
      '医療・福祉向けWebデザイン案件の獲得目標と各メンバーの承認ゲート体制を整理してください',
    ],
    jenny: [
      'website 未存在の福岡の医療・福祉法人を効率よくリスト化する7項目調査フォーマットを作成してください',
      '中小クリニック・介護事業所がホームページ導入で得られる採用・集客メリットを7項目で整理してください',
    ],
    chloe: [
      '［ assie, Productions - Fukuoka . ］の社内向け標準6ページWeb制作提案書の骨子を整えてください',
      '新規担当者向けの Office Org Chart 利用マニュアル（社内まで）を簡潔にまとめてください',
    ],
    rain: [
      'kintone型業務台帳とFirestore連携の品質チェック項目（二段ゲート申請用）を作成してください',
      '公開申込フォームの入力バリデーション仕様を設計してください',
    ],
    manus: [
      '承認範囲内で本日実行すべき定型事務・台帳更新チェックリストを作成してください',
      '公開前ホームページのリンク切れ・スマホ表示確認手順を整理してください',
    ],
    'sakana-kun': [
      '医療福祉向け提案メールの返信率を検証するためのABテスト実験設計を作成してください',
      'AI生成文面の事実誤認を防ぐ自己検算チェックリストを提案してください',
    ],
    'reed-mow': [
      'website 未存在の医療・福祉事業所向け初回提案メール文面（/sales-mail 用・社長Go申請前）を作成してください',
      '初回メール送付後の丁寧なフォローアップ文面テンプレートを作成してください',
    ],
    muse: [
      'Git 版管理およびバックアップ運用（.backup 保存方針）の確認手順書を作成してください',
      'fukuoka.website 制作納品物の標準保管フォルダ構成を提案してください',
    ],
    'ashi-ne': [
      'Web制作案件（¥180,000 / ¥350,000）の月次請求・領収証憑の整理ルールをまとめてください',
      'Jennifer と共同確認するための月次経費・売上台帳チェック項目を作成してください',
    ],
    neon: [
      '無料プラン（Spark）維持・個人情報保護・二段の鍵遵守に関する内部監査チェック項目を出力してください',
    ],
    assie: [
      '外部送信（社長Go）および実装反映（総司令Go）の最終承認チェックリストを作成してください',
    ],
  };

  const currentPrompts = samplePrompts[selectedAgentId] || [
    '承認範囲内で担当業務の実行計画を作成してください',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelegate) {
      setErrorMsg('AIエージェントへの個別タスク指示は有料プラン限定機能です。「クラウド・権限」タブから有料プランをお申し込みください。');
      return;
    }
    if (!taskPrompt.trim() || loading) return;

    const promptText = taskPrompt.trim();
    setTaskPrompt('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/agent-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          agentTool: selectedAgent.modelOrTool,
          taskPrompt: promptText,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        const newTask: DelegatedTask = {
          id: `task-${Date.now()}`,
          agentName: data.agentName,
          agentTool: data.agentTool,
          taskPrompt: data.taskPrompt,
          resultText: data.resultText,
          requiresGate: data.requiresGate,
          timestamp: new Date().toLocaleTimeString('ja-JP'),
        };
        setTasks((prev) => [newTask, ...prev]);
        setActiveTab('ledger');
      } else {
        setErrorMsg(data.error || 'エージェントへの指示送信に失敗しました。');
      }
    } catch {
      setErrorMsg('サーバーとの通信中にエラーが発生しました。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/30 text-indigo-300 text-xs font-bold tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            AIエージェント業務連携 &amp; 成果物台帳
          </div>
          <h3 className="text-2xl font-bold font-display">タスク指示・実行センター</h3>
          <p className="text-xs text-slate-300 mt-1">
            Jennifer・Jenny・Chloe・Rain・Reed_Mow,・Manus など各担当へ直接業務を指示できます。
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center bg-slate-800 p-1.5 rounded-xl border border-slate-700 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('delegate')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'delegate' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            新規タスク指示
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'ledger' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>実行結果台帳</span>
            {tasks.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                {tasks.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'delegate' ? (
        <div className="p-6 md:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Agent Selector */}
          <div className="space-y-4">
            <label className="block text-xs font-semibold tracking-wider text-slate-400">
              指示先の担当エージェント / 役割を選択
            </label>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2">
              {ORG_MEMBERS.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedAgentId(member.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    selectedAgentId === member.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        selectedAgentId === member.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {member.name.slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold font-display truncate">{member.name}</h4>
                      <p
                        className={`text-[11px] truncate ${
                          selectedAgentId === member.id ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {member.title}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-1 rounded-md font-mono shrink-0 ${
                      selectedAgentId === member.id ? 'bg-white/10 text-indigo-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {member.modelOrTool}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Task Prompt & Preset Prompts */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-3 gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                    {selectedAgent.name.slice(0, 2)}
                  </span>
                  <div>
                    <h4 className="text-base font-bold font-display text-slate-900">{selectedAgent.name}</h4>
                    <p className="text-xs text-slate-500">{selectedAgent.title} · {selectedAgent.modelOrTool}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                  待機中（実行可能）
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">{selectedAgent.summary}</p>

              {/* Preset Prompts */}
              <div>
                <span className="block text-[11px] font-semibold tracking-wider text-slate-400 mb-2">
                  定型業務テンプレート（クリックで入力）
                </span>
                <div className="space-y-2">
                  {currentPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTaskPrompt(prompt)}
                      className="w-full text-left p-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-100 hover:border-slate-300 transition-all flex items-center justify-between gap-2 group shadow-2xs"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-indigo-600 group-hover:translate-x-1 transition-transform shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!canDelegate && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <div>
                    <p className="font-bold">有料プラン限定機能（現在：無料プラン）</p>
                    <p className="text-amber-800 mt-0.5">
                      テンプレートの閲覧・入力プレビューは可能ですが、AIエージェントへのタスク送信実行は有料フラグON後に解禁されます。
                    </p>
                  </div>
                </div>
                {onOpenPricing && (
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="px-3.5 py-2 rounded-lg bg-amber-800 text-white font-semibold hover:bg-amber-900 whitespace-nowrap shrink-0"
                  >
                    料金プラン・有料申込へ
                  </button>
                )}
              </div>
            )}

            {/* Task Submission Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="agent-task-prompt" className="block text-xs font-semibold tracking-wider text-slate-500 mb-2">
                  指示内容・プロンプト
                </label>
                <textarea
                  id="agent-task-prompt"
                  rows={4}
                  placeholder={`${selectedAgent.name} への具体的な業務指示を入力してください...`}
                  value={taskPrompt}
                  onChange={(e) => setTaskPrompt(e.target.value)}
                  className="w-full p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between pt-2 gap-3">
                <span className="text-xs text-slate-500">
                  承認ルール: <strong className="text-slate-800">二段の鍵プロトコル準拠</strong>
                </span>
                <button
                  type="submit"
                  disabled={!canDelegate || loading || !taskPrompt.trim()}
                  className="px-6 py-3 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>指示を実行中...</span>
                    </>
                  ) : !canDelegate ? (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>有料プラン限定（申込で解放）</span>
                    </>
                  ) : (
                    <>
                      <span>{selectedAgent.name} に指示を送信</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        /* Task Ledger View */
        <div className="p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h4 className="text-lg font-bold font-display text-slate-900">指示履歴 &amp; 成果物一覧</h4>
              <p className="text-xs text-slate-500">各エージェントが出力した成果物と必要な承認ゲートを確認できます。</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('delegate')}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors shadow-xs"
            >
              + 新規タスク指示
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 rounded-2xl border border-slate-200/80">
              <Bot className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h5 className="text-base font-bold text-slate-700">まだ実行履歴がありません</h5>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                担当エージェントを選択して、最初のタスク指示を送信してください。
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('delegate')}
                className="mt-4 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors"
              >
                タスク指示を作成する
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {tasks.map((task) => (
                <div key={task.id} className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                        {task.agentName.slice(0, 2)}
                      </div>
                      <div>
                        <h5 className="text-sm font-bold font-display text-slate-900">
                          {task.agentName} <span className="text-slate-400 font-normal">({task.agentTool})</span>
                        </h5>
                        <span className="text-xs text-slate-500">{task.timestamp}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        必要ゲート: {task.requiresGate}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        出力完了
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 block mb-1">
                      指示内容
                    </span>
                    <p className="text-sm font-medium text-slate-800 bg-white p-3.5 rounded-xl border border-slate-200">
                      {task.taskPrompt}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 block mb-1">
                      成果物出力
                    </span>
                    <div className="text-sm text-slate-700 bg-white p-5 rounded-xl border border-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
                      {task.resultText}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
