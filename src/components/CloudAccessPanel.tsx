import React, { useState } from 'react';
import { useTx } from '../i18n';
import { sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  Shield,
  Users,
  UserPlus,
  Trash2,
  Copy,
  Check,
  LogOut,
  LogIn,
  Lock,
  AlertCircle,
  RefreshCw,
  History,
  FolderPlus,
  KeyRound,
  Download,
  Search,
  ChevronRight,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type { OrgMember } from '../data/orgChartData';
import { normalizeBrandText } from '../utils/brand';
import { EventLogDetailModal } from './EventLogDetailModal';
import type {
  AuditLog,
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
  UserMembership,
  UserProfile,
  Workspace,
  WorkspaceAccess,
  WorkspaceInvite,
  WorkspaceRole,
} from '../types/cloud';
import {
  canAddOrgNode,
  canRolePerform,
  formatAccountRoleSummary,
  getRoleLabel,
  INTERNAL_MODE_LABEL,
} from '../utils/billing';
import {
  buildSupportTicketsCsv,
  filterSupportTickets,
  formatFirestoreDateTime,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_TICKET_STATUS_LABELS,
} from '../utils/legal';
import type { LegalTab } from './LegalSupportModal';
import { buildAuditLogsCsv, buildWorkspaceBackupJson } from '../utils/backup';

interface CloudAccessPanelProps {
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  workspace: Workspace | null;
  memberships: UserMembership[];
  activeWorkspaceId: string;
  currentRole: WorkspaceRole;
  workspaceRole: WorkspaceRole;
  isGlobalAdmin: boolean;
  members: OrgMember[];
  cloudMemberCount: number;
  accessList: WorkspaceAccess[];
  invites: WorkspaceInvite[];
  auditLogs: AuditLog[];
  mySupportTickets: SupportTicket[];
  adminUsers: UserProfile[];
  adminSupportTickets: SupportTicket[];
  isSavingCloud: boolean;
  cloudMessage: string | null;
  cloudError: string | null;
  onOpenAuth: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  onRefreshUserProfile?: () => Promise<void>;
  onSwitchWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string) => Promise<void>;
  onUpdateWorkspaceName: (name: string) => Promise<void>;
  onSaveOrgToCloud: () => Promise<void>;
  onReloadOrgFromCloud: () => Promise<void>;
  onResetToInitialData: () => void;
  onChangeMemberRole: (targetUid: string, displayName: string, newRole: WorkspaceRole) => Promise<void>;
  onRemoveAccess: (targetUid: string, displayName: string) => Promise<void>;
  onCreateInvite: (email: string, role: WorkspaceRole) => Promise<string>;
  onRevokeInvite: (code: string) => Promise<void>;
  onJoinWorkspace: (workspaceId: string, code: string) => Promise<void>;
  onAdminUpdateUserRole: (targetUser: UserProfile, role: WorkspaceRole) => Promise<void>;
  onAdminUpdateSupportTicket: (
    ticket: SupportTicket,
    status: SupportTicketStatus,
    effectiveDateNote: string,
    replyMessage: string
  ) => Promise<void>;
}

