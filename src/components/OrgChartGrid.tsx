import React, { useState } from 'react';
import { ORG_METADATA, type OrgMember } from '../data/orgChartData';
import {
  Search,
  Cpu,
  ArrowRight,
  Sparkles,
  Filter,
  Plus,
  CloudUpload,
  Table,
  Network,
  Download,
} from 'lucide-react';
import { INTERNAL_MODE_LABEL, INTERNAL_SEAT_LIMIT } from '../utils/billing';
import { useLanguage } from '../i18n';
import { memberDisplayModelOrTool, memberDisplaySummary, memberDisplayTitle } from '../utils/memberI18n';
import assiePortrait from '../assets/images/assie_combined_portrait_1797765973023.jpg';

interface OrgChartGridProps {
  members: OrgMember[];
  canEdit?: boolean;
  isSignedIn?: boolean;
  isSavingCloud?: boolean;
  cloudMemberCount?: number;
  seatLimit?: number;
  onSelectMember: (member: OrgMember) => void;
  onRequestAddMember?: () => void;
  onSaveToCloud?: () => void;
}

const CATEGORY_LABELS: Record<OrgMember['category'], string> = {
  executive: '経営・統括',
  'ai-core': 'AI中核',
  operations: '営業・実務',
  support: '事務・文書',
  audit: '内部監査',
};

