import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { OrgChartGrid } from './components/OrgChartGrid';
import { MemberModal } from './components/MemberModal';
import { GateSimulator } from './components/GateSimulator';
import { AiAssistantChat } from './components/AiAssistantChat';
import { AgentDelegationPanel } from './components/AgentDelegationPanel';
import { OfficeAutomationRoadmap } from './components/OfficeAutomationRoadmap';
import { LiveOperationsMonitor } from './components/LiveOperationsMonitor';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { CloudAccessPanel } from './components/CloudAccessPanel';
import { WebDesignPipelinePanel } from './components/WebDesignPipelinePanel';
import { VideoStudioPanel } from './components/VideoStudioPanel';
import { OnboardingGuideSection } from './components/OnboardingGuideSection';
import { LegalSupportModal, type LegalTab } from './components/LegalSupportModal';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ORG_METADATA, ORG_MEMBERS, type OrgMember } from './data/orgChartData';
import { auth } from './lib/firebase';
import {
  adminProcessUpgradeRequest,
  adminUpdateSupportTicket,
  adminUpdateUserRoleAndPlan,
  createAdditionalWorkspace,
  createWorkspaceInvite,
  deleteOrgMemberFromCloud,
  deleteWebLeadFromCloud,
  ensureUserWorkspaceBootstrap,
  joinWorkspaceWithInvite,
  loadOrgMembersFromCloud,
  removeMemberAccess,
  revokeWorkspaceInvite,
  saveAllOrgMembersToCloud,
  saveAllWebLeadsToCloud,
  saveOrgMemberToCloud,
  saveWebLeadToCloud,
  submitSupportTicket,
  submitUpgradeRequest,
  subscribeAdminDirectory,
  subscribeMySupportTickets,
  subscribeMyUpgradeRequests,
  subscribeUserProfile,
  subscribeWorkspaceState,
  updateMemberAccessRole,
  updateWorkspaceName,
  updateWorkspacePlanFlag,
} from './lib/firestoreSync';
import type {
  AuditLog,
  PlanTier,
  SupportTicket,
  UpgradeRequest,
  UserMembership,
  UserProfile,
  WebLead,
  Workspace,
  WorkspaceAccess,
  WorkspaceInvite,
  WorkspaceRole,
} from './types/cloud';
import {
  canAddOrgNode,
  canRolePerform,
  formatAccountRoleSummary,
  getPlanLabel,
  getRoleLabel,
  getSeatLimitForPlan,
  resolveEffectivePlanTier,
  resolveEffectiveRole,
} from './utils/billing';
import { INITIAL_MEDICAL_WELFARE_LEADS } from './utils/leads';
import {
  Users,
  ShieldCheck,
  FileText,
  Bot,
  Sparkles,
  Building2,
  Send,
  Globe,
  Heart,
  Workflow,
  Eye,
  CheckCircle2,
  Cloud,
  LogIn,
  BriefcaseBusiness,
  Clapperboard,
} from 'lucide-react';

type ActiveTab =
  | 'monitor'
  | 'automation'
  | 'org-chart'
  | 'leads'
  | 'video'
  | 'delegate'
  | 'gates'
  | 'assistant'
  | 'cloud';

const LOCAL_LEADS_STORAGE_KEY = 'assie_web_leads_v1';

function loadLocalLeads(): WebLead[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADS_STORAGE_KEY);
    if (!raw) return INITIAL_MEDICAL_WELFARE_LEADS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_MEDICAL_WELFARE_LEADS;
  } catch {
    return INITIAL_MEDICAL_WELFARE_LEADS;
  }
}

