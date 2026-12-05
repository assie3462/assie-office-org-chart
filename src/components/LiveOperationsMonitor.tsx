import React, { useState, useEffect } from 'react';
import { ORG_MEMBERS, ORG_METADATA } from '../data/orgChartData';
import { Activity, Play, CheckCircle2, ShieldCheck, Globe, Cpu, RefreshCw, Zap, Server, Terminal, Eye } from 'lucide-react';

interface LogItem {
  id: string;
  time: string;
  agent: string;
  action: string;
  type: 'success' | 'audit' | 'gate' | 'supporter' | 'info';
}

export const LiveOperationsMonitor: React.FC = () => {
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [logs, setLogs] = useState<LogItem[]>([
    {
      id: 'log-1',
      time: new Date().toLocaleTimeString(),
      agent: 'Jennifer',
      action: 'Synchronized office workflow with fukuoka.website central hub.',
      type: 'success',
    },
    {
      id: 'log-2',
      time: new Date(Date.now() - 3000).toLocaleTimeString(),
      agent: 'Neon (Internal Audit)',
      action: 'Completed routine compliance verification (Zero-cost audit check passed).',
      type: 'audit',
    },
    {
      id: 'log-3',
      time: new Date(Date.now() - 6000).toLocaleTimeString(),
      agent: 'Replit & Codex',
      action: 'Overarching support: infrastructure heartbeat & code sync verified.',
      type: 'supporter',
    },
    {
      id: 'log-4',
      time: new Date(Date.now() - 10000).toLocaleTimeString(),
      agent: 'assie (President)',
      action: 'Two-tier gate (二段の鍵) operational standby mode ready.',
      type: 'gate',
    },
  ]);

  const [metrics, setMetrics] = useState({
    tasksProcessed: 142,
    activeAgents: ORG_MEMBERS.length + 1, // including Neon
    systemLoad: '1.2%',
    uptime: '99.99%',
  });

  // Simulated live log ticker
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      const randomAgents = [
        { name: 'Jenny (Research)', action: 'Gathered market insights using 7-item format for fukuoka.website.' },
        { name: 'Chloe (Docs)', action: 'Updated internal company documentation and specs.' },
        { name: 'Rain (Dev)', action: 'Committed feature code branch under two-tier gate review.' },
        { name: 'Manus (Execution)', action: 'Executed authorized daily operational task queue.' },
        { name: 'Adobe Firefly (Supporter)', action: 'Generated creative visual assets for website banner.' },
        { name: 'Neon (Internal Audit)', action: 'Verified security and operational integrity of active workflows.' },
        { name: 'Reed_Mow (Sales)', action: 'Synced sales email outreach templates with /sales-mail.' },
      ];
      const selected = randomAgents[Math.floor(Math.random() * randomAgents.length)];
      const types: ('success' | 'audit' | 'gate' | 'supporter' | 'info')[] = ['success', 'audit', 'supporter', 'info'];
      const chosenType = types[Math.floor(Math.random() * types.length)];

      const newLog: LogItem = {
        id: `log-${Date.now()}`,
        time: new Date().toLocaleTimeString(),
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
      time: new Date().toLocaleTimeString(),
      agent: 'assie (President & Command)',
      action: 'Manually triggered full fukuoka.website automation sync cycle.',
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-3">
            <Eye className="w-3.5 h-3.5 animate-pulse" /> Live Operations Monitor (リアルタイム稼働モニター)
          </div>
          <h3 className="text-2xl sm:text-3xl font-bold font-display">Office Automation Live Status</h3>
          <p className="text-slate-300 text-sm mt-1 max-w-xl">
            Visual telemetry dashboard displaying real-time agent execution, internal audit checks by Neon, and overarching supporter telemetry centered on <a href={ORG_METADATA.officialWebsite} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline">fukuoka.website</a>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm ${
              isRunning ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-amber-600 text-white hover:bg-amber-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-white animate-ping' : 'bg-white'}`} />
            {isRunning ? 'Live Monitoring Active' : 'Monitor Paused'}
          </button>
          <button
            onClick={handleManualTrigger}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Trigger Sync Cycle
          </button>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
            🟢
          </div>
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">System Status</span>
            <h4 className="text-lg font-bold font-display text-slate-900">Fully Operational</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg">
            ⚡
          </div>
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Tasks Completed</span>
            <h4 className="text-lg font-bold font-display text-slate-900">{metrics.tasksProcessed} Cycles</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-lg">
            🛡️
          </div>
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Internal Audit (Neon)</span>
            <h4 className="text-lg font-bold font-display text-slate-900">Compliant (Zero Cost)</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-lg">
            🌐
          </div>
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">fukuoka.website Hub</span>
            <h4 className="text-lg font-bold font-display text-slate-900">100% Synced</h4>
          </div>
        </div>
      </div>

      {/* Active Agents & Supporters Status Grid */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-lg font-bold font-display text-slate-900">Active AI Agents &amp; Overarching Supporters</h4>
            <p className="text-xs text-slate-500">Live operational status across all organization members and supporters.</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            All Systems Normal
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Neon (Internal Audit) */}
          <div className="p-4 rounded-xl bg-purple-50/50 border border-purple-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold text-xs">
                Ne
              </div>
              <div>
                <h5 className="text-sm font-bold text-slate-900">Neon</h5>
                <span className="text-[11px] text-purple-700 font-medium">Internal Audit (Gemini 4 Neon)</span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" /> Active
            </span>
          </div>

          {/* Org Members */}
          {ORG_MEMBERS.map((m) => (
            <div key={m.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs ${m.avatarColor}`}>
                  {m.name.slice(0, 2)}
                </div>
                <div>
                  <h5 className="text-sm font-bold text-slate-900">{m.name}</h5>
                  <span className="text-[11px] text-slate-500 font-medium">{m.modelOrTool}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> Operational
              </span>
            </div>
          ))}

          {/* Supporters */}
          {ORG_METADATA.supporters.map((sup, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                  🤝
                </div>
                <div>
                  <h5 className="text-sm font-bold text-slate-900">{sup.name}</h5>
                  <span className="text-[11px] text-indigo-700 font-medium">{sup.role}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> Supporting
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
            <h4 className="text-base font-bold font-display">Live Office Automation Event Stream</h4>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>Hub: fukuoka.website</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </div>
        </div>

        <div className="space-y-2.5 font-mono text-xs max-h-80 overflow-y-auto pr-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-start justify-between gap-4 animate-fadeIn"
            >
              <div className="flex items-start gap-3">
                <span className="text-slate-400 text-[11px] shrink-0">{log.time}</span>
                <div>
                  <span className="text-emerald-400 font-bold mr-2">[{log.agent}]</span>
                  <span className="text-slate-200">{log.action}</span>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  log.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : log.type === 'audit'
                    ? 'bg-purple-500/20 text-purple-300'
                    : log.type === 'supporter'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {log.type}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