export const CloudAccessPanel: React.FC<CloudAccessPanelProps> = ({
  user,
  authReady,
  userProfile,
  workspace,
  memberships,
  activeWorkspaceId,
  currentRole,
  workspaceRole,
  isGlobalAdmin,
  members,
  cloudMemberCount,
  accessList,
  invites,
  auditLogs,
  mySupportTickets,
  adminUsers,
  adminSupportTickets,
  isSavingCloud,
  cloudMessage,
  cloudError,
  onOpenAuth,
  onOpenLegal,
  onRefreshUserProfile,
  onSwitchWorkspace,
  onCreateWorkspace,
  onUpdateWorkspaceName,
  onSaveOrgToCloud,
  onReloadOrgFromCloud,
  onResetToInitialData,
  onChangeMemberRole,
  onRemoveAccess,
  onCreateInvite,
  onRevokeInvite,
  onJoinWorkspace,
  onAdminUpdateUserRole,
  onAdminUpdateSupportTicket,
}) => {
  const tx = useTx();
  const [newWsName, setNewWsName] = useState('');
  const [editWsName, setEditWsName] = useState(workspace?.name || '');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('editor');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [joinWsId, setJoinWsId] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<'all' | SupportCategory>('all');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [refreshingRole, setRefreshingRole] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLog | null>(null);

  const seatStatus = canAddOrgNode(members.length, workspace?.seatLimit);
  const globalRole: WorkspaceRole = userProfile?.role || 'viewer';
  const accountRoleSummary = formatAccountRoleSummary(userProfile?.role, workspaceRole);
  const isWorkspaceAdmin = isGlobalAdmin || canRolePerform(currentRole, 'manage_roles');
  const isEditor = canRolePerform(currentRole, 'edit_org');

  const filteredAdminTickets = filterSupportTickets(
    adminSupportTickets,
    ticketSearch,
    ticketCategoryFilter,
    ticketStatusFilter
  );

  const downloadClientFile = (filename: string, content: string, mimeType: string) => {
    const prefix = mimeType.includes('csv') ? '\uFEFF' : '';
    const blob = new Blob([prefix, content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRefreshRoleClick = async () => {
    if (!onRefreshUserProfile) return;
    setRefreshingRole(true);
    setLocalError(null);
    try {
      await onRefreshUserProfile();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '権限の再読込に失敗しました。');
    } finally {
      setRefreshingRole(false);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(id);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setBusyAction(true);
    setLocalError(null);
    try {
      await sendEmailVerification(user);
      setLocalSuccess('確認メールを再送信しました。メール内のリンクをクリック後、「認証状態を更新」を押してください。');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReloadUser = async () => {
    if (!user) return;
    setBusyAction(true);
    try {
      await user.reload();
      window.location.reload();
    } finally {
      setBusyAction(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    if (!inviteEmail.trim()) {
      setLocalError('招待するメールアドレスを入力してください。');
      return;
    }
    setBusyAction(true);
    try {
      const code = await onCreateInvite(inviteEmail.trim(), inviteRole);
      setCreatedCode(code);
      setInviteEmail('');
      setLocalSuccess(`招待コード「${code}」を発行しました。`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '招待の発行に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    if (!joinWsId.trim() || !joinCode.trim()) {
      setLocalError('ワークスペースIDと招待コードの両方を入力してください。');
      return;
    }
    setBusyAction(true);
    try {
      await onJoinWorkspace(joinWsId.trim(), joinCode.trim());
      setJoinWsId('');
      setJoinCode('');
      setLocalSuccess('ワークスペースに参加しました。');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '参加処理に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateWsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!newWsName.trim()) {
      setLocalError('ワークスペース名を入力してください。');
      return;
    }
    setBusyAction(true);
    try {
      await onCreateWorkspace(newWsName.trim());
      setNewWsName('');
      setLocalSuccess('新しい社内ワークスペースを作成しました。');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '作成に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-medium">
            <span>{tx(INTERNAL_MODE_LABEL)}</span>
            <span aria-hidden="true">·</span>
            <span>{tx("Firebase Spark 無料範囲")}</span>
            <span aria-hidden="true">·</span>
            <span>{tx("Firestore セキュリティルール稼働中")}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900">
{tx("クラウド同期・招待・権限管理")}
</h2>
          <p className="text-xs text-slate-600 leading-snug">
{tx("ロール権限（管理者／編集者／閲覧者）と招待コードを管理します。新規登録は閲覧者で開始し、課金機能はありません。")}
</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="text-xs text-slate-500">{tx("認証状態を確認中...")}</span>
          ) : user ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left sm:text-right">
                <p className="text-sm font-semibold text-slate-900">
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-slate-500">
                  {tx("権限:")} {tx(accountRoleSummary)} · {tx(INTERNAL_MODE_LABEL)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:border-emerald-500 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
{tx("ログアウト")}
</button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
{tx("社内アカウントでログイン")}
</button>
          )}
        </div>
      </div>

      {/* Email Verification Gate Banner */}
      {user && !user.emailVerified && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-semibold">{tx("メールアドレスの確認が完了していません")}</p>
              <p className="mt-0.5 text-amber-800">
{tx("セキュリティルール保護のため、Firestoreへの保存・読み込みにはメール確認（またはGoogleログイン）が必要です。")}
</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyAction}
              onClick={handleSendVerification}
              className="px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:border-emerald-500 transition-colors whitespace-nowrap"
            >
{tx("確認メール再送信")}
</button>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleReloadUser}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:border-emerald-500 transition-colors whitespace-nowrap"
            >
{tx("認証状態を更新")}
</button>
          </div>
        </div>
      )}

      {(cloudMessage || localSuccess) && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{tx(localSuccess || cloudMessage || '')}</span>
        </div>
      )}

      {(cloudError || localError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{tx(localError || cloudError || '')}</span>
        </div>
      )}

      {/* Logged-in user's own internal inquiry history */}
      {user && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              {tx("あなたの社内問い合わせ・申請履歴（")}{mySupportTickets.length}{tx("件）")}
            </h3>
            {onOpenLegal && (
              <button
                type="button"
                onClick={() => onOpenLegal('support')}
                className="text-xs text-indigo-700 font-semibold hover:underline"
              >
{tx("新規社内問い合わせ・申請を開く")}
</button>
            )}
          </div>
          {mySupportTickets.length === 0 ? (
            <p className="text-xs text-slate-500">
{tx("まだ送信済みの社内問い合わせ・申請記録はありません。")}
</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {mySupportTickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-slate-50 px-3.5 py-3 rounded-xl border border-slate-200 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">{t.ticketNumber}</span>
                    <span className="font-semibold text-indigo-700">
                      {tx(SUPPORT_TICKET_STATUS_LABELS[t.status])}
                    </span>
                  </div>
                  <div className="text-slate-800 font-medium break-words">
                    [{tx(SUPPORT_CATEGORY_LABELS[t.category] || t.category)}] {t.subject}
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>{tx("受付日時:")} {formatFirestoreDateTime(t.createdAt)}</span>
                    {t.effectiveDateNote && <span>{tx("対応メモ:")} {t.effectiveDateNote}</span>}
                  </div>
                  {t.replyMessage && (
                    <div className="mt-1 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 space-y-0.5">
                      <div className="font-bold">
                        {tx("管理者からの回答（")}{t.repliedAt ? formatFirestoreDateTime(t.repliedAt) : tx("記録済")}{tx("）")}
                      </div>
                      <p className="whitespace-pre-wrap">{t.replyMessage}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!user ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <Cloud className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold font-display text-slate-900">
{tx("社内アカウントでログインしてください")}
</h3>
            <p className="text-sm text-slate-600">
{tx("本アプリは社内利用専用です。Googleまたは社内メールアドレスでログインすると、Firestoreの実データ同期・ワークスペース招待・ロール管理が有効になります。")}
</p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:border-emerald-500 transition-colors"
          >
            <LogIn className="w-4 h-4" />
{tx("ログインを開く")}
</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Cloud Sync & Workspace Management */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Cloud className="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 className="text-base font-bold font-display text-slate-900 truncate">
{tx("1. Firestore 組織図クラウド保存・読込")}
</h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                {tx("保存数:")} {cloudMemberCount}{tx("名")}
              </span>
            </div>

            {memberships.length > 0 && (
              <div className="space-y-2">
                <label htmlFor="workspace-select" className="block text-xs font-semibold text-slate-700">
{tx("対象ワークスペース切替")}
</label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    id="workspace-select"
                    value={activeWorkspaceId}
                    onChange={(e) => onSwitchWorkspace(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {memberships.map((m) => (
                      <option key={m.workspaceId} value={m.workspaceId}>
                        {normalizeBrandText(m.workspaceName)}{tx("（")}{tx(getRoleLabel(m.role))}{tx("）")}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeWorkspaceId, 'ws-id')}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:border-emerald-500 whitespace-nowrap"
                    title={tx("ワークスペースIDをコピー")}
                  >
                    {copiedCode === 'ws-id' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {tx("IDコピー")}
                  </button>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>{tx("現在の表示データ")}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {members.length}{tx("名（")}{cloudMemberCount > 0 ? tx("Firestoreと同期中") : tx("初期ローカルデータ表示中")}{tx("）")}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!isEditor || isSavingCloud || !user.emailVerified}
                  onClick={onSaveOrgToCloud}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 transition-colors"
                >
                  <CloudUpload className="w-4 h-4" />
                  {isSavingCloud ? tx("保存中...") : tx("組織図をFirestoreに保存")}
                </button>
                <button
                  type="button"
                  disabled={isSavingCloud || !user.emailVerified}
                  onClick={onReloadOrgFromCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-300 bg-indigo-50 text-indigo-800 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 transition-colors"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
{tx("Firestoreから再読込")}
</button>
                <button
                  type="button"
                  disabled={!isEditor || isSavingCloud}
                  onClick={onResetToInitialData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
{tx("初期11名を読み込み直す")}
</button>
              </div>
              {!isEditor && (
                <p className="text-xs text-amber-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
{tx("現在のロールは「閲覧者」のため、編集・保存操作は無効化されています（管理者が「編集者」へ変更すると保存できます）。")}
</p>
              )}
            </div>

            {isWorkspaceAdmin && workspace && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label htmlFor="rename-ws-input" className="block text-xs font-semibold text-slate-700">
{tx("組織ワークスペース名を変更（WS管理者以上）")}
</label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    id="rename-ws-input"
                    type="text"
                    value={editWsName}
                    onChange={(e) => setEditWsName(e.target.value)}
                    placeholder={normalizeBrandText(workspace.name)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busyAction || !editWsName.trim()}
                    onClick={() => onUpdateWorkspaceName(editWsName)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 whitespace-nowrap"
                  >
{tx("名称更新")}
</button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateWsSubmit} className="space-y-2 pt-2 border-t border-slate-100">
              <label htmlFor="new-ws-input" className="block text-xs font-semibold text-slate-700">
{tx("新規社内ワークスペースを追加")}
</label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  id="new-ws-input"
                  type="text"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder={tx("例: 福岡制作チーム")}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyAction || !user.emailVerified}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50 whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
{tx("新規作成")}
</button>
              </div>
            </form>
          </section>

          {/* Card 2: Account Role & Seat Usage */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-emerald-600 shrink-0" />
                <h3 className="text-base font-bold font-display text-slate-900">
{tx("2. あなたの権限・登録枠")}
</h3>
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {tx(accountRoleSummary)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">{tx("ログインメール")}</span>
                <span className="font-mono font-semibold text-slate-900 truncate">{user.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 shrink-0">{tx("認証UID（users 文書ID）")}</span>
                <span className="font-mono text-[11px] text-slate-800 truncate">{user.uid}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">{tx("全体ロール（users/")}{'{uid}'}.role{tx("）")}</span>
                <span className={`font-bold ${isGlobalAdmin ? 'text-indigo-700' : 'text-slate-900'}`}>
                  {isGlobalAdmin ? tx("システム管理者（admin）") : `${tx(getRoleLabel(globalRole))}（${globalRole}）`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">{tx("WS内ロール（access）")}</span>
                <span className="font-bold text-slate-900">
                  {tx(getRoleLabel(workspaceRole))}{tx("（")}{workspaceRole}{tx("）")}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">{tx("運用区分")}</span>
                <span className="font-bold text-emerald-800">{tx(INTERNAL_MODE_LABEL)}</span>
              </div>
              {onRefreshUserProfile && (
                <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
{tx("Firebaseコンソールで role を変更した後に押してください")}
</span>
                  <button
                    type="button"
                    disabled={refreshingRole}
                    onClick={handleRefreshRoleClick}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshingRole ? 'animate-spin' : ''}`} />
                    {refreshingRole ? tx("再読込中...") : tx("権限を再読込")}
                  </button>
                </div>
              )}
            </div>

            {!isGlobalAdmin && workspaceRole === 'admin' && (
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 leading-relaxed space-y-1">
                <p className="font-bold">{tx("ワークスペース内ロール（WS管理者）とシステム全体管理者の違い")}</p>
                <p>
{tx("現在あなたに付与されている「管理者」権限は")} <strong>{tx("ワークスペース内ロール（access）")}</strong> {tx("のみであり、システム全体ロール（Firestore")} <code className="bg-white/80 px-1 rounded">users/{user.uid}.role</code>{tx("）は")} <strong>{globalRole}</strong> {tx("です。そのため、下部の「5. システム管理者専用コンソール」は非表示となります。")}
</p>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">{tx("組織図メンバー登録数（社内共通枠）")}</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {members.length} / {seatStatus.limit} {tx("名")}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${seatStatus.allowed ? 'bg-slate-900' : 'bg-rose-600'}`}
                  style={{ width: `${Math.min(100, Math.round((members.length / seatStatus.limit) * 100))}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
{tx("セキュリティ保護ルールにより、本人が自分のロールを昇格させる操作や、WS管理者が自分の経費を自己承認する操作はサーバー側で禁止されています。")}
</span>
            </div>
          </section>

          {/* Card 3: Role Management */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 className="text-base font-bold font-display text-slate-900">
{tx("3. ワークスペース内ロール管理・メンバー招待")}
</h3>
              </div>
              <span className="text-xs text-slate-500">
{tx("登録アクセス数:")} <strong className="font-mono tabular-nums text-slate-900">{accessList.length}</strong>{tx("名")}
</span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">{tx("ロール")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("閲覧・CSV・AI指示")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("組織図・案件編集")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("経費精算")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("招待・他者経費承認")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{tx("管理者（admin）")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                    <td className="py-2.5 px-3">{tx("申請可（自己承認不可）")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{tx("編集者（editor）")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                    <td className="py-2.5 px-3">{tx("本人申請可")}</td>
                    <td className="py-2.5 px-3 text-slate-400">{tx("不可")}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{tx("閲覧者（viewer）")}</td>
                    <td className="py-2.5 px-3">{tx("許可")}</td>
                    <td className="py-2.5 px-3 text-slate-400">{tx("不可")}</td>
                    <td className="py-2.5 px-3">{tx("本人申請可")}</td>
                    <td className="py-2.5 px-3 text-slate-400">{tx("不可")}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">{tx("ユーザー名")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("メールアドレス")}</th>
                    <th className="py-2.5 px-3 font-semibold">{tx("ロール")}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{tx("操作")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accessList.map((member) => {
                    const isSelf = member.uid === user.uid;
                    const isOwner = workspace?.ownerId === member.uid;
                    return (
                      <tr key={member.uid} className="border border-transparent hover:border-emerald-500">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {member.displayName} {isSelf ? tx("（あなた）") : ''} {isOwner ? tx("· オーナー") : ''}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{isWorkspaceAdmin || isSelf ? member.email : "—"}</td>
                        <td className="py-2.5 px-3">
                          {isWorkspaceAdmin && !isOwner ? (
                            <select
                              aria-label={`${member.displayName} ${tx("のロール")}`}
                              value={member.role}
                              onChange={(e) =>
                                onChangeMemberRole(
                                  member.uid,
                                  member.displayName,
                                  e.target.value as WorkspaceRole
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                            >
                              <option value="admin">{tx("管理者")}</option>
                              <option value="editor">{tx("編集者")}</option>
                              <option value="viewer">{tx("閲覧者")}</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">{tx(getRoleLabel(member.role))}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isWorkspaceAdmin && !isOwner && !isSelf ? (
                            <button
                              type="button"
                              onClick={() => onRemoveAccess(member.uid, member.displayName)}
                              aria-label={`${member.displayName} ${tx("のアクセスを削除")}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-700 hover:border-emerald-500 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
{tx("削除")}
</button>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {accessList.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
{tx("アクセスメンバー情報を読み込み中です。")}
</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {isWorkspaceAdmin && (
                <form onSubmit={handleInviteSubmit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <UserPlus className="w-4 h-4 text-indigo-600" />
{tx("社内メンバーをロール指定で招待（WS管理者以上）")}
</div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="colleague@company.jp"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <select
                      aria-label={tx("招待するロール")}
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                    >
                      <option value="editor">{tx("編集者")}</option>
                      <option value="viewer">{tx("閲覧者")}</option>
                      <option value="admin">{tx("管理者")}</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction || !user.emailVerified}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
                  >
{tx("招待コードを発行")}
</button>

                  {createdCode && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs flex items-center justify-between gap-2">
                      <span className="truncate">
                        ID: <code>{activeWorkspaceId}</code> / Code: <strong>{createdCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(`WorkspaceID: ${activeWorkspaceId} / InviteCode: ${createdCode}`, 'inv-code')
                        }
                        className="text-indigo-600 font-semibold whitespace-nowrap"
                      >
                        {copiedCode === 'inv-code' ? tx("コピー済") : tx("共有文コピー")}
                      </button>
                    </div>
                  )}

                  {invites.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200">
                      <p className="text-[11px] font-semibold text-slate-500">{tx("発行済み招待コード")}</p>
                      {invites.map((inv) => (
                        <div key={inv.code} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                          <span className="truncate">
                            {inv.email} · {tx(getRoleLabel(inv.role))} · <code>{inv.code}</code>
                          </span>
                          <button
                            type="button"
                            onClick={() => onRevokeInvite(inv.code)}
                            className="text-rose-600 hover:underline ml-2 shrink-0"
                          >
{tx("取消")}
</button>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              )}

              <form onSubmit={handleJoinSubmit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
{tx("招待コードで社内ワークスペースに参加")}
</div>
                <input
                  type="text"
                  value={joinWsId}
                  onChange={(e) => setJoinWsId(e.target.value)}
                  placeholder={tx("ワークスペースID（例: ws_abc123）")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder={tx("招待コード（例: inv_xyz789）")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyAction || !user.emailVerified}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
                >
{tx("ワークスペースへ参加")}
</button>
              </form>
            </div>
          </section>

          {/* Card 4: Audit Log (full history, no plan cap) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-slate-700" />
                <h3 className="text-base font-bold font-display text-slate-900">
{tx("4. 変更履歴（監査ログ）")}
</h3>
              </div>
              <span className="text-xs text-slate-500">{tx("最新")}{auditLogs.length}{tx("件（最大30件）")}</span>
              {isWorkspaceAdmin && (
                <span className="flex gap-1.5">
                  <button type="button" onClick={() => downloadClientFile(`audit-logs_${new Date().toISOString().slice(0,10)}.csv`, buildAuditLogsCsv(auditLogs), 'text/csv;charset=utf-8')} className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:border-emerald-500">{tx("監査CSV")}</button>
                  <button type="button" onClick={() => downloadClientFile(`workspace-backup_${new Date().toISOString().slice(0,10)}.json`, buildWorkspaceBackupJson({ workspace, members, accessList, auditLogs, exportedAt: new Date().toISOString(), exportedByRole: currentRole }), 'application/json')} className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:border-emerald-500">{tx("JSONバックアップ")}</button>
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500">{tx("バックアップ運用: 管理者が月1回JSON＋各CSV（経費・勤務表・仕訳）を保管。復旧は自動上書きせず、内容確認のうえ再登録します。")}</p>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
{tx("まだクラウド変更履歴はありません。組織図の保存やロール変更を行うと記録されます。")}
</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {auditLogs.map((log) => (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => setSelectedAuditLog(log)}
                    className="w-full text-left px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs bg-white border border-slate-200 hover:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900">{log.action}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700 break-anywhere">{log.targetName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500 break-anywhere">{log.details}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                      <span>{tx("実行:")} {log.actorName}</span>
                      <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-600">
{tx("詳細")}
<ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Section 5: Global Admin-Only Console */}
          {isGlobalAdmin && (
            <section className="bg-white rounded-2xl border-2 border-indigo-200 p-5 sm:p-6 space-y-6 lg:col-span-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <Shield className="w-5 h-5 text-indigo-600 shrink-0" />
                  <div>
                    <h3 className="text-base font-bold font-display text-slate-900">
{tx("5. システム管理者専用コンソール：社内問い合わせ一覧・ユーザー権限管理")}
</h3>
                    <p className="text-xs text-slate-500">
                      Firestore <code className="bg-slate-100 px-1 rounded">users/{'{uid}'}.role == admin</code> {tx("の本人アカウントでのみ表示・操作できます。")}
</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-center">
                  {onRefreshUserProfile && (
                    <button
                      type="button"
                      disabled={refreshingRole}
                      onClick={handleRefreshRoleClick}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${refreshingRole ? 'animate-spin' : ''}`} />
{tx("権限を再読込")}
</button>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
{tx("システム全体管理者")}
</span>
                </div>
              </div>

              {/* Admin Internal Support Tickets */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-700">
                    {tx("社内問い合わせ・申請一覧（表示")} {filteredAdminTickets.length} / {tx("全")} {adminSupportTickets.length}{tx("件）")}
                  </h4>
                  <button
                    type="button"
                    disabled={filteredAdminTickets.length === 0}
                    onClick={() =>
                      downloadClientFile(
                        `internal-inquiries-${new Date().toISOString().slice(0, 10)}.csv`,
                        buildSupportTicketsCsv(filteredAdminTickets),
                        'text/csv;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-emerald-500 disabled:opacity-40 self-start sm:self-auto"
                  >
                    <Download className="w-3.5 h-3.5" />
{tx("CSVエクスポート")}
</button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder={tx("受付番号・件名・メール・本文で検索")}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                  <select
                    aria-label={tx("受付区分絞込")}
                    value={ticketCategoryFilter}
                    onChange={(e) => setTicketCategoryFilter(e.target.value as 'all' | SupportCategory)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white font-medium"
                  >
                    <option value="all">{tx("すべての区分")}</option>
                    {(Object.keys(SUPPORT_CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {tx(SUPPORT_CATEGORY_LABELS[cat])}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={tx("受付ステータス絞込")}
                    value={ticketStatusFilter}
                    onChange={(e) => setTicketStatusFilter(e.target.value as 'all' | SupportTicketStatus)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white font-medium"
                  >
                    <option value="all">{tx("すべてのステータス")}</option>
                    <option value="received">{tx("受付済（確認待ち）")}</option>
                    <option value="in_review">{tx("対応中")}</option>
                    <option value="resolved">{tx("対応完了・通知済")}</option>
                  </select>
                </div>

                {filteredAdminTickets.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
{tx("該当する社内問い合わせ・申請はありません。")}
</p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">{tx("受付番号 / 区分")}</th>
                          <th className="py-2.5 px-3 font-semibold">{tx("申請者 / 件名・内容")}</th>
                          <th className="py-2.5 px-3 font-semibold">{tx("受付・回答日時")}</th>
                          <th className="py-2.5 px-3 font-semibold">{tx("状態 / 対応メモ・管理者回答")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAdminTickets.map((ticket) => {
                          const draftNote = ticketNotes[ticket.id] ?? (ticket.effectiveDateNote || '');
                          const draftReply = ticketReplies[ticket.id] ?? (ticket.replyMessage || '');
                          return (
                            <tr key={ticket.id} className="border border-transparent hover:border-emerald-500 align-top">
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="font-mono font-bold text-slate-900">{ticket.ticketNumber}</div>
                                <div className="text-[11px] text-indigo-700 font-semibold">
                                  {tx(SUPPORT_CATEGORY_LABELS[ticket.category] || ticket.category)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 max-w-xs">
                                <div className="font-semibold text-slate-900">{ticket.displayName}（{ticket.email}）</div>
                                <div className="text-slate-700 font-medium break-words">{ticket.subject}</div>
                                <div className="text-[11px] text-slate-500 line-clamp-3 whitespace-pre-wrap">
                                  {ticket.message}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap space-y-0.5">
                                <div>{tx("受付:")} {formatFirestoreDateTime(ticket.createdAt)}</div>
                                {Boolean(ticket.repliedAt) && (
                                  <div>{tx("回答:")} {formatFirestoreDateTime(ticket.repliedAt)}</div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 space-y-1.5 min-w-[260px]">
                                <select
                                  aria-label={`${ticket.ticketNumber} ${tx("の対応状況")}`}
                                  value={ticket.status}
                                  onChange={(e) =>
                                    onAdminUpdateSupportTicket(
                                      ticket,
                                      e.target.value as SupportTicketStatus,
                                      draftNote,
                                      draftReply
                                    )
                                  }
                                  className="w-full px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                                >
                                  <option value="received">{tx("受付済（確認待ち）")}</option>
                                  <option value="in_review">{tx("対応中")}</option>
                                  <option value="resolved">{tx("対応完了・通知済")}</option>
                                </select>
                                <input
                                  type="text"
                                  maxLength={140}
                                  value={draftNote}
                                  onChange={(e) =>
                                    setTicketNotes((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                  }
                                  placeholder={tx("対応メモ・実施日")}
                                  className="w-full px-2 py-1 rounded-lg border border-slate-300 text-[11px] bg-white"
                                />
                                <textarea
                                  rows={2}
                                  maxLength={1000}
                                  value={draftReply}
                                  onChange={(e) =>
                                    setTicketReplies((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                  }
                                  placeholder={tx("申請者向け管理者回答（保存すると本人履歴へ表示）")}
                                  className="w-full px-2 py-1 rounded-lg border border-slate-300 text-[11px] bg-white resize-y"
                                />
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdminUpdateSupportTicket(ticket, ticket.status, draftNote, draftReply)
                                    }
                                    className="px-3 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:border-emerald-500 shrink-0"
                                  >
{tx("状態・メモ・回答を保存")}
</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* All Registered Users Directory (Role Management Only — no plan/billing flag) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700">
                  {tx("社内登録ユーザー一覧（")}{adminUsers.length}{tx("名）")}
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">{tx("表示名")}</th>
                        <th className="py-2.5 px-3 font-semibold">{tx("メール")}</th>
                        <th className="py-2.5 px-3 font-semibold">{tx("全体ロール（権限）")}</th>
                        <th className="py-2.5 px-3 font-semibold">{tx("運用区分")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.map((u) => (
                        <tr key={u.uid} className="border border-transparent hover:border-emerald-500">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {u.displayName} {u.uid === user.uid ? tx("（あなた）") : ''}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{u.email}</td>
                          <td className="py-2.5 px-3">
                            <select
                              aria-label={`${u.displayName} ${tx("のグローバルロール")}`}
                              value={u.role}
                              onChange={(e) =>
                                onAdminUpdateUserRole(u, e.target.value as WorkspaceRole)
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                            >
                              <option value="viewer">{tx("閲覧者")}</option>
                              <option value="editor">{tx("編集者")}</option>
                              <option value="admin">{tx("管理者")}</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-emerald-800 font-medium">
                            {tx(INTERNAL_MODE_LABEL)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <EventLogDetailModal
        detail={
          selectedAuditLog
            ? {
                id: selectedAuditLog.id,
                sourceLabel: tx('監査ログ'),
                occurredAt: formatFirestoreDateTime(selectedAuditLog.createdAt),
                eventType: selectedAuditLog.action,
                status: tx('記録済'),
                statusTone: 'info',
                actor: selectedAuditLog.actorName,
                actorId: selectedAuditLog.actorUid,
                workspace: workspace ? normalizeBrandText(workspace.name) : activeWorkspaceId,
                targetLabel: selectedAuditLog.targetName,
                summary: selectedAuditLog.details || selectedAuditLog.action,
                relatedIds: [
                  { label: 'WS ID', value: activeWorkspaceId || '—' },
                ],
                metadata: {
                  action: selectedAuditLog.action,
                  targetName: selectedAuditLog.targetName,
                  workspaceRole: tx(getRoleLabel(currentRole)),
                },
              }
            : null
        }
        onClose={() => setSelectedAuditLog(null)}
      />
    </div>
  );
};