export const OrgChartGrid: React.FC<OrgChartGridProps> = ({
  members,
  canEdit = false,
  isSignedIn = false,
  isSavingCloud = false,
  cloudMemberCount = 0,
  seatLimit = INTERNAL_SEAT_LIMIT,
  onSelectMember,
  onRequestAddMember,
  onSaveToCloud,
}) => {
  const language = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'tree' | 'table'>('tree');

  const filteredMembers = members.filter((m) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      m.name.toLowerCase().includes(q) ||
      m.title.toLowerCase().includes(q) ||
      m.modelOrTool.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q);

    const matchesCategory = categoryFilter === 'all' || m.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const president = members.find((m) => m.id === 'assie');
  const commander = members.find((m) => m.id === 'jennifer');
  const vpTech = members.find((m) => m.id === 'muse');

  const otherMembers = filteredMembers.filter(
    (m) => m.id !== 'assie' && m.id !== 'jennifer' && m.id !== 'muse'
  );

  const handleExportCsv = () => {
    const header = ['id', 'name', 'title', 'category', 'modelOrTool', 'reportsTo', 'summary'];
    const escapeCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const rows = filteredMembers.map((m) =>
      [m.id, m.name, m.title, m.category, m.modelOrTool, m.reportsTo || '', m.summary]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `office-org-chart-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Compact Operations & Cloud Sync Action Bar */}
      <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-slate-900">組織図・役割一覧</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-900">
              登録: <span className="font-mono tabular-nums">{members.length}</span> /{' '}
              <span className="font-mono tabular-nums">{seatLimit}</span> 名
            </span>
            <span aria-hidden="true">·</span>
            <span>{INTERNAL_MODE_LABEL}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isSignedIn
                ? cloudMemberCount > 0
                  ? 'Firestore同期中'
                  : 'ログイン済（未クラウド保存）'
                : 'ローカル閲覧中'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            ツリー／業務一覧の切替やカード選択で、Manus含む稼働メンバーと支援関係を確認できます。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'tree'}
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'tree' ? 'bg-white text-slate-900 border-emerald-400 shadow-xs' : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              組織ツリー
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-slate-900 border-emerald-400 shadow-xs' : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              業務台帳一覧
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:border-emerald-500 text-xs font-semibold whitespace-nowrap"
            title="CSVファイルをダウンロード"
          >
            <Download className="w-3.5 h-3.5" />
            CSV出力
          </button>

          {canEdit && onRequestAddMember && (
            <button
              type="button"
              onClick={onRequestAddMember}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              メンバー追加
            </button>
          )}

          {isSignedIn && canEdit && onSaveToCloud && (
            <button
              type="button"
              disabled={isSavingCloud}
              onClick={onSaveToCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 whitespace-nowrap"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {isSavingCloud ? '保存中...' : 'クラウド保存'}
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={language === 'en' ? 'Search by member name, title, or tool (GPT, Gemini, Claude, Copilot, etc.)...' : 'メンバー名・役職・使用ツール（GPT, Gemini, Claude, Copilot等）で検索...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <Filter className="w-4 h-4 text-slate-400 shrink-0 ml-1 mr-1" />
          {[
            { id: 'all', label: 'すべて' },
            { id: 'executive', label: '経営・統括' },
            { id: 'ai-core', label: 'AI中核' },
            { id: 'operations', label: '営業・実務' },
            { id: 'support', label: '事務・文書' },
            { id: 'audit', label: '内部監査' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-slate-900 text-white border-emerald-400 shadow-sm'
                  : 'bg-slate-100 text-slate-600 border-transparent hover:border-emerald-500'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">氏名 / エージェント</th>
                  <th className="py-3 px-4 font-semibold">状態</th>
                  <th className="py-3 px-4 font-semibold">役職</th>
                  <th className="py-3 px-4 font-semibold">部門</th>
                  <th className="py-3 px-4 font-semibold">ツール / 役割基盤</th>
                  <th className="py-3 px-4 font-semibold">報告先</th>
                  <th className="py-3 px-4 font-semibold text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="border border-transparent hover:border-emerald-500 transition-all">
                    <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">{m.name}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {m.id === 'muse' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          未稼働
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          稼働中
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{memberDisplayTitle(m, language)}</td>
                    <td className="py-3 px-4 text-slate-600">{CATEGORY_LABELS[m.category] || m.category}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {m.id === 'neon'
                        ? (language === 'en' ? 'GPT Plugin' : 'GPT プラグイン')
                        : memberDisplayModelOrTool(m, language)}
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-mono">{m.reportsTo || '—'}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectMember(m)}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        詳細 / 編集
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      検索条件に一致するメンバーが見つかりません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Hierarchical Org Tree View */
        <div className="space-y-8">
          {/* Tier 1: President & Commander-in-Chief (assie) */}
          {president && (categoryFilter === 'all' || categoryFilter === 'executive') && (
            <div className="flex flex-col items-center">
              <div
                onClick={() => onSelectMember(president)}
                className="w-full max-w-md bg-gradient-to-br from-emerald-900 to-slate-900 text-white p-6 rounded-2xl shadow-xl border border-emerald-500/30 cursor-pointer hover:scale-[1.01] transition-transform group relative overflow-hidden"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold tracking-wider mb-2">
                      {memberDisplayTitle(president, language)}
                    </span>
                    <h3 className="text-2xl font-bold font-display group-hover:text-emerald-300 transition-colors">
                      {president.name}
                    </h3>
                    <p className="text-slate-300 text-sm mt-1">{memberDisplaySummary(president, language)}</p>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 overflow-hidden shadow-md shrink-0 relative">
                    <img
                      src={assiePortrait}
                      alt={president.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap gap-2">
                  <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                    🔒 クレジット解禁
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                    🚀 外部送信（社長Go）
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-emerald-200 font-medium">
                    ⚙️ 実装段階（総司令Go）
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
                style={{ borderColor: '#00BFFF', borderWidth: 2 }}
                className="bg-white p-6 rounded-2xl shadow-md border border-slate-200 hover:border-emerald-500 cursor-pointer transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold tracking-wider">
                      GPT · {memberDisplayTitle(commander, language)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        稼働中
                      </span>
                      <Sparkles className="w-4 h-4 text-indigo-500" />
                    </div>
                  </div>
                  <h4 className="text-xl font-bold font-display text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {commander.name}
                  </h4>
                  <p className="text-slate-600 text-sm mt-2">{memberDisplaySummary(commander, language)}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>経理を Ashi-ne, と共同担当</span>
                  <span className="text-indigo-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    詳細を見る <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            )}

            {vpTech && (categoryFilter === 'all' || categoryFilter === 'executive') && (
              <div
                onClick={() => onSelectMember(vpTech)}
                style={{ borderColor: '#00BFFF', borderWidth: 2 }}
                className="bg-white p-6 rounded-2xl shadow-md border border-slate-200 hover:border-emerald-500 cursor-pointer transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold tracking-wider">
                      {memberDisplayTitle(vpTech, language)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        未稼働
                      </span>
                      <Cpu className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>
                  <h4 className="text-xl font-bold font-display text-slate-900 group-hover:text-blue-600 transition-colors">
                    {vpTech.name}
                  </h4>
                  <p className="text-slate-600 text-sm mt-2">{memberDisplaySummary(vpTech, language)}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>保管・版管理・自動化実行層</span>
                  <span className="text-blue-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    詳細を見る <ArrowRight className="w-3.5 h-3.5" />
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {otherMembers.map((member) => (
              <div
                key={member.id}
                onClick={() => onSelectMember(member)}
                style={{ borderColor: '#07B123', borderWidth: 2 }}
                className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-emerald-500 cursor-pointer transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span style={member.id === 'neon' ? { border: '2px solid #07B123' } : undefined} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold tracking-wide truncate max-w-[170px]">
                      {member.id === 'neon'
                        ? (language === 'en' ? 'GPT Plugin' : 'GPT プラグイン')
                        : memberDisplayModelOrTool(member, language)}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        稼働中
                      </span>
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[11px] ${member.avatarColor}`}>
                        {member.id === 'sakana-kun' ? 'さ' : member.name.slice(0, 2)}
                      </span>
                    </div>
                  </div>
                  <h4 className="text-lg font-bold font-display text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {member.name}
                  </h4>
                  <p className="text-xs font-medium text-slate-500 mb-2">{memberDisplayTitle(member, language)}</p>
                  <p className="text-slate-600 text-xs leading-relaxed line-clamp-2">{memberDisplaySummary(member, language)}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span className="truncate max-w-[180px]">
                    報告先: {members.find((m) => m.id === member.reportsTo)?.name || 'あっしぃ ,'}
                  </span>
                  <span className="text-indigo-600 font-medium flex items-center gap-1 group-hover:translate-x-1 transition-transform shrink-0">
                    詳細を見る <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Organization-wide Supporters Strip (グルグルさん等) */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">公式全体サポーター（組織横断支援）</h4>
                <p className="text-[11px] text-slate-500">組織図全体のアプリ構築・開発・デザイン・保守を支える公式サポート基盤です。</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                全体連携稼働中
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {ORG_METADATA.supporters.map((sup) => (
                <div
                  key={sup.name}
                  style={{ borderColor: '#FF8C00', borderWidth: 2 }}
                  className="bg-white border border-slate-200/90 rounded-xl p-3 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{sup.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{sup.role}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    稼働中
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
