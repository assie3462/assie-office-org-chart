import React, { useState } from 'react';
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
  Globe,
  ExternalLink,
  Crown,
  Send,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { ORG_METADATA, type OrgMember } from '../data/orgChartData';
import type {
  AuditLog,
  PlanTier,
  UpgradeRequest,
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
  canUsePaidFeature,
  getPlanLabel,
  getRoleLabel,
  PLAN_DEFINITIONS,
} from '../utils/billing';

interface CloudAccessPanelProps {
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  workspace: Workspace | null;
  memberships: UserMembership[];
  activeWorkspaceId: string;
  currentRole: WorkspaceRole;
  effectivePlanTier: PlanTier;
  members: OrgMember[];
  cloudMemberCount: number;
  accessList: WorkspaceAccess[];
  invites: WorkspaceInvite[];
  auditLogs: AuditLog[];
  myUpgradeRequests: UpgradeRequest[];
  adminUsers: UserProfile[];
  adminUpgradeRequests: UpgradeRequest[];
  isSavingCloud: boolean;
  cloudMessage: string | null;
  cloudError: string | null;
  onOpenAuth: () => void;
  onSwitchWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string) => Promise<void>;
  onUpdateWorkspaceName: (name: string) => Promise<void>;
  onSaveOrgToCloud: () => Promise<void>;
  onReloadOrgFromCloud: () => Promise<void>;
  onResetToInitialData: () => void;
  onTogglePlanTier: (planTier: PlanTier) => Promise<void>;
  onChangeMemberRole: (targetUid: string, displayName: string, newRole: WorkspaceRole) => Promise<void>;
  onRemoveAccess: (targetUid: string, displayName: string) => Promise<void>;
  onCreateInvite: (email: string, role: WorkspaceRole) => Promise<string>;
  onRevokeInvite: (code: string) => Promise<void>;
  onJoinWorkspace: (workspaceId: string, code: string) => Promise<void>;
  onSubmitUpgradeRequest: (organizationName: string, note: string) => Promise<void>;
  onAdminUpdateUserRoleAndPlan: (
    targetUser: UserProfile,
    role: WorkspaceRole,
    planTier: PlanTier
  ) => Promise<void>;
  onAdminProcessUpgradeRequest: (
    req: UpgradeRequest,
    decision: 'approved' | 'rejected'
  ) => Promise<void>;
}

const REQUEST_STATUS_LABELS: Record<UpgradeRequest['status'], string> = {
  pending: '管理者承認待ち',
  approved: '承認済（有料フラグON）',
  rejected: '見送り',
};

