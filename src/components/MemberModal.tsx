import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Cpu, CheckCircle2, Pencil, Trash2, Save, Lock } from 'lucide-react';
import type { OrgMember } from '../data/orgChartData';
import { useLanguage } from '../i18n';
import { memberDisplayDetails, memberDisplayModelOrTool, memberDisplayPermissions, memberDisplaySummary, memberDisplayTitle } from '../utils/memberI18n';

interface MemberModalProps {
  member: OrgMember | null;
  isCreating?: boolean;
  canEdit?: boolean;
  allMembers?: OrgMember[];
  onClose: () => void;
  onSaveMember?: (member: OrgMember, isNew: boolean) => Promise<void> | void;
  onDeleteMember?: (member: OrgMember) => Promise<void> | void;
}

const AVATAR_COLORS = [
  { label: 'エメラルド', value: 'bg-emerald-600 text-white' },
  { label: 'インディゴ', value: 'bg-indigo-600 text-white' },
  { label: 'ブルー', value: 'bg-blue-600 text-white' },
  { label: 'スレート', value: 'bg-slate-800 text-white' },
  { label: 'パープル', value: 'bg-purple-600 text-white' },
  { label: 'アンバー', value: 'bg-amber-600 text-white' },
  { label: 'ローズ', value: 'bg-rose-600 text-white' },
  { label: 'シアン', value: 'bg-cyan-600 text-white' },
];

