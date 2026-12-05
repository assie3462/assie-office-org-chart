import React, { useState } from 'react';
import { ORG_MEMBERS, type OrgMember } from '../data/orgChartData';
import { Search, ShieldAlert, Cpu, User, ArrowRight, Sparkles, Filter } from 'lucide-react';

interface OrgChartGridProps {
  onSelectMember: (member: OrgMember) => void;
}

export const OrgChartGrid: React.FC<OrgChartGridProps> = ({ onSelectMember }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filteredMembers = ORG_MEMBERS.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.modelOrTool.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.summary.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === 'all' || m.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const president = ORG_MEMBERS.find((m) => m.id === 'assie');
  const commander = ORG_MEMBERS.find((m) => m.id === 'jennifer');
  const vpTech = ORG_MEMBERS.find((m) => m.id === 'muse');

  const otherMembers = filteredMembers.filter(
    (m) => m.id !== 'assie' && m.id !== 'jennifer' && m.id !== 'muse'
  );

  return (
    <div className="space-y-8">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search agents, tools (GPT, Gemini, Claude, Copilot), or roles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <Filter className="w-4 h-4 text-slate-400 shrink-0 ml-1 mr-1" />
          {[
            { id: 'all', label: 'All Roles' },
            { id: 'executive', label: 'Leadership' },
            { id: 'ai-core', label: 'AI Core' },
            { id: 'operations', label: 'Operations & Sales' },
            { id: 'support', label: 'Support & Admin' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                categoryFilter === cat.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hierarchical Org Tree View */}
      <div className="space-y-8">
        {/* Tier 1: President & Commander-in-Chief (assie) */}
        {president && (categoryFilter === 'all' || categoryFilter === 'executive') && (
          <div className="flex flex-col items-center">
            <div
              onClick={() => onSelectMember(president)}
              className="w-full max-w-md bg-gradient-to-br from-emerald-900 to-slate-900 text-white p-6 rounded-2xl shadow-xl border border-emerald-500/30 cursor-pointer hover:scale-[1.01] transition-transform group relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
                    社長・総司令 (President & Commander)
                  </span>
                  <h3 className="text-2xl font-bold font-display group-hover:text-emerald-300 transition-colors">
                    {president.name}
                  </h3>
                  <p className="text-slate-300 text-sm mt-1">{president.summary}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300 font-bold font-display text-xl shrink-0">
                  👑
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap gap-2">
                <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                  🔒 クレジット解禁 (Credit Release)
                </span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                  🚀 外部送信 (President Go)
                </span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                  ⚙️ 実装段階 (Implementation)
                </span>
              </div>
            </div>

            {/* Connecting line */}
            <div className="w-0.5 h-8 bg-slate-300 my-2" />
          </div>
        )}

        {/* Tier 2: Leadership Support (Jennifer & Muse) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {commander && (categoryFilter === 'all' || categoryFilter === 'ai-core' || categoryFilter === 'executive') && (
            <div
              onClick={() => onSelectMember(commander)}
              className="bg-white p-6 rounded-2xl shadow-md border border-slate-200 hover:border-indigo-500 cursor-pointer hover:shadow-lg transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-wider">
                    GPT • 司令塔・企画
                  </span>
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                </div>
                <h4 className="text-xl font-bold font-display text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {commander.name}
                </h4>
                <p className="text-slate-600 text-sm mt-2">{commander.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Co-Manages Accounting w/ Ashi-ne</span>
                <span className="text-indigo-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  View <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          )}

          {vpTech && (categoryFilter === 'all' || categoryFilter === 'executive') && (
            <div
              onClick={() => onSelectMember(vpTech)}
              className="bg-white p-6 rounded-2xl shadow-md border border-slate-200 hover:border-blue-500 cursor-pointer hover:shadow-lg transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold uppercase tracking-wider">
                    副社長・技術実行
                  </span>
                  <Cpu className="w-4 h-4 text-blue-500" />
                </div>
                <h4 className="text-xl font-bold font-display text-slate-900 group-hover:text-blue-600 transition-colors">
                  {vpTech.name}
                </h4>
                <p className="text-slate-600 text-sm mt-2">{vpTech.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Storage, Git & Automation</span>
                <span className="text-blue-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  View <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Connecting branch divider */}
        <div className="max-w-4xl mx-auto flex items-center justify-center">
          <div className="w-full h-px bg-slate-200 my-4" />
        </div>

        {/* Tier 3: Operational & Specialist Teams */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {otherMembers.map((member) => (
            <div
              key={member.id}
              onClick={() => onSelectMember(member)}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-slate-400 hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold tracking-wide">
                    {member.modelOrTool}
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600 font-bold text-xs">
                    {member.name.slice(0, 2)}
                  </span>
                </div>
                <h4 className="text-lg font-bold font-display text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {member.name}
                </h4>
                <p className="text-xs font-medium text-slate-500 mb-2">{member.title}</p>
                <p className="text-slate-600 text-xs leading-relaxed line-clamp-2">{member.summary}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span className="truncate max-w-[180px]">Reports to: {member.reportsTo || 'assie'}</span>
                <span className="text-indigo-600 font-medium flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Inspect <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