function AppShell() {
  const [selectedMember, setSelectedMember] = useState<OrgMember | null>(null);
  const [isCreatingMember, setIsCreatingMember] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('monitor');
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);

  // Preserved local org members & Web design leads (never overwritten destructively)
  const [members, setMembers] = useState<OrgMember[]>(ORG_MEMBERS);
  const [leads, setLeads] = useState<WebLead[]>(() => loadLocalLeads());

  // Firebase Auth & Firestore Cloud State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [cloudIds, setCloudIds] = useState<Set<string>>(new Set());
  const [leadCloudIds, setLeadCloudIds] = useState<Set<string>>(new Set());
  const [accessList, setAccessList] = useState<WorkspaceAccess[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [myUpgradeRequests, setMyUpgradeRequests] = useState<UpgradeRequest[]>([]);
  const [mySupportTickets, setMySupportTickets] = useState<SupportTicket[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminUpgradeRequests, setAdminUpgradeRequests] = useState<UpgradeRequest[]>([]);
  const [adminSupportTickets, setAdminSupportTickets] = useState<SupportTicket[]>([]);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as ActiveTab | null;
    if (
      tabParam &&
      ['monitor', 'automation', 'org-chart', 'leads', 'video', 'delegate', 'gates', 'assistant', 'cloud'].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    } else if (params.get('autostart') === '1') {
      setActiveTab('org-chart');
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LEADS_STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // Ignore storage quota errors
    }
  }, [leads]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
        setMemberships([]);
        setActiveWorkspaceId('');
        setWorkspace(null);
        setCloudIds(new Set());
        setLeadCloudIds(new Set());
        setAccessList([]);
        setInvites([]);
        setAuditLogs([]);
        setMyUpgradeRequests([]);
        setMySupportTickets([]);
        setAdminUsers([]);
        setAdminUpgradeRequests([]);
        setAdminSupportTickets([]);
        setMembers(ORG_MEMBERS);
        setLeads(loadLocalLeads());
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let cancelled = false;
    setCloudError(null);

    ensureUserWorkspaceBootstrap(user)
      .then(({ memberships: loadedMemberships, activeWorkspaceId: defaultWsId }) => {
        if (cancelled) return;
        setMemberships(loadedMemberships);
        setActiveWorkspaceId((prev) => prev || defaultWsId);
      })
      .catch((err) => {
        if (cancelled) return;
        setCloudError(err instanceof Error ? err.message : 'ワークスペースの初期化に失敗しました。');
      });

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (profile) => {
        if (!cancelled) setUserProfile(profile);
      },
      (err) => {
        if (!cancelled) setCloudError(err.message);
      }
    );

    const unsubMyRequests = subscribeMyUpgradeRequests(
      user.uid,
      (reqs) => {
        if (!cancelled) setMyUpgradeRequests(reqs);
      },
      (err) => {
        if (!cancelled) setCloudError(err.message);
      }
    );

    const unsubMyTickets = subscribeMySupportTickets(
      user.uid,
      (tickets) => {
        if (!cancelled) setMySupportTickets(tickets);
      },
      (err) => {
        if (!cancelled) setCloudError(err.message);
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubMyRequests();
      unsubMyTickets();
    };
  }, [authReady, user]);

  const accessRecord = user ? accessList.find((a) => a.uid === user.uid) : undefined;
  const memRecord = user ? memberships.find((m) => m.workspaceId === activeWorkspaceId) : undefined;
  const workspaceRole: WorkspaceRole = !user
    ? 'viewer'
    : accessRecord?.role || memRecord?.role || 'viewer';
  const currentRole: WorkspaceRole = !user
    ? 'viewer'
    : resolveEffectiveRole(userProfile?.role, workspaceRole);

  const isGlobalAdmin = Boolean(
    user && user.emailVerified && userProfile?.role === 'admin'
  );

  const isWorkspaceAdmin = Boolean(
    user &&
      user.emailVerified &&
      (userProfile?.role === 'admin' || accessRecord?.role === 'admin')
  );

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !isGlobalAdmin) {
      setAdminUsers([]);
      setAdminUpgradeRequests([]);
      setAdminSupportTickets([]);
      return;
    }

    const unsub = subscribeAdminDirectory(
      (users) => setAdminUsers(users),
      (reqs) => setAdminUpgradeRequests(reqs),
      (tickets) => setAdminSupportTickets(tickets),
      (err) => setCloudError(err.message)
    );
    return unsub;
  }, [authReady, user, isGlobalAdmin]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeWorkspaceId) return;

    const unsub = subscribeWorkspaceState(activeWorkspaceId, isWorkspaceAdmin, {
      onWorkspace: (ws) => {
        setWorkspace(ws);
      },
      onMembers: (cloudMembers, ids) => {
        setCloudIds(ids);
        if (cloudMembers.length > 0) {
          setMembers(cloudMembers);
        }
      },
      onLeads: (cloudLeads, ids) => {
        setLeadCloudIds(ids);
        if (cloudLeads.length > 0) {
          setLeads(cloudLeads);
        }
      },
      onAccessList: (list) => setAccessList(list),
      onInvites: (list) => setInvites(list),
      onAuditLogs: (list) => setAuditLogs(list),
      onError: (err) => setCloudError(err.message),
    });

    return unsub;
  }, [authReady, user, activeWorkspaceId, isWorkspaceAdmin]);

  const planTier: PlanTier = resolveEffectivePlanTier(userProfile?.planTier, workspace?.planTier);
  const seatLimit =
    planTier === 'paid'
      ? Math.max(getSeatLimitForPlan('paid'), workspace?.seatLimit || 500)
      : getSeatLimitForPlan('free');
  const canEdit = user
    ? Boolean(user.emailVerified && canRolePerform(currentRole, 'edit_org'))
    : true;

  const actorName = user?.displayName || user?.email || 'あっしぃ ,';

  const handleSaveMember = async (updatedMember: OrgMember, isNew: boolean) => {
    setCloudError(null);
    setCloudMessage(null);

    if (isNew) {
      const check = canAddOrgNode(planTier, members.length, seatLimit);
      if (!check.allowed) {
        throw new Error(check.reason || 'メンバー上限に達しています。');
      }
    }

    const nextMembers = isNew
      ? [...members, updatedMember]
      : members.map((m) => (m.id === updatedMember.id ? updatedMember : m));

    setMembers(nextMembers);

    if (user && user.emailVerified && activeWorkspaceId) {
      setIsSavingCloud(true);
      try {
        const sortOrder = nextMembers.findIndex((m) => m.id === updatedMember.id);
        await saveOrgMemberToCloud(
          activeWorkspaceId,
          updatedMember,
          sortOrder >= 0 ? sortOrder : nextMembers.length,
          cloudIds.has(updatedMember.id),
          user.uid,
          actorName
        );
        setCloudMessage(`「${updatedMember.name}」をFirestoreへ保存しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleDeleteMember = async (target: OrgMember) => {
    if (target.id === 'assie') return;
    setCloudError(null);
    setCloudMessage(null);
    setMembers((prev) => prev.filter((m) => m.id !== target.id));

    if (user && user.emailVerified && activeWorkspaceId && cloudIds.has(target.id)) {
      setIsSavingCloud(true);
      try {
        await deleteOrgMemberFromCloud(
          activeWorkspaceId,
          target.id,
          target.name,
          user.uid,
          actorName
        );
        setCloudMessage(`「${target.name}」をFirestoreから削除しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleSaveOrgToCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      await saveAllOrgMembersToCloud(
        activeWorkspaceId,
        members,
        cloudIds,
        user.uid,
        actorName
      );
      setCloudMessage(`全${members.length}名の組織図データをFirestoreへ保存しました。`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'クラウド保存に失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleReloadOrgFromCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      const { members: loadedMembers, cloudIds: ids } =
        await loadOrgMembersFromCloud(activeWorkspaceId);
      setCloudIds(ids);
      if (loadedMembers.length > 0) {
        setMembers(loadedMembers);
        setCloudMessage(`Firestoreから${loadedMembers.length}名の組織図データを読み込みました。`);
      } else {
        setCloudMessage('Firestoreにまだ保存データがないため、初期11名を表示しています。');
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'クラウド読み込みに失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleRequestAddMember = () => {
    const check = canAddOrgNode(planTier, members.length, seatLimit);
    if (!check.allowed) {
      setCloudError(check.reason || 'メンバー上限に達しています。');
      setActiveTab('cloud');
      return;
    }
    setSelectedMember(null);
    setIsCreatingMember(true);
  };

  const handleSaveLead = async (updatedLead: WebLead, isNew: boolean) => {
    setCloudError(null);
    setCloudMessage(null);
    setLeads((prev) =>
      isNew ? [updatedLead, ...prev] : prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
    );

    if (user && user.emailVerified && activeWorkspaceId) {
      setIsSavingCloud(true);
      try {
        await saveWebLeadToCloud(
          activeWorkspaceId,
          updatedLead,
          leadCloudIds.has(updatedLead.id),
          user.uid,
          actorName
        );
        setCloudMessage(`Web案件「${updatedLead.clientName}」をFirestoreへ保存しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleDeleteLead = async (target: WebLead) => {
    setCloudError(null);
    setCloudMessage(null);
    setLeads((prev) => prev.filter((l) => l.id !== target.id));

    if (user && user.emailVerified && activeWorkspaceId && leadCloudIds.has(target.id)) {
      setIsSavingCloud(true);
      try {
        await deleteWebLeadFromCloud(
          activeWorkspaceId,
          target.id,
          target.clientName,
          user.uid,
          actorName
        );
        setCloudMessage(`Web案件「${target.clientName}」をFirestoreから削除しました。`);
      } finally {
        setIsSavingCloud(false);
      }
    }
  };

  const handleSaveAllLeadsToCloud = async () => {
    if (!user || !user.emailVerified || !activeWorkspaceId) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    setCloudMessage(null);
    try {
      await saveAllWebLeadsToCloud(
        activeWorkspaceId,
        leads,
        leadCloudIds,
        user.uid,
        actorName
      );
      setCloudMessage(`全${leads.length}件の医療・福祉Web案件をFirestoreへ保存しました。`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Web案件のクラウド保存に失敗しました。');
    } finally {
      setIsSavingCloud(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-x-hidden">
      {/* Top Free Tier Notice Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white px-4 py-2 text-xs font-semibold text-center flex items-center justify-center gap-2 shadow-sm">
        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
        <span>【 完全無料プランで全稼働・収益化へ 】 fukuoka.website 中核・［ assie, Productions - Fukuoka . ］実稼働中</span>
      </div>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 md:sticky md:top-0 z-30 shadow-xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-slate-900 flex items-center justify-center text-white font-bold text-base shadow-sm shrink-0">
              🏢
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-lg font-bold font-display tracking-tight text-slate-900 whitespace-nowrap truncate">
                  Office Org Chart
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold tracking-wider shrink-0">
                  福岡拠点
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-medium truncate">
                <span>{ORG_METADATA.systemName}</span>
                <span>•</span>
                <a
                  href={ORG_METADATA.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <Globe className="w-3 h-3" /> fukuoka.website
                </a>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (user ? setActiveTab('cloud') : setIsAuthModalOpen(true))}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-[11px] sm:text-xs hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? <Cloud className="w-3.5 h-3.5 text-emerald-600" /> : <LogIn className="w-3.5 h-3.5 text-indigo-600" />}
              <span>
                {user
                  ? `${formatAccountRoleSummary(userProfile?.role, workspaceRole)} · ${getPlanLabel(planTier)}`
                  : 'ログイン'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsDocModalOpen(true)}
              aria-label="仕様書を表示"
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">仕様書を表示</span>
            </button>
          </div>
        </div>

        {/* Clean Single-Row Tab Bar */}
        <div className="border-t border-slate-100 bg-slate-50/80">
          <nav
            aria-label="メインナビゲーション"
            className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 flex items-center gap-1 overflow-x-auto"
          >
            {[
              { id: 'monitor', label: '稼働モニター', icon: Eye },
              { id: 'automation', label: '収益化ロードマップ', icon: Workflow },
              { id: 'org-chart', label: '組織図', icon: Users },
              { id: 'leads', label: 'Web案件・医療福祉', icon: BriefcaseBusiness },
              { id: 'video', label: '動画生成・操作説明書', icon: Clapperboard },
              { id: 'delegate', label: 'AIタスク指示', icon: Send },
              { id: 'gates', label: '二段の鍵', icon: ShieldCheck },
              { id: 'assistant', label: 'Jennifer相談室', icon: Bot },
              { id: 'cloud', label: 'クラウド・権限', icon: Cloud },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ActiveTab)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-indigo-600" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white py-10 px-4 sm:px-6 relative overflow-hidden">
        <div className="max-w-[1440px] mx-auto relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl sm:rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold tracking-wider mb-3">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Spark無料プランで24時間フル稼働・収益化</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight leading-snug text-white">
              【 fukuoka.website 】
              <span className="inline-block">［ assie, Productions - Fukuoka . ］統括センター</span>
            </h2>
            <p className="text-slate-300 text-sm mt-2 max-w-2xl leading-relaxed">
              <a
                href={ORG_METADATA.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 underline font-medium"
              >
                fukuoka.website
              </a>{' '}
              を核に、Webサイト未存在の医療・福祉案件獲得、kintone型業務台帳、動画制作スタジオ、そして{' '}
              <strong className="text-indigo-300">グルグルさん</strong>・
              <strong className="text-indigo-300">Adobe Firefly</strong>・
              <strong className="text-indigo-300">Codex</strong>・
              <strong className="text-indigo-300">GitHub</strong> と内部監査{' '}
              <strong className="text-indigo-300">Neon</strong> が連携して24時間フル稼働します。
            </p>
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/10 shrink-0 space-y-2">
            <div className="text-xs font-bold tracking-wider text-slate-300 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-current" /> 公式サポーター（組織全体支援）
            </div>
            <div className="space-y-1.5 text-xs text-slate-200">
              <div className="flex items-center justify-between gap-4">
                <span>🤖 グルグルさん</span>
                <span className="text-emerald-300 font-mono text-[11px]">アプリ構築・開発支援</span>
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
        {activeTab === 'monitor' && (
          <LiveOperationsMonitor
            leads={leads}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'automation' && <OfficeAutomationRoadmap />}
        {activeTab === 'org-chart' && (
          <OrgChartGrid
            members={members}
            canEdit={canEdit}
            isSignedIn={Boolean(user && user.emailVerified)}
            isSavingCloud={isSavingCloud}
            cloudMemberCount={cloudIds.size}
            planTier={planTier}
            seatLimit={seatLimit}
            onSelectMember={(m) => {
              setIsCreatingMember(false);
              setSelectedMember(m);
            }}
            onRequestAddMember={handleRequestAddMember}
            onSaveToCloud={handleSaveOrgToCloud}
            onOpenPricing={() => setActiveTab('cloud')}
          />
        )}
        {activeTab === 'leads' && (
          <WebDesignPipelinePanel
            leads={leads}
            members={members}
            canEdit={canEdit}
            isSignedIn={Boolean(user && user.emailVerified)}
            isSavingCloud={isSavingCloud}
            cloudLeadCount={leadCloudIds.size}
            onSaveLead={handleSaveLead}
            onDeleteLead={handleDeleteLead}
            onSaveAllLeadsToCloud={handleSaveAllLeadsToCloud}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}
        {activeTab === 'video' && (
          <div className="space-y-8">
            <OnboardingGuideSection onNavigateTab={(tab) => setActiveTab(tab)} />
            <VideoStudioPanel onNavigateTab={(tab) => setActiveTab(tab)} />
          </div>
        )}
        {activeTab === 'delegate' && (
          <AgentDelegationPanel
            planTier={planTier}
            onOpenPricing={() => setActiveTab('cloud')}
          />
        )}
        {activeTab === 'gates' && <GateSimulator />}
        {activeTab === 'assistant' && <AiAssistantChat />}
        {activeTab === 'cloud' && (
          <CloudAccessPanel
            user={user}
            authReady={authReady}
            userProfile={userProfile}
            workspace={workspace}
            memberships={memberships}
            activeWorkspaceId={activeWorkspaceId}
            currentRole={currentRole}
            workspaceRole={workspaceRole}
            isGlobalAdmin={isGlobalAdmin}
            effectivePlanTier={planTier}
            members={members}
            cloudMemberCount={cloudIds.size}
            accessList={accessList}
            invites={invites}
            auditLogs={auditLogs}
            myUpgradeRequests={myUpgradeRequests}
            mySupportTickets={mySupportTickets}
            adminUsers={adminUsers}
            adminUpgradeRequests={adminUpgradeRequests}
            adminSupportTickets={adminSupportTickets}
            isSavingCloud={isSavingCloud}
            cloudMessage={cloudMessage}
            cloudError={cloudError}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onSwitchWorkspace={(wsId) => {
              setActiveWorkspaceId(wsId);
              setMembers(ORG_MEMBERS);
            }}
            onCreateWorkspace={async (name) => {
              if (!user) return;
              const created = await createAdditionalWorkspace(name, user);
              setMemberships((prev) => [...prev, created]);
              setActiveWorkspaceId(created.workspaceId);
              setMembers(ORG_MEMBERS);
              setCloudMessage(`新規ワークスペース「${created.workspaceName}」を作成しました。`);
            }}
            onUpdateWorkspaceName={async (name) => {
              if (!user || !activeWorkspaceId) return;
              await updateWorkspaceName(activeWorkspaceId, name, user.uid, actorName);
              setCloudMessage('ワークスペース名を更新しました。');
            }}
            onSaveOrgToCloud={handleSaveOrgToCloud}
            onReloadOrgFromCloud={handleReloadOrgFromCloud}
            onResetToInitialData={() => {
              setMembers(ORG_MEMBERS);
              setCloudMessage('初期組織図データ（11名）を再読込しました。');
            }}
            onTogglePlanTier={async (tier) => {
              if (!user || !activeWorkspaceId) return;
              await updateWorkspacePlanFlag(activeWorkspaceId, tier, user.uid, actorName);
              setCloudMessage(
                `課金ステータスフラグを「${getPlanLabel(tier)}」に更新しました（実決済は未接続）。`
              );
            }}
            onChangeMemberRole={async (targetUid, displayName, newRole) => {
              if (!user || !activeWorkspaceId) return;
              await updateMemberAccessRole(
                activeWorkspaceId,
                targetUid,
                displayName,
                newRole,
                user.uid,
                actorName
              );
              setCloudMessage(`${displayName} のロールを「${getRoleLabel(newRole)}」に変更しました。`);
            }}
            onRemoveAccess={async (targetUid, displayName) => {
              if (!user || !activeWorkspaceId) return;
              await removeMemberAccess(activeWorkspaceId, targetUid, displayName, user.uid, actorName);
              setCloudMessage(`${displayName} のアクセス権を削除しました。`);
            }}
            onCreateInvite={async (email, role) => {
              if (!user || !activeWorkspaceId) return '';
              return createWorkspaceInvite(
                activeWorkspaceId,
                workspace?.name || '［ assie, Productions - Fukuoka . ］',
                email,
                role,
                user.uid,
                actorName
              );
            }}
            onRevokeInvite={async (code) => {
              if (!activeWorkspaceId) return;
              await revokeWorkspaceInvite(activeWorkspaceId, code);
            }}
            onJoinWorkspace={async (wsId, code) => {
              if (!user) return;
              const membership = await joinWorkspaceWithInvite(wsId, code, user);
              setMemberships((prev) =>
                prev.some((m) => m.workspaceId === membership.workspaceId)
                  ? prev
                  : [...prev, membership]
              );
              setActiveWorkspaceId(membership.workspaceId);
              setCloudMessage(`「${membership.workspaceName}」へ参加しました。`);
            }}
            onSubmitUpgradeRequest={async (orgName, note, agreedToTerms) => {
              if (!user || !activeWorkspaceId) return;
              await submitUpgradeRequest(
                activeWorkspaceId,
                workspace?.name || 'ASSIE Productions - Fukuoka',
                orgName,
                note,
                agreedToTerms,
                user
              );
            }}
            onAdminUpdateUserRoleAndPlan={async (targetUser, role, nextPlanTier) => {
              if (!user) return;
              await adminUpdateUserRoleAndPlan(
                targetUser,
                role,
                nextPlanTier,
                user.uid,
                actorName
              );
              setCloudMessage(
                `${targetUser.displayName} の権限を「${getRoleLabel(role)} · ${getPlanLabel(nextPlanTier)}」へ更新しました。`
              );
            }}
            onAdminProcessUpgradeRequest={async (req, decision) => {
              if (!user) return;
              await adminProcessUpgradeRequest(req, decision, user.uid, actorName);
              setCloudMessage(
                decision === 'approved'
                  ? `「${req.organizationName}」の有料申込を承認し、有料フラグをONにしました。`
                  : `「${req.organizationName}」の申込を見送りに更新しました。`
              );
            }}
            onAdminUpdateSupportTicket={async (ticket, nextStatus, effectiveDateNote) => {
              if (!user) return;
              await adminUpdateSupportTicket(ticket, nextStatus, effectiveDateNote, user.uid);
              setCloudMessage(`受付番号「${ticket.ticketNumber}」の対応状況を更新しました。`);
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-4 sm:px-6 text-center text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-700">{ORG_METADATA.systemName}</span>
            <span>— {ORG_METADATA.projectName}（Firebase Spark無料・実稼働中）</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={ORG_METADATA.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" /> fukuoka.website
            </a>
            <span>•</span>
            <button type="button" onClick={() => setLegalModalTab('terms')} className="hover:text-slate-900 hover:underline">
              利用規約
            </button>
            <button type="button" onClick={() => setLegalModalTab('privacy')} className="hover:text-slate-900 hover:underline">
              プライバシー・個人情報
            </button>
            <button type="button" onClick={() => setLegalModalTab('tokusho')} className="hover:text-slate-900 hover:underline">
              特定商取引法表記
            </button>
            <button type="button" onClick={() => setLegalModalTab('support')} className="hover:text-slate-900 hover:underline">
              サポート窓口
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setIsDocModalOpen(true)}
              className="text-indigo-600 font-semibold hover:underline"
            >
              仕様PDF・原文を見る
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <MemberModal
        member={selectedMember}
        isCreating={isCreatingMember}
        canEdit={canEdit}
        allMembers={members}
        onClose={() => {
          setSelectedMember(null);
          setIsCreatingMember(false);
        }}
        onSaveMember={handleSaveMember}
        onDeleteMember={handleDeleteMember}
      />
      <DocumentViewerModal isOpen={isDocModalOpen} onClose={() => setIsDocModalOpen(false)} />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <LegalSupportModal
        isOpen={legalModalTab !== null}
        initialTab={legalModalTab || 'terms'}
        onClose={() => setLegalModalTab(null)}
        user={user}
        mySupportTickets={mySupportTickets}
        onSubmitSupportTicket={async (category, subject, message) => {
          if (!user || !user.emailVerified) {
            throw new Error('メール確認済みアカウントでのログインが必要です。');
          }
          return submitSupportTicket(category, subject, message, user);
        }}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