export const MemberModal: React.FC<MemberModalProps> = ({
  member,
  isCreating = false,
  canEdit = false,
  allMembers = [],
  onClose,
  onSaveMember,
  onDeleteMember,
}) => {
  const language = useLanguage();
  const [isEditing, setIsEditing] = useState(isCreating);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<OrgMember['category']>('operations');
  const [roleType, setRoleType] = useState<OrgMember['roleType']>('execution');
  const [modelOrTool, setModelOrTool] = useState('');
  const [summary, setSummary] = useState('');
  const [detailsText, setDetailsText] = useState('');
  const [permissionsText, setPermissionsText] = useState('');
  const [reportsTo, setReportsTo] = useState('assie');
  const [avatarColor, setAvatarColor] = useState('bg-slate-800 text-white');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    if (isCreating) {
      setIsEditing(true);
      setName('');
      setTitle('');
      setCategory('operations');
      setRoleType('execution');
      setModelOrTool('General Agent');
      setSummary('');
      setDetailsText('');
      setPermissionsText('Task Execution');
      setReportsTo('assie');
      setAvatarColor('bg-indigo-600 text-white');
    } else if (member) {
      setIsEditing(false);
      setName(member.name);
      setTitle(member.title);
      setCategory(member.category);
      setRoleType(member.roleType);
      const normalizedModel =
        member.id === 'neon' || /gemini\s*4\s*neon/i.test(member.modelOrTool || '')
          ? 'GPT プラグイン'
          : member.modelOrTool;
      setModelOrTool(normalizedModel);
      setSummary(member.summary);
      setDetailsText(member.details.join('\n'));
      setPermissionsText(member.permissions.join(', '));
      setReportsTo(member.reportsTo || '');
      setAvatarColor(member.avatarColor);
    }
  }, [member, isCreating]);

  if (!member && !isCreating) return null;

  const activeMember = member || {
    id: `member_${Date.now()}`,
    name: name || '新規メンバー',
    title: title || '役職未設定',
    roleType,
    category,
    modelOrTool: modelOrTool || 'General',
    summary: summary || '',
    details: [],
    permissions: [],
    reportsTo,
    avatarColor,
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !title.trim() || !summary.trim()) {
      setFormError('氏名、役職、および概要（Summary）は必須です。');
      return;
    }
    if (!onSaveMember) return;

    const updated: OrgMember = {
      id: isCreating ? `member_${Date.now()}` : activeMember.id,
      name: name.trim(),
      title: title.trim(),
      roleType,
      category,
      modelOrTool:
        activeMember.id === 'neon' || /gemini\s*4\s*neon/i.test(modelOrTool)
          ? 'GPT プラグイン'
          : (modelOrTool.trim() || 'General'),
      summary: summary.trim(),
      details: detailsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      permissions: permissionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      reportsTo: reportsTo.trim() || undefined,
      avatarColor,
    };

    setSaving(true);
    try {
      await onSaveMember(updated, isCreating);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存に失敗しました。');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!member || !onDeleteMember || member.id === 'assie') return;
    setSaving(true);
    try {
      await onDeleteMember(member);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '削除に失敗しました。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isCreating ? '新規メンバー追加' : activeMember.name}
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header banner */}
        <div className={`p-6 ${isEditing ? avatarColor : activeMember.avatarColor} flex items-start justify-between`}>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl font-bold font-display shadow-inner">
              {activeMember.id === 'sakana-kun' && !isEditing ? 'さ' : (isEditing ? name : activeMember.name).slice(0, 2).toUpperCase() || 'NW'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider">
                  <Cpu className="w-3.5 h-3.5" />
                  {isEditing
                    ? (activeMember.id === 'neon' ? 'GPT プラグイン' : (modelOrTool || 'Role Setup'))
                    : (activeMember.id === 'neon'
                        ? (language === 'en' ? 'GPT Plugin' : 'GPT プラグイン')
                        : memberDisplayModelOrTool(activeMember, language))}
                </div>
                {!isEditing && (
                  activeMember.id === 'muse' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      未稼働
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                      稼働中
                    </span>
                  )
                )}
              </div>
              <h2 className="text-2xl font-bold font-display">
                {isCreating ? '新規メンバー追加' : isEditing ? name || activeMember.name : activeMember.name}
              </h2>
              <p className="text-white/90 text-sm font-medium">
                {isEditing ? title : memberDisplayTitle(activeMember, language)}
              </p>
            </div>
          </div>
            <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-black/10 hover:border-emerald-500 text-white transition-colors"
            aria-label="モーダルを閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        {!isEditing ? (
          <>
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-400 mb-2">概要・役割説明</h3>
                <p className="text-slate-700 text-base leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {memberDisplaySummary(activeMember, language)}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-400 mb-3">主な担当業務</h3>
                <ul className="space-y-2">
                  {memberDisplayDetails(activeMember, language).map((detail, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{detail}</span>
                    </li>
                  ))}
                  {activeMember.details.length === 0 && (
                    <li className="text-xs text-slate-400">詳細項目は登録されていません。</li>
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-400 mb-3">付与権限 &amp; 承認ゲート</h3>
                <div className="flex flex-wrap gap-2">
                  {memberDisplayPermissions(activeMember, language).map((perm, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium border border-slate-200"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                      {perm}
                    </span>
                  ))}
                </div>
              </div>

              {activeMember.reportsTo && (
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>指揮系統</span>
                  <span className="font-semibold text-slate-700 tracking-wide">
                    報告先: {activeMember.reportsTo}
                  </span>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {canEdit && onSaveMember ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-medium text-xs hover:border-emerald-500 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      メンバー編集
                    </button>
                    {member && member.id !== 'assie' && onDeleteMember && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleDelete}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-medium text-xs hover:border-emerald-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        削除
                      </button>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    閲覧モード（編集権限が必要）
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-medium text-sm hover:border-emerald-500 transition-colors shadow-sm"
              >
                詳細を閉じる
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="member-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    氏名 / エージェント名 *
                  </label>
                  <input
                    id="member-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={language === 'en' ? 'e.g. Kenichi Sato' : '例: 佐藤 健一'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="member-title" className="block text-xs font-semibold text-slate-700 mb-1">
                    役職 / 担当タイトル *
                  </label>
                  <input
                    id="member-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={language === 'en' ? 'e.g. Operations Improvement Lead' : '例: 業務改善リード'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="member-category" className="block text-xs font-semibold text-slate-700 mb-1">
                    カテゴリ
                  </label>
                  <select
                    id="member-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as OrgMember['category'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="executive">Leadership (executive)</option>
                    <option value="ai-core">AI Core (ai-core)</option>
                    <option value="operations">Operations &amp; Sales (operations)</option>
                    <option value="support">Support &amp; Admin (support)</option>
                    <option value="audit">Internal Audit (audit)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="member-role-type" className="block text-xs font-semibold text-slate-700 mb-1">
                    役割タイプ
                  </label>
                  <select
                    id="member-role-type"
                    value={roleType}
                    onChange={(e) => setRoleType(e.target.value as OrgMember['roleType'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="leadership">leadership</option>
                    <option value="planning">planning</option>
                    <option value="technical">technical</option>
                    <option value="admin">admin</option>
                    <option value="sales">sales</option>
                    <option value="research">research</option>
                    <option value="rnd">rnd</option>
                    <option value="dev">dev</option>
                    <option value="docs">docs</option>
                    <option value="execution">execution</option>
                    <option value="audit">audit</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="member-tool" className="block text-xs font-semibold text-slate-700 mb-1">
                    使用モデル / ツール
                  </label>
                  <input
                    id="member-tool"
                    type="text"
                    value={modelOrTool}
                    onChange={(e) => setModelOrTool(e.target.value)}
                    placeholder={language === 'en' ? 'e.g. Gemini / Operations Support' : '例: Gemini / 業務運用サポート'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="member-reports-to" className="block text-xs font-semibold text-slate-700 mb-1">
                    報告先（上長）
                  </label>
                  <select
                    id="member-reports-to"
                    value={reportsTo}
                    onChange={(e) => setReportsTo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">なし（トップ）</option>
                    {allMembers
                      .filter((m) => m.id !== activeMember.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.id})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="member-summary" className="block text-xs font-semibold text-slate-700 mb-1">
                  役割概要（Summary）*
                </label>
                <textarea
                  id="member-summary"
                  rows={2}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={language === 'en' ? 'Briefly enter the assigned duties and scope of responsibility' : '担当業務・責任範囲を簡潔に入力してください'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="member-details" className="block text-xs font-semibold text-slate-700 mb-1">
                  主な業務内容（1行につき1項目）
                </label>
                <textarea
                  id="member-details"
                  rows={3}
                  value={detailsText}
                  onChange={(e) => setDetailsText(e.target.value)}
                  placeholder={language === 'en' ? 'e.g. Automate weekly report aggregation\nManage cross-department task progress' : '例: 週次レポートの自動集計\n部門間タスクの進行管理'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="member-perms" className="block text-xs font-semibold text-slate-700 mb-1">
                    付与権限（カンマ区切り）
                  </label>
                  <input
                    id="member-perms"
                    type="text"
                    value={permissionsText}
                    onChange={(e) => setPermissionsText(e.target.value)}
                    placeholder="Task Execution, Doc Authoring"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="member-color" className="block text-xs font-semibold text-slate-700 mb-1">
                    テーマカラー
                  </label>
                  <select
                    id="member-color"
                    value={avatarColor}
                    onChange={(e) => setAvatarColor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {AVATAR_COLORS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => (isCreating ? onClose() : setIsEditing(false))}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-emerald-500"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? '保存中...' : '保存する'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