export const CloudAccessPanel: React.FC<CloudAccessPanelProps> = ({
  user,
  authReady,
  userProfile,
  workspace,
  memberships,
  activeWorkspaceId,
  currentRole,
  effectivePlanTier,
  members,
  cloudMemberCount,
  accessList,
  invites,
  auditLogs,
  myUpgradeRequests,
  adminUsers,
  adminUpgradeRequests,
  isSavingCloud,
  cloudMessage,
  cloudError,
  onOpenAuth,
  onSwitchWorkspace,
  onCreateWorkspace,
  onUpdateWorkspaceName,
  onSaveOrgToCloud,
  onReloadOrgFromCloud,
  onResetToInitialData,
  onTogglePlanTier,
  onChangeMemberRole,
  onRemoveAccess,
  onCreateInvite,
  onRevokeInvite,
  onJoinWorkspace,
  onSubmitUpgradeRequest,
  onAdminUpdateUserRoleAndPlan,
  onAdminProcessUpgradeRequest,
}) => {
  const [newWsName, setNewWsName] = useState('');
  const [editWsName, setEditWsName] = useState(workspace?.name || '');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('editor');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [joinWsId, setJoinWsId] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [upgradeOrgName, setUpgradeOrgName] = useState('');
  const [upgradeNote, setUpgradeNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const planTier: PlanTier = effectivePlanTier;
  const seatStatus = canAddOrgNode(planTier, members.length, workspace?.seatLimit);
  const isAdmin = canRolePerform(currentRole, 'manage_roles');
  const isEditor = canRolePerform(currentRole, 'edit_org');
  const canMultiWorkspace = canUsePaidFeature(planTier, 'multi_workspace');
  const canFullAudit = canUsePaidFeature(planTier, 'full_audit_log');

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
    if (!canMultiWorkspace) {
      setLocalError('複数ワークスペースの作成は有料プラン限定機能です。下の有料申込フォームまたは fukuoka.website からお申し込みください。');
      return;
    }
    if (!newWsName.trim()) {
      setLocalError('ワークスペース名を入力してください。');
      return;
    }
    setBusyAction(true);
    try {
      await onCreateWorkspace(newWsName.trim());
      setNewWsName('');
      setLocalSuccess('新しいワークスペースを作成しました。');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '作成に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpgradeRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    if (!user || !user.emailVerified) {
      setLocalError('有料プランの申込送信にはメール確認済みアカウントでのログインが必要です。');
      return;
    }
    setBusyAction(true);
    try {
      await onSubmitUpgradeRequest(
        upgradeOrgName.trim() || workspace?.name || user.displayName || 'ご契約希望組織',
        upgradeNote.trim() || '有料プラン（Paid）利用希望。管理者確認後のフラグONを申請します。'
      );
      setUpgradeOrgName('');
      setUpgradeNote('');
      setLocalSuccess('有料プラン利用申込を送信しました。管理者が確認後、有料フラグをONにします。');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : '申込送信に失敗しました。');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status & Spark Free Notice */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Firebase Spark 無料プラン</span>
            <span aria-hidden="true">·</span>
            <span>Firestore 本番セキュリティルール稼働中</span>
            <span aria-hidden="true">·</span>
            <span>実決済未接続（有料申込→管理者フラグON運用）</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900">
            クラウド保存・ロール権限・無料／有料プラン管理
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            新規ユーザーは必ず「閲覧者／無料」で作成され、ロール・有料フラグの変更は管理者のみ許可されています（Firestoreルールで保護）。
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="text-xs text-slate-500">認証状態を確認中...</span>
          ) : user ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left sm:text-right">
                <p className="text-sm font-semibold text-slate-900">
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-slate-500">
                  権限: {getRoleLabel(currentRole)} · {getPlanLabel(planTier)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                ログアウト
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              メール / Googleでログイン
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
              <p className="font-semibold">メールアドレスの確認が完了していません</p>
              <p className="mt-0.5 text-amber-800">
                セキュリティルール保護のため、Firestoreへの保存・読み込みにはメール確認（またはGoogleログイン）が必要です。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyAction}
              onClick={handleSendVerification}
              className="px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap"
            >
              確認メール再送信
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleReloadUser}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              認証状態を更新
            </button>
          </div>
        </div>
      )}

      {(cloudMessage || localSuccess) && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{localSuccess || cloudMessage}</span>
        </div>
      )}

      {(cloudError || localError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{localError || cloudError}</span>
        </div>
      )}

      {/* Always-visible Pricing & Monetization Foundation Section */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold mb-1.5">
              <Crown className="w-3.5 h-3.5" />
              料金プラン・収益化導線（無料 / 有料）
            </div>
            <h3 className="text-lg font-bold font-display text-slate-900">
              無料プランと有料プランの違い・お申し込み窓口
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              自動課金は行わず、まずは「有料申込 → 管理者が確認して有料フラグON」で安全に運用開始できます。
            </p>
          </div>

          <a
            href={ORG_METADATA.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4" />
            fukuoka.website 申込・お問い合わせ窓口
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['free', 'paid'] as PlanTier[]).map((tier) => {
            const def = PLAN_DEFINITIONS[tier];
            const isActive = user ? planTier === tier : tier === 'free';
            return (
              <div
                key={tier}
                className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 ${
                  isActive ? 'border-slate-900 bg-slate-50/80 shadow-xs' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold font-display text-slate-900">{def.name}</span>
                    <span className="text-xs font-mono tabular-nums font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-white">
                      {tier === 'free' ? '¥0 / 月' : '¥4,800 / 月想定'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{def.audience}</p>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold text-slate-500">利用できる機能</p>
                    {def.features.map((feat) => (
                      <div key={feat} className="text-xs text-slate-700 flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>

                  {def.restrictions.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                      <p className="text-[11px] font-bold text-amber-800">無料プランでの制限（有料で解放）</p>
                      {def.restrictions.map((rest) => (
                        <div key={rest} className="text-xs text-slate-500 flex items-start gap-2">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>{rest}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {user ? (
                  <button
                    type="button"
                    disabled={isActive || !isAdmin || !user.emailVerified}
                    onClick={() => onTogglePlanTier(tier)}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-slate-200 text-slate-600 cursor-default'
                        : isAdmin
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isActive
                      ? '現在適用中のプラン'
                      : isAdmin
                        ? `管理者操作：${def.name}フラグへ切替`
                        : '変更は管理者のみ（下から有料申込可能）'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="w-full py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100 transition-colors"
                  >
                    ログインして{tier === 'free' ? '無料利用を開始' : '有料プランを申し込む'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Paid Plan Application Funnel (Paid Flag Request -> Admin Approval) */}
        {user && planTier === 'free' && (
          <form
            onSubmit={handleUpgradeRequestSubmit}
            className="p-4 sm:p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  有料プラン利用申込（管理者確認 → 有料フラグON）
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  決済処理は発生しません。申込を送信すると管理者の画面に表示され、確認後に有料機能が有効化されます。
                </p>
              </div>
              <a
                href={ORG_METADATA.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-indigo-700 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                事前相談（fukuoka.website） <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={upgradeOrgName}
                onChange={(e) => setUpgradeOrgName(e.target.value)}
                placeholder="会社名・法人名・屋号（例: 医療法人博多クリニック）"
                className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <input
                type="text"
                value={upgradeNote}
                onChange={(e) => setUpgradeNote(e.target.value)}
                placeholder="利用目的・ご連絡事項（任意）"
                className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                現在のアカウント: {user.email}（権限: {getRoleLabel(currentRole)} / {getPlanLabel(planTier)}）
              </span>
              <button
                type="submit"
                disabled={busyAction || !user.emailVerified}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                有料プランを申し込む（承認申請）
              </button>
            </div>

            {myUpgradeRequests.length > 0 && (
              <div className="pt-2 border-t border-indigo-200/80 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-700">あなたの申込履歴</p>
                {myUpgradeRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-indigo-100 text-xs"
                  >
                    <span className="font-medium text-slate-800">{req.organizationName}</span>
                    <span className="font-semibold text-indigo-700">
                      {REQUEST_STATUS_LABELS[req.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>
        )}
      </section>

      {!user ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <Cloud className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold font-display text-slate-900">
              ログインして組織図のクラウド保存・権限管理を開始
            </h3>
            <p className="text-sm text-slate-600">
              現在も既存の組織図（{members.length}名）をローカルで閲覧できます。Googleまたはメールアドレスでログインすると、Firestoreへの保存・読込とロール管理が有効になります。
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            ログイン / 新規登録を開く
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
                  1. Firestore 組織図クラウド保存・読込
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                保存数: {cloudMemberCount}名
              </span>
            </div>

            {memberships.length > 0 && (
              <div className="space-y-2">
                <label htmlFor="workspace-select" className="block text-xs font-semibold text-slate-700">
                  対象ワークスペース切替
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
                        {m.workspaceName}（{getRoleLabel(m.role)}）
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeWorkspaceId, 'ws-id')}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    title="ワークスペースIDをコピー"
                  >
                    {copiedCode === 'ws-id' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    IDコピー
                  </button>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>現在の表示データ</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {members.length}名（{cloudMemberCount > 0 ? 'Firestoreと同期中' : '初期ローカルデータ表示中'}）
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!isEditor || isSavingCloud || !user.emailVerified}
                  onClick={onSaveOrgToCloud}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  <CloudUpload className="w-4 h-4" />
                  {isSavingCloud ? '保存中...' : '組織図をFirestoreに保存'}
                </button>
                <button
                  type="button"
                  disabled={isSavingCloud || !user.emailVerified}
                  onClick={onReloadOrgFromCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-300 bg-indigo-50 text-indigo-800 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50 transition-colors"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  Firestoreから再読込
                </button>
                <button
                  type="button"
                  disabled={!isEditor || isSavingCloud}
                  onClick={onResetToInitialData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  初期11名を読み込み直す
                </button>
              </div>
              {!isEditor && (
                <p className="text-xs text-amber-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  現在のロールは「閲覧者」のため、編集・保存操作は無効化されています（管理者が「編集者」へ昇格させると保存できます）。
                </p>
              )}
            </div>

            {isAdmin && workspace && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label htmlFor="rename-ws-input" className="block text-xs font-semibold text-slate-700">
                  組織ワークスペース名を変更（管理者のみ）
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    id="rename-ws-input"
                    type="text"
                    value={editWsName}
                    onChange={(e) => setEditWsName(e.target.value)}
                    placeholder={workspace.name}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busyAction || !editWsName.trim()}
                    onClick={() => onUpdateWorkspaceName(editWsName)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    名称更新
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateWsSubmit} className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="new-ws-input" className="block text-xs font-semibold text-slate-700">
                  新規ワークスペースを追加
                </label>
                {!canMultiWorkspace && (
                  <span className="text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> 有料プラン限定
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  id="new-ws-input"
                  type="text"
                  disabled={!canMultiWorkspace}
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder={canMultiWorkspace ? '例: 福岡新規事業チーム' : '有料プラン（フラグON）で追加可能'}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
                />
                <button
                  type="submit"
                  disabled={!canMultiWorkspace || busyAction || !user.emailVerified}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  新規作成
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
                  2. あなたの権限・メンバー利用枠
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {getRoleLabel(currentRole)} · {getPlanLabel(planTier)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">ログインメール</span>
                <span className="font-mono font-semibold text-slate-900 truncate">{user.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">現在のロール</span>
                <span className="font-bold text-slate-900">{getRoleLabel(currentRole)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">現在の課金フラグ</span>
                <span className="font-bold text-slate-900">{getPlanLabel(planTier)}</span>
              </div>
              {userProfile && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">ユーザープロファイル登録状態</span>
                  <span className="text-emerald-700 font-semibold">Firestore保護同期済</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">組織図メンバー利用枠</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {members.length} / {seatStatus.limit} 名
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    seatStatus.allowed ? 'bg-slate-900' : 'bg-rose-600'
                  }`}
                  style={{ width: `${Math.min(100, Math.round((members.length / seatStatus.limit) * 100))}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                セキュリティ保護ルールにより、本人が自分のロールや有料フラグを変更する書き込みはサーバー側で禁止されています。権限昇格や有料フラグONは管理者のみ実行できます。
              </span>
            </div>
          </section>

          {/* Admin-Only Console: Upgrade Request Approval + Global User Role/Flag Control */}
          {isAdmin && (
            <section className="bg-white rounded-2xl border-2 border-indigo-200 p-5 sm:p-6 space-y-5 lg:col-span-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <Crown className="w-5 h-5 text-indigo-600 shrink-0" />
                  <div>
                    <h3 className="text-base font-bold font-display text-slate-900">
                      管理者専用コンソール：有料申込承認 ＆ ユーザー別ロール／有料フラグ管理
                    </h3>
                    <p className="text-xs text-slate-500">
                      有料申込が届いたユーザーの有料フラグをONに切り替えたり、各ユーザーのロール（閲覧者/編集者/管理者）を付与できます。
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold self-start sm:self-center">
                  管理者権限で接続中
                </span>
              </div>

              {/* Pending Upgrade Requests */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700">
                  有料プラン利用申込一覧（{adminUpgradeRequests.length}件）
                </h4>
                {adminUpgradeRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    現在、有料プランの申込申請はありません。
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">申込者 / 組織名</th>
                          <th className="py-2.5 px-3 font-semibold">メール</th>
                          <th className="py-2.5 px-3 font-semibold">メモ</th>
                          <th className="py-2.5 px-3 font-semibold">状態</th>
                          <th className="py-2.5 px-3 font-semibold text-right">管理者操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {adminUpgradeRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {req.organizationName}（{req.displayName}）
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{req.email}</td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{req.note || '—'}</td>
                            <td className="py-2.5 px-3 font-semibold text-indigo-700">
                              {REQUEST_STATUS_LABELS[req.status]}
                            </td>
                            <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                              {req.status === 'pending' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onAdminProcessUpgradeRequest(req, 'approved')}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                                  >
                                    承認して有料フラグON
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onAdminProcessUpgradeRequest(req, 'rejected')}
                                    className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
                                  >
                                    見送り
                                  </button>
                                </>
                              ) : (
                                <span className="text-slate-400">処理済</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* All Registered Users Directory */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700">
                  登録ユーザー一覧（{adminUsers.length}名）
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">表示名</th>
                        <th className="py-2.5 px-3 font-semibold">メール</th>
                        <th className="py-2.5 px-3 font-semibold">ロール（権限）</th>
                        <th className="py-2.5 px-3 font-semibold">無料／有料フラグ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {u.displayName} {u.uid === user.uid ? '（あなた）' : ''}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{u.email}</td>
                          <td className="py-2.5 px-3">
                            <select
                              aria-label={`${u.displayName} のグローバルロール`}
                              value={u.role}
                              onChange={(e) =>
                                onAdminUpdateUserRoleAndPlan(
                                  u,
                                  e.target.value as WorkspaceRole,
                                  u.planTier
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                            >
                              <option value="viewer">閲覧者</option>
                              <option value="editor">編集者</option>
                              <option value="admin">管理者</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              aria-label={`${u.displayName} の課金フラグ`}
                              value={u.planTier}
                              onChange={(e) =>
                                onAdminUpdateUserRoleAndPlan(
                                  u,
                                  u.role,
                                  e.target.value as PlanTier
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                            >
                              <option value="free">無料（Free）</option>
                              <option value="paid">有料（PaidフラグON）</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                      {adminUsers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-5 text-center text-slate-500">
                            登録ユーザー一覧を読み込み中です。
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* Card 3: Role Management (Admin / Editor / Viewer) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 className="text-base font-bold font-display text-slate-900">
                  3. ワークスペース内ロール管理（管理者 / 編集者 / 閲覧者）
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                登録アクセス数: <strong className="font-mono tabular-nums text-slate-900">{accessList.length}</strong>名
              </span>
            </div>

            {/* Role Matrix */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">ロール</th>
                    <th className="py-2.5 px-3 font-semibold">組織図閲覧</th>
                    <th className="py-2.5 px-3 font-semibold">組織図編集・クラウド保存</th>
                    <th className="py-2.5 px-3 font-semibold">メンバー権限管理・招待</th>
                    <th className="py-2.5 px-3 font-semibold">無料／有料フラグ変更</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">管理者（admin）</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3">許可</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">編集者（editor）</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3 text-slate-400">不可</td>
                    <td className="py-2.5 px-3 text-slate-400">不可</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">閲覧者（viewer）</td>
                    <td className="py-2.5 px-3">許可</td>
                    <td className="py-2.5 px-3 text-slate-400">不可</td>
                    <td className="py-2.5 px-3 text-slate-400">不可</td>
                    <td className="py-2.5 px-3 text-slate-400">不可</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Active Access Members Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">ユーザー名</th>
                    <th className="py-2.5 px-3 font-semibold">メールアドレス</th>
                    <th className="py-2.5 px-3 font-semibold">ロール</th>
                    <th className="py-2.5 px-3 font-semibold text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accessList.map((member) => {
                    const isSelf = member.uid === user.uid;
                    const isOwner = workspace?.ownerId === member.uid;
                    return (
                      <tr key={member.uid} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {member.displayName} {isSelf ? '（あなた）' : ''} {isOwner ? '· オーナー' : ''}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{member.email}</td>
                        <td className="py-2.5 px-3">
                          {isAdmin && !isOwner ? (
                            <select
                              aria-label={`${member.displayName} のロール`}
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
                              <option value="admin">管理者</option>
                              <option value="editor">編集者</option>
                              <option value="viewer">閲覧者</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">{getRoleLabel(member.role)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isAdmin && !isOwner && !isSelf ? (
                            <button
                              type="button"
                              onClick={() => onRemoveAccess(member.uid, member.displayName)}
                              aria-label={`${member.displayName} のアクセスを削除`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              削除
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
                        アクセスメンバー情報を読み込み中です。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Invite & Join Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {isAdmin && (
                <form onSubmit={handleInviteSubmit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <UserPlus className="w-4 h-4 text-indigo-600" />
                    メンバーをロール指定で招待（管理者）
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
                      aria-label="招待するロール"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                    >
                      <option value="editor">編集者</option>
                      <option value="viewer">閲覧者</option>
                      <option value="admin">管理者</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction || !user.emailVerified}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    招待コードを発行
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
                        {copiedCode === 'inv-code' ? 'コピー済' : '共有文コピー'}
                      </button>
                    </div>
                  )}

                  {invites.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200">
                      <p className="text-[11px] font-semibold text-slate-500">発行済み招待コード</p>
                      {invites.map((inv) => (
                        <div key={inv.code} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                          <span className="truncate">
                            {inv.email} · {getRoleLabel(inv.role)} · <code>{inv.code}</code>
                          </span>
                          <button
                            type="button"
                            onClick={() => onRevokeInvite(inv.code)}
                            className="text-rose-600 hover:underline ml-2 shrink-0"
                          >
                            取消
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
                  招待コードで別ワークスペースに参加
                </div>
                <input
                  type="text"
                  value={joinWsId}
                  onChange={(e) => setJoinWsId(e.target.value)}
                  placeholder="ワークスペースID（例: ws_abc123）"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="招待コード（例: inv_xyz789）"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyAction || !user.emailVerified}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50"
                >
                  ワークスペースへ参加
                </button>
              </form>
            </div>
          </section>

          {/* Card 4: Audit Log */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-slate-700" />
                <h3 className="text-base font-bold font-display text-slate-900">
                  4. 変更履歴（監査ログ）
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                {canFullAudit ? 'フル履歴表示中（有料フラグON）' : '最新5件まで表示（無料制限・全件は有料限定）'}
              </span>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                まだクラウド変更履歴はありません。組織図の保存やロール変更を行うと記録されます。
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {(canFullAudit ? auditLogs : auditLogs.slice(0, 5)).map((log) => (
                  <div key={log.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-white">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-900">{log.action}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700">{log.targetName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500 break-words">{log.details}</span>
                    </div>
                    <span className="text-slate-400 shrink-0">実行: {log.actorName}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
