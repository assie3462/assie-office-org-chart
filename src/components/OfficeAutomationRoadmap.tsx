import React, { useState, useEffect } from 'react';
import { ORG_MEMBERS, ORG_METADATA } from '../data/orgChartData';
import { Globe, CheckCircle2, Clock, Circle, ArrowRight, Sparkles, ShieldCheck, Cpu, Layers, Workflow, Check } from 'lucide-react';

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

const STORAGE_KEY = 'assie-automation-phases-v1';

const INITIAL_PHASES: AutomationPhase[] = [
  {
    id: 'phase-1',
    phaseNumber: 1,
    title: 'Phase 1: fukuoka.website Foundation & Core Setup',
    subtitle: 'Core Hub Infrastructure & Data Ingestion',
    description: 'Establish https://www.fukuoka.website/ as the central office nexus, linking Jenny (research data) and Ashi-ne (vouchers/records) to foundational database pipelines.',
    status: 'completed',
    primaryAgentIds: ['jennifer', 'jenny', 'ashi-ne'],
    supporterInvolvement: ['Replit (Infrastructure Hosting)', 'グルグルさん (App Architecture)'],
    deliverables: ['fukuoka.website core deployment', '7-item research format pipeline', 'Initial financial ledger sync'],
  },
  {
    id: 'phase-2',
    phaseNumber: 2,
    title: 'Phase 2: Multi-Agent Workflow & Two-Tier Gate Automation',
    subtitle: 'Automated Task Routing & Gate Compliance',
    description: 'Implement automated task delegation across AI specialists (Rain for code, Chloe for docs, Reed_Mow for sales) governed by President assie’s Two-Tier Gates (二段の鍵).',
    status: 'in-progress',
    primaryAgentIds: ['assie', 'jennifer', 'rain', 'chloe', 'reed-mow'],
    supporterInvolvement: ['Codex (Code Sync)', 'Neon (Internal Audit Oversight)'],
    deliverables: ['Two-Tier Gate automated verification', '/sales-mail outreach pipeline', 'Automated code review & PR merging'],
  },
  {
    id: 'phase-3',
    phaseNumber: 3,
    title: 'Phase 3: Creative, R&D & Supporter Ecosystem Expansion',
    subtitle: 'Visual Asset Generation & Advanced Experimentation',
    description: 'Scale visual content generation with Adobe Firefly, integrate R&D evaluations from Sakana-kun, and leverage Replit/Codex for continuous delivery.',
    status: 'not-started',
    primaryAgentIds: ['sakana-kun', 'muse', 'manus'],
    supporterInvolvement: ['Adobe Firefly (Visual Asset Pipeline)', 'Codex (Dev Automation)', 'Replit (Runtime Scaling)'],
    deliverables: ['Automated marketing asset generation', 'Sakana AI self-verification loops', 'Operational task execution routines'],
  },
  {
    id: 'phase-4',
    phaseNumber: 4,
    title: 'Phase 4: Full Autonomous fukuoka.website Operations',
    subtitle: 'End-to-End Autonomous Office Ecosystem',
    description: 'Achieve fully autonomous office operations where fukuoka.website synchronizes incoming client requests, executes multi-agent workflows, and passes internal audit via Neon.',
    status: 'not-started',
    primaryAgentIds: ['assie', 'jennifer', 'neon', 'manus'],
    supporterInvolvement: ['All Overarching Supporters (グルグルさん, Replit, Adobe Firefly, Codex)'],
    deliverables: ['Fully autonomous fukuoka.website dashboard', 'Continuous Neon internal audit auditing', 'Zero-touch sales-mail & execution workflows'],
  },
];

export const OfficeAutomationRoadmap: React.FC = () => {
  const [phases, setPhases] = useState<AutomationPhase[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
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
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-3">
              <Globe className="w-3.5 h-3.5" /> fukuoka.website Automation Hub
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold font-display">Office Automation Roadmap</h3>
            <p className="text-slate-300 text-sm mt-2 max-w-2xl leading-relaxed">
              Official office automation roadmap centered around{' '}
              <a
                href={ORG_METADATA.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 font-semibold underline hover:text-emerald-300"
              >
                fukuoka.website
              </a>
              , orchestrating AI agents, internal audit (Neon), and overarching supporters.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/10 shrink-0 space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block">Roadmap Progress</span>
            <div className="text-2xl font-bold font-display text-emerald-400">
              {phases.filter((p) => p.status === 'completed').length} / {phases.length} Phases Completed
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
                        ? 'bg-indigo-600 text-white animate-pulse'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    0{phase.phaseNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800'
                            : isInProgress
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {phase.status === 'completed' && 'Completed'}
                        {phase.status === 'in-progress' && 'In Progress (Current)'}
                        {phase.status === 'not-started' && 'Not Started'}
                      </span>
                      <span className="text-xs text-slate-400">• {phase.subtitle}</span>
                    </div>
                    <h4 className="text-xl font-bold font-display text-slate-900">{phase.title}</h4>
                  </div>
                </div>

                {/* Status Toggle */}
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start md:self-auto">
                  {(['not-started', 'in-progress', 'completed'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(phase.id, st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                        phase.status === st
                          ? st === 'completed'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : st === 'in-progress'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st.replace('-', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description & Details */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-6">
                <div className="lg:col-span-2 space-y-4">
                  <p className="text-slate-700 text-sm leading-relaxed">{phase.description}</p>

                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      Key Deliverables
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
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      Assigned AI Agents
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
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      Overarching Supporters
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
