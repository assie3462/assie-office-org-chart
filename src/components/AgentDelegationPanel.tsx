import React, { useState } from 'react';
import { ORG_MEMBERS, type OrgMember } from '../data/orgChartData';
import { Send, Bot, User, Loader2, Sparkles, ShieldCheck, CheckCircle2, FileCode, Search, FileText, Cpu, ArrowRight } from 'lucide-react';

interface DelegatedTask {
  id: string;
  agentName: string;
  agentTool: string;
  taskPrompt: string;
  resultText: string;
  requiresGate: string;
  timestamp: string;
}

export const AgentDelegationPanel: React.FC = () => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>('jennifer');
  const [taskPrompt, setTaskPrompt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [tasks, setTasks] = useState<DelegatedTask[]>([]);
  const [activeTab, setActiveTab] = useState<'delegate' | 'ledger'>('delegate');

  const selectedAgent = ORG_MEMBERS.find((m) => m.id === selectedAgentId) || ORG_MEMBERS[1];

  const samplePrompts: Record<string, string[]> = {
    jennifer: [
      'Design architectural roadmap for Q1 2027 project expansion',
      'Review and approve multi-agent resource allocation',
    ],
    jenny: [
      'Gather market research on top 3 AI workflow competitors using 7-item format',
      'Collect materials on recent LLM orchestration benchmarks',
    ],
    chloe: [
      'Prepare internal documentation and specs for Project Universal Jennifer',
      'Draft standard operating procedure for office document maintenance',
    ],
    rain: [
      'Implement React feature component for secure user authentication',
      'Draft pull request code for real-time dashboard analytics',
    ],
    manus: [
      'Execute routine daily operational tasks within authorized scope',
      'Run scheduled verification check on system routines',
    ],
    'sakana-kun': [
      'Design experimental evaluation matrix for model response accuracy',
      'Perform self-verification audit on automated agent outputs',
    ],
    'reed-mow': [
      'Draft sales outreach email campaign for /sales-mail page',
      'Prepare prospect follow-up message templates',
    ],
    muse: [
      'Check Git version control status and backup storage integrity',
      'Optimize automation execution pipeline scripts',
    ],
    'ashi-ne': [
      'Organize monthly financial vouchers and admin records',
      'Log administrative expense receipts for Jennifer co-review',
    ],
    assie: [
      'Review credit release request for cloud infrastructure upgrade',
      'Authorize external transmission for partner press release',
    ],
  };

  const currentPrompts = samplePrompts[selectedAgentId] || [
    'Execute assigned operational task within authorized scope',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskPrompt.trim() || loading) return;

    const promptText = taskPrompt.trim();
    setTaskPrompt('');
    setLoading(true);

    try {
      const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
      const res = await fetch(`${apiBaseUrl}/api/agent-task`, {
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
          timestamp: new Date().toLocaleTimeString(),
        };
        setTasks((prev) => [newTask, ...prev]);
        setActiveTab('ledger');
      } else {
        alert(data.error || 'Failed to delegate task to agent.');
      }
    } catch (err) {
      alert('Network error communicating with agent server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            AI Agent Delegation &amp; Work Products
          </div>
          <h3 className="text-2xl font-bold font-display">Task Delegation Center</h3>
          <p className="text-xs text-slate-300 mt-1">
            Dispatch tasks directly to Jennifer, Jenny, Chloe, Rain, Manus, and other office specialists.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center bg-slate-800 p-1.5 rounded-xl border border-slate-700">
          <button
            onClick={() => setActiveTab('delegate')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'delegate' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            New Delegation
          </button>
          <button
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'ledger' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>Task Ledger</span>
            {tasks.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px] font-bold">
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
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Target Agent / Role
            </label>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2">
              {ORG_MEMBERS.map((member) => (
                <div
                  key={member.id}
                  onClick={() => setSelectedAgentId(member.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                    selectedAgentId === member.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                        selectedAgentId === member.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {member.name.slice(0, 2)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold font-display">{member.name}</h4>
                      <p
                        className={`text-[11px] truncate max-w-[160px] ${
                          selectedAgentId === member.id ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {member.title}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-1 rounded-md font-mono ${
                      selectedAgentId === member.id ? 'bg-white/10 text-indigo-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {member.modelOrTool}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Task Prompt & Preset Prompts */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                    {selectedAgent.name.slice(0, 2)}
                  </span>
                  <div>
                    <h4 className="text-base font-bold font-display text-slate-900">{selectedAgent.name}</h4>
                    <p className="text-xs text-slate-500">{selectedAgent.title} • {selectedAgent.modelOrTool}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  Ready for Task
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">{selectedAgent.summary}</p>

              {/* Preset Prompts */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Suggested Task Templates
                </span>
                <div className="space-y-2">
                  {currentPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => setTaskPrompt(prompt)}
                      className="w-full text-left p-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-100 hover:border-slate-300 transition-all flex items-center justify-between group shadow-2xs"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-indigo-600 group-hover:translate-x-1 transition-transform shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Task Submission Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Custom Task Instructions / Prompt
                </label>
                <textarea
                  rows={4}
                  placeholder={`Enter specific task instructions for ${selectedAgent.name}...`}
                  value={taskPrompt}
                  onChange={(e) => setTaskPrompt(e.target.value)}
                  className="w-full p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-400">
                  Gate Requirement: <strong className="text-slate-700">Two-Tier Protocol</strong>
                </span>
                <button
                  type="submit"
                  disabled={loading || !taskPrompt.trim()}
                  className="px-6 py-3 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Delegating Task...</span>
                    </>
                  ) : (
                    <>
                      <span>Dispatch to {selectedAgent.name}</span>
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
              <h4 className="text-lg font-bold font-display text-slate-900">Delegated Task History &amp; Results</h4>
              <p className="text-xs text-slate-500">Review work products and gate approval requirements generated by agents.</p>
            </div>
            <button
              onClick={() => setActiveTab('delegate')}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors shadow-xs"
            >
              + New Delegation
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 rounded-2xl border border-slate-200/80">
              <Bot className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h5 className="text-base font-bold text-slate-700">No tasks delegated yet</h5>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Select an agent from the org chart and dispatch your first task instructions.
              </p>
              <button
                onClick={() => setActiveTab('delegate')}
                className="mt-4 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors"
              >
                Start Task Delegation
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
                        Gate: {task.requiresGate}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Completed
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                      Task Prompt
                    </span>
                    <p className="text-sm font-medium text-slate-800 bg-white p-3.5 rounded-xl border border-slate-200">
                      {task.taskPrompt}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                      Agent Work Product Output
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
