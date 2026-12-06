import React, { useState } from 'react';
import { OrgChartGrid } from './components/OrgChartGrid';
import { MemberModal } from './components/MemberModal';
import { GateSimulator } from './components/GateSimulator';
import { AiAssistantChat } from './components/AiAssistantChat';
import { AgentDelegationPanel } from './components/AgentDelegationPanel';
import { OfficeAutomationRoadmap } from './components/OfficeAutomationRoadmap';
import { LiveOperationsMonitor } from './components/LiveOperationsMonitor';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { ORG_METADATA, ORG_MEMBERS, type OrgMember } from './data/orgChartData';
import { Users, ShieldCheck, FileText, Bot, Sparkles, Building2, Send, Globe, Heart, Workflow, Eye, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [selectedMember, setSelectedMember] = useState<OrgMember | null>(null);
  const [activeTab, setActiveTab] = useState<'monitor' | 'automation' | 'org-chart' | 'delegate' | 'gates' | 'assistant'>('monitor');
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Free Tier Notice Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white px-4 py-2 text-xs font-semibold text-center flex items-center justify-center gap-2 shadow-sm">
        <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
        <span>【 完全無料組織構築 】 ゼロコスト・役割指定・fukuoka.website 中核のオフィス自動化システム稼働中！</span>
      </div>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-10 z-30 shadow-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-slate-900 flex items-center justify-center text-white font-bold text-xl shadow-md">
              🏢
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold font-display tracking-tight text-slate-900">
                  Office Org Chart
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                  Fukuoka
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span>{ORG_METADATA.systemName}</span>
                <span>•</span>
                <a
                  href={ORG_METADATA.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" /> fukuoka.website
                </a>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav aria-label="Primary tabs" className="hidden lg:flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80">
            {[
              { id: 'monitor', label: 'Live Monitor', icon: Eye },
              { id: 'automation', label: 'Automation Hub', icon: Workflow },
              { id: 'org-chart', label: 'Organization Chart', icon: Users },
              { id: 'delegate', label: 'Agent Delegation', icon: Send },
              { id: 'gates', label: 'Gate Simulator', icon: ShieldCheck },
              { id: 'assistant', label: 'Jennifer AI Q&A', icon: Bot },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <Icon className="w-4 h-4 text-indigo-600" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Action button */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDocModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition-colors shadow-sm"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">View Source Document</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Nav bar */}
        <div className="lg:hidden flex items-center justify-around bg-slate-100 border-t border-slate-200 p-2 overflow-x-auto">
          {[
            { id: 'monitor', label: 'Monitor', icon: Eye },
            { id: 'automation', label: 'Automation', icon: Workflow },
            { id: 'org-chart', label: 'Org Chart', icon: Users },
            { id: 'delegate', label: 'Delegate', icon: Send },
            { id: 'gates', label: 'Gates', icon: ShieldCheck },
            { id: 'assistant', label: 'AI Q&A', icon: Bot },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                  activeTab === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-indigo-600" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white py-12 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/50 via-transparent to-transparent pointer-events-none" />
        <div className="max-w-[1440px] mx-auto relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-3">
              <CheckCircle2 className="w-3.5 h-3.5" />
              完全無料組織構築 &amp; ライブ稼働中
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-white">
              【 fukuoka.website 】 Office Operations Center
            </h2>
            <p className="text-slate-300 text-sm mt-2 max-w-2xl leading-relaxed">
              Real-time operational visibility into <a href={ORG_METADATA.officialWebsite} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline font-medium">fukuoka.website</a> office automation. 
              Overarching support by <strong className="text-indigo-300">グルグルさん</strong>, <strong className="text-indigo-300">Replit</strong>, <strong className="text-indigo-300">Adobe Firefly</strong>, <strong className="text-indigo-300">Codex</strong>, and <strong className="text-indigo-300">GitHub</strong>. Neon (Gemini 4 Neon) manages Internal Audit.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shrink-0 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-current" /> Official Supporters (Overarching)
            </div>
            <div className="space-y-1.5 text-xs text-slate-200">
              <div className="flex items-center justify-between gap-4">
                <span>🤖 グルグルさん</span>
                <span className="text-emerald-300 font-mono text-[11px]">アプリ構築・開発支援</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>⚡ Replit</span>
                <span className="text-indigo-300 font-mono text-[11px]">アプリケーション開発・実行環境の支援</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>🎨 Adobe Firefly</span>
                <span className="text-amber-300 font-mono text-[11px]">画像・ビジュアル制作支援</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>💻 Codex</span>
                <span className="text-cyan-300 font-mono text-[11px]">コード作成・開発支援</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>🐙 GitHub</span>
                <span className="text-purple-300 font-mono text-[11px]">データ管理と保守</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">
        {activeTab === 'monitor' && <LiveOperationsMonitor />}
        {activeTab === 'automation' && <OfficeAutomationRoadmap />}
        {activeTab === 'org-chart' && <OrgChartGrid onSelectMember={setSelectedMember} />}
        {activeTab === 'delegate' && <AgentDelegationPanel />}
        {activeTab === 'gates' && <GateSimulator />}
        {activeTab === 'assistant' && <AiAssistantChat />}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-4 sm:px-6 text-center text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-700">{ORG_METADATA.systemName}</span>
            <span>— {ORG_METADATA.projectName} (完全無料組織構築・ライブ稼働モニター)</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={ORG_METADATA.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" /> fukuoka.website
            </a>
            <span>•</span>
            <span>Supported by グルグルさん, Replit, Adobe Firefly, Codex &amp; GitHub</span>
            <button
              onClick={() => setIsDocModalOpen(true)}
              className="text-indigo-600 font-semibold hover:underline"
            >
              View Spec PDF
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <MemberModal member={selectedMember} onClose={() => setSelectedMember(null)} />
      <DocumentViewerModal isOpen={isDocModalOpen} onClose={() => setIsDocModalOpen(false)} />
    </div>
  );
};
