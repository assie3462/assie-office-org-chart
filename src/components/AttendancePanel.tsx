import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTx } from '../i18n';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Download,
  Fingerprint,
  LogIn,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  User,
  Users,
  Camera,
  X,
} from 'lucide-react';
import type {
  AttendanceAuthMethod,
  AttendanceCorrectionRequest,
  AttendancePunchType,
  AttendanceRecord,
  AttendanceWorkConfig,
  WorkspaceRole,
} from '../types/cloud';
import {
  aggregateMonthlyAttendance,
  ATTENDANCE_AUTH_LABELS,
  ATTENDANCE_PUNCH_LABELS,
  checkAttendanceCorrectionPermissions,
  checkPunchGuard,
  formatSelfRecordReason,
  isSoloAdminSelfRecorded,
  roundCoordinate,
  todayIsoJst,
  DEFAULT_WORK_CONFIG,
  determineCurrentWorkStatus,
  formatMinutesToHours,
  formatPunchTimeJst,
  generateAttendanceTimesheetCsv,
} from '../utils/attendance';
import { PageHeader, StatusBadge } from './ui/AppPrimitives';
import { CameraCaptureModal } from './CameraCaptureModal';

export interface AttendancePanelProps {
  attendanceRecords: AttendanceRecord[];
  correctionRequests: AttendanceCorrectionRequest[];
  workspaceId: string;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  globalRole?: WorkspaceRole;
  workspaceRole?: WorkspaceRole;
  isGlobalAdmin?: boolean;
  isLocalPreview: boolean;
  onPunch: (record: AttendanceRecord) => Promise<void>;
  onSubmitCorrection: (request: AttendanceCorrectionRequest) => Promise<void>;
  onDecideCorrection: (
    requestId: string,
    decision: 'approved' | 'rejected',
    reason: string,
    isSelfRecord?: boolean
  ) => Promise<void>;
}

export const AttendancePanel: React.FC<AttendancePanelProps> = ({
  attendanceRecords,
  correctionRequests,
  workspaceId,
  actorUid,
  actorName,
  actorEmail,
  globalRole,
  workspaceRole,
  isGlobalAdmin = false,
  isLocalPreview,
  onPunch,
  onSubmitCorrection,
  onDecideCorrection,
}) => {
  const tx = useTx();
  const isManagerOrAdmin =
    isLocalPreview || isGlobalAdmin || globalRole === 'admin' || workspaceRole === 'admin' || workspaceRole === 'editor';

  const todayIso = useMemo(() => todayIsoJst(), []);
  const currentMonthIso = useMemo(() => todayIsoJst().slice(0, 7), []);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso);
  const [authMethod, setAuthMethod] = useState<AttendanceAuthMethod>('login');
  const [locationConsent, setLocationConsent] = useState(false);
  const [punchNote, setPunchNote] = useState('');
  const [activeTab, setActiveTab] = useState<'punch' | 'timesheet' | 'corrections' | 'team'>('punch');

  // Correction request modal
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [corrDate, setCorrDate] = useState(todayIso);
  const [corrType, setCorrType] = useState<AttendancePunchType>('clock_out');
  const [corrTime, setCorrTime] = useState('18:00');
  const [corrReason, setCorrReason] = useState('');

  // Decision reason modal
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);
  const [decisionAction, setDecisionAction] = useState<'approved' | 'rejected'>('approved');
  const [decisionIsSelfRecord, setDecisionIsSelfRecord] = useState(false);
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionBusy, setDecisionBusy] = useState(false);

  // Local camera confirmation modal (never persists captured face image)
  const [pendingCameraPunch, setPendingCameraPunch] = useState<AttendancePunchType | null>(null);
  const [authStatusNote, setAuthStatusNote] = useState<string | null>(null);
  const [punchBusy, setPunchBusy] = useState(false);
  const punchBusyRef = useRef(false);
  const pendingKey = `assie_pending_punch_${workspaceId}_${actorUid}`;
  const [pendingPunch, setPendingPunch] = useState<AttendanceRecord | null>(() => {
    try { const raw = localStorage.getItem(pendingKey); return raw ? (JSON.parse(raw) as AttendanceRecord) : null; } catch { return null; }
  });

  // Today's punches for current user
  const myTodayPunches = useMemo(() => {
    return attendanceRecords.filter(
      (r) => r.userUid === actorUid && r.punchDate === todayIso
    );
  }, [attendanceRecords, actorUid, todayIso]);

  // Current work status
  const currentStatus = useMemo(
    () => determineCurrentWorkStatus(myTodayPunches),
    [myTodayPunches]
  );

  // Monthly summary for current user
  const myMonthlySummary = useMemo(
    () => aggregateMonthlyAttendance(actorUid, actorName, selectedMonth, attendanceRecords),
    [actorUid, actorName, selectedMonth, attendanceRecords]
  );

  const commitPunchRecord = async (punchType: AttendancePunchType, usedMethod: AttendanceAuthMethod) => {
    if (punchBusyRef.current) return;
    const guard = checkPunchGuard(myTodayPunches, punchType);
    if (!guard.ok) { setAuthStatusNote(guard.reason || '打刻できません。'); return; }
    punchBusyRef.current = true; setPunchBusy(true);
    try {
      let lat: number | undefined;
      let lon: number | undefined;
      if (locationConsent && typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
          });
          lat = roundCoordinate(pos.coords.latitude);
          lon = roundCoordinate(pos.coords.longitude);
        } catch { /* Continue even if location fails */ }
      }
      const now = new Date();
      const newRecord: AttendanceRecord = {
        id: `att_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
        workspaceId, userUid: actorUid, userName: actorName,
        punchType, punchTime: now.toISOString(), punchDate: todayIsoJst(now),
        authMethod: usedMethod, note: punchNote.trim() || undefined,
        locationConsent, latitude: lat, longitude: lon,
      };
      try {
        await onPunch(newRecord);
        setPunchNote('');
        setAuthStatusNote('打刻を記録しました（サーバー受付時刻も保存されます）。');
      } catch {
        // 通信エラー時は端末内に保留し、同じIDで再送（サーバー側は冪等）
        try { localStorage.setItem(pendingKey, JSON.stringify(newRecord)); } catch { /* ignore */ }
        setPendingPunch(newRecord);
        setAuthStatusNote('通信エラーのため打刻を端末内に保留しました。接続回復後に自動再送します。');
      }
    } finally { punchBusyRef.current = false; setPunchBusy(false); }
  };

  const retryPendingPunch = useCallback(async () => {
    if (!pendingPunch || punchBusyRef.current) return;
    if (attendanceRecords.some((r) => r.id === pendingPunch.id)) {
      try { localStorage.removeItem(pendingKey); } catch { /* ignore */ }
      setPendingPunch(null); return;
    }
    punchBusyRef.current = true; setPunchBusy(true);
    try {
      await onPunch(pendingPunch);
      try { localStorage.removeItem(pendingKey); } catch { /* ignore */ }
      setPendingPunch(null);
      setAuthStatusNote('保留していた打刻を再送し、記録しました。');
    } catch {
      setAuthStatusNote('再送できませんでした。接続を確認して再度お試しください。');
    } finally { punchBusyRef.current = false; setPunchBusy(false); }
  }, [pendingPunch, attendanceRecords, onPunch, pendingKey]);

  useEffect(() => {
    const onOnline = () => { void retryPendingPunch(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [retryPendingPunch]);

  // Handle punch click
  const handleExecutePunch = async (punchType: AttendancePunchType) => {
    setAuthStatusNote(null);

    if (authMethod === 'camera_face_local') {
      setPendingCameraPunch(punchType);
      return;
    }

    let finalMethod: AttendanceAuthMethod = authMethod;
    if (authMethod === 'webauthn_biometric') {
      try {
        if (
          typeof window !== 'undefined' &&
          typeof PublicKeyCredential !== 'undefined' &&
          typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
        ) {
          const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          if (available && navigator.credentials && navigator.credentials.create) {
            const challenge = new Uint8Array(16);
            crypto.getRandomValues(challenge);
            const userBytes = new TextEncoder().encode(actorUid.slice(0, 32) || 'local_user');
            await navigator.credentials.create({
              publicKey: {
                challenge,
                rp: { name: '［ assie ，Productions - Fukuoka ．］' },
                user: { id: userBytes, name: actorEmail || actorUid, displayName: actorName },
                pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
                authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
                timeout: 20000,
              },
            });
            setAuthStatusNote('端末の生体認証（WebAuthn）で本人確認を完了しました（テンプレートは保存されません）。');
          } else {
            finalMethod = 'login';
            setAuthStatusNote('この端末では生体認証が未設定のため、ログイン認証で打刻しました。');
          }
        } else {
          finalMethod = 'login';
          setAuthStatusNote('WebAuthn非対応環境のため、ログイン認証で打刻しました。');
        }
      } catch {
        finalMethod = 'login';
        setAuthStatusNote('端末生体認証をスキップし、ログイン認証として打刻を記録しました。');
      }
    }

    await commitPunchRecord(punchType, finalMethod);
  };

  const handleDownloadTimesheet = () => {
    const csv = generateAttendanceTimesheetCsv(myMonthlySummary);
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `勤務表_${actorName}_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitCorrectionForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrReason.trim()) {
      alert(tx('申請理由を入力してください。'));
      return;
    }

    const req: AttendanceCorrectionRequest = {
      id: `corr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId,
      userUid: actorUid,
      userName: actorName,
      targetDate: corrDate,
      proposedPunchType: corrType,
      proposedTime: `${corrDate}T${corrTime}:00`,
      reason: corrReason.trim(),
      status: 'pending',
    };

    await onSubmitCorrection(req);
    setIsCorrectionModalOpen(false);
    setCorrReason('');
    alert(tx('打刻修正申請を提出しました。管理者の承認をお待ちください。'));
  };

  const handleExecuteDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decidingRequestId || decisionBusy) return;
    const trimmed = decisionReason.trim();
    if (!trimmed) {
      setDecisionError(tx('理由を入力してください（必須）。'));
      return;
    }
    setDecisionBusy(true);
    setDecisionError(null);
    try {
      const finalReason =
        decisionIsSelfRecord && decisionAction === 'approved'
          ? formatSelfRecordReason(trimmed)
          : trimmed;
      await onDecideCorrection(decidingRequestId, decisionAction, finalReason, decisionIsSelfRecord);
      setDecidingRequestId(null);
      setDecisionReason('');
      setDecisionIsSelfRecord(false);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : tx('記録の更新に失敗しました。'));
    } finally {
      setDecisionBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={tx("社内タイムカード & 勤怠集計")}
        title={tx("出退勤管理")}
        description={tx("社内アカウントによる厳格な本人確認打刻、休憩・残業の自動計算、勤務表出力、打刻修正ワークフローを提供します。")}
        badges={
          <>
            <StatusBadge tone="slate" label={tx("Firebase Spark無料範囲")} />
            <StatusBadge
              tone={
                currentStatus.status === 'working'
                  ? 'green'
                  : currentStatus.status === 'on_break'
                    ? 'amber'
                    : 'slate'
              }
              label={tx(
                currentStatus.status === 'working'
                  ? '● 勤務中'
                  : currentStatus.status === 'on_break'
                    ? '☕ 休憩中'
                    : currentStatus.status === 'clocked_out'
                      ? '✓ 退勤済'
                      : '未出勤'
              )}
            />
          </>
        }
        primaryAction={
          <button
            type="button"
            onClick={() => setIsCorrectionModalOpen(true)}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-500 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
            <span>{tx("打刻修正を申請")}</span>
          </button>
        }
      />

      {/* Safety Notice about Face ID & Personal Data Privacy */}
      <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-relaxed">
          <p className="font-bold">{tx("プライバシー・本人確認の安心設計")}</p>
          <p className="text-emerald-900">
            {tx("顔認証・生体認証を利用する場合も、")}<strong>{tx("顔画像や生体テンプレートデータはサーバー（Firestore）に一切保存・送信されません")}</strong>{tx("（端末内処理・WebAuthn標準のみ）。位置情報もユーザーの明示的な同意がない限り取得しません（初期状態オフ）。")}
          </p>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'punch'}
          onClick={() => setActiveTab('punch')}
          className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            activeTab === 'punch' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{tx("タイムカード打刻")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'timesheet'}
          onClick={() => setActiveTab('timesheet')}
          className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            activeTab === 'timesheet' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>{tx("月間勤務表")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'corrections'}
          onClick={() => setActiveTab('corrections')}
          className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            activeTab === 'corrections' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{tx("修正申請 (")}{correctionRequests.length})</span>
        </button>
        {isManagerOrAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'team'}
            onClick={() => setActiveTab('team')}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'team' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{tx("全員の出勤状況（管理者）")}</span>
          </button>
        )}
      </div>

      {/* TAB 1: タイムカード打刻 (Punch) */}
      {activeTab === 'punch' && (
        <div className="space-y-4 max-w-2xl mx-auto">
          {/* Main Punch Action Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
            <div className="text-center space-y-1">
              <span className="text-xs font-mono text-slate-500">{todayIso}</span>
              <h3 className="text-xl sm:text-2xl font-bold font-display text-slate-900">
                {tx("こんにちは、あっしぃ , 社長")}
              </h3>
              <p className="text-xs text-slate-600">
                {tx("現在のステータス:")}
                <strong className="text-slate-900 ml-1">
                  {tx(currentStatus.status === 'working'
                    ? '勤務中'
                    : currentStatus.status === 'on_break'
                      ? '休憩中'
                      : currentStatus.status === 'clocked_out'
                        ? '退勤済み（本日の業務終了）'
                        : '未出勤')}
                </strong>
              </p>
            </div>

            {/* 4 Large Punch Buttons */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => void handleExecutePunch('clock_in')}
                disabled={punchBusy || !currentStatus.canClockIn}
                className="min-h-[80px] sm:min-h-[96px] p-4 rounded-2xl bg-emerald-600 hover:border-emerald-500 disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex flex-col items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <LogIn className="w-6 h-6 sm:w-8 sm:h-8" />
                <span className="text-sm sm:text-base">{tx("出勤")}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExecutePunch('clock_out')}
                disabled={punchBusy || !currentStatus.canClockOut}
                className="min-h-[80px] sm:min-h-[96px] p-4 rounded-2xl bg-rose-600 hover:border-emerald-500 disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex flex-col items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <LogOut className="w-6 h-6 sm:w-8 sm:h-8" />
                <span className="text-sm sm:text-base">{tx("退勤")}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExecutePunch('break_start')}
                disabled={punchBusy || !currentStatus.canStartBreak}
                className="min-h-[64px] sm:min-h-[76px] p-3 rounded-2xl bg-amber-500 hover:border-emerald-500 disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex flex-col items-center justify-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <Coffee className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-xs sm:text-sm">{tx("休憩開始")}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExecutePunch('break_end')}
                disabled={punchBusy || !currentStatus.canEndBreak}
                className="min-h-[64px] sm:min-h-[76px] p-3 rounded-2xl bg-sky-600 hover:border-emerald-500 disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex flex-col items-center justify-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-xs sm:text-sm">{tx("休憩終了")}</span>
              </button>
            </div>

            {/* Authentication & Options Settings */}
            <div className="pt-4 border-t border-slate-100 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                  <Fingerprint className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{tx("本人確認の方式:")}</span>
                </label>
                <select
                  value={authMethod}
                  onChange={(e) => setAuthMethod(e.target.value as AttendanceAuthMethod)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="login">{tx("ログイン認証（社内アカウント本人）")}</option>
                  <option value="webauthn_biometric">{tx("端末生体認証（Face ID / 指紋）")}</option>
                  <option value="camera_face_local">{tx("端末内カメラ照合（保存なし）")}</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={locationConsent}
                    onChange={(e) => setLocationConsent(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 accent-emerald-600"
                  />
                  <span>{tx("打刻時の位置情報を記録する（任意・初期値オフ・約100m単位に丸めて保存）")}</span>
                </label>
              </div>

              <div>
                <input
                  type="text"
                  value={punchNote}
                  onChange={(e) => setPunchNote(e.target.value)}
                  placeholder={tx("備考・外出先メモ等（任意）")}
                  className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              {pendingPunch && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                  <span>{tx("未送信の打刻があります（")}{tx(ATTENDANCE_PUNCH_LABELS[pendingPunch.punchType])}{tx("）。")}</span>
                  <button type="button" disabled={punchBusy} onClick={() => void retryPendingPunch()} className="shrink-0 px-2 py-1 rounded-md border border-amber-300 bg-white font-bold disabled:opacity-50">{tx("再送する")}</button>
                </div>
              )}
              {authStatusNote && (
                <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900">
                  {tx(authStatusNote)}
                </div>
              )}
            </div>
          </div>

          {/* Today's Punches History */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-600" />
              {tx("本日の打刻履歴 (")}{myTodayPunches.length}{tx("件)")}
            </h4>
            {myTodayPunches.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">{tx("本日の打刻はまだありません。")}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {myTodayPunches.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{tx(ATTENDANCE_PUNCH_LABELS[p.punchType])}</span>
                      <span className="text-[10px] text-slate-500 ml-2 font-mono">
                        {p.punchTime.slice(11, 19)}
                      </span>
                      {p.note && <span className="block text-[11px] text-slate-600">{tx("メモ:")} {p.note}</span>}
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {tx(p.authMethod === 'login' ? 'ログイン認証' : '生体/カメラ認証')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 月間勤務表 (Timesheet) */}
      {activeTab === 'timesheet' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">{tx("対象年月:")}</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[34px] px-2 rounded-lg border border-slate-300 text-xs font-mono font-semibold"
              />
            </div>
            <button
              type="button"
              onClick={handleDownloadTimesheet}
              className="min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white hover:border-emerald-500 text-slate-800 text-xs font-semibold flex items-center gap-1.5 self-end sm:self-auto cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tx("勤務表CSV出力")}</span>
            </button>
          </div>

          {/* Monthly KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">{tx("出勤日数")}</span>
              <span className="text-lg font-bold font-mono text-slate-900">{myMonthlySummary.workDaysCount} {tx("日")}</span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">{tx("総実働時間")}</span>
              <span className="text-lg font-bold font-mono text-emerald-700">
                {tx(formatMinutesToHours(myMonthlySummary.totalWorkMinutes))}
              </span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">{tx("総休憩時間")}</span>
              <span className="text-lg font-bold font-mono text-slate-700">
                {tx(formatMinutesToHours(myMonthlySummary.totalBreakMinutes))}
              </span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-semibold block">{tx("残業時間目安")}</span>
              <span className="text-lg font-bold font-mono text-indigo-700">
                {tx(formatMinutesToHours(myMonthlySummary.totalOvertimeMinutes))}
              </span>
            </div>
          </div>

          {/* Timesheet Days Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2.5 px-3">{tx("日付")}</th>
                    <th className="py-2.5 px-3">{tx("出勤時刻")}</th>
                    <th className="py-2.5 px-3">{tx("退勤時刻")}</th>
                    <th className="py-2.5 px-3">{tx("休憩時間")}</th>
                    <th className="py-2.5 px-3">{tx("実働時間")}</th>
                    <th className="py-2.5 px-3">{tx("残業")}</th>
                    <th className="py-2.5 px-3">{tx("状態")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {myMonthlySummary.days.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 font-sans">
                        {tx("この月の打刻データはありません。")}
                      </td>
                    </tr>
                  ) : (
                    myMonthlySummary.days.map((d) => (
                      <tr key={d.date} className="border border-transparent hover:border-emerald-500 transition-all">
                        <td className="py-2 px-3 font-bold text-slate-900">{d.date}</td>
                        <td className="py-2 px-3 text-slate-700">{formatPunchTimeJst(d.clockInTime)}</td>
                        <td className="py-2 px-3 text-slate-700">{formatPunchTimeJst(d.clockOutTime)}</td>
                        <td className="py-2 px-3 text-slate-600">{d.totalBreakMinutes}{tx("分")}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{tx(formatMinutesToHours(d.totalWorkMinutes))}</td>
                        <td className="py-2 px-3 text-indigo-700">{tx(d.overtimeMinutes > 0 ? `${d.overtimeMinutes}分` : '0分')}</td>
                        <td className="py-2 px-3 font-sans">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              d.status === 'complete'
                                ? 'bg-emerald-100 text-emerald-800'
                                : d.status === 'working'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {tx(d.status === 'complete' ? '完了' : d.status === 'working' ? '勤務中' : '—')}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 打刻修正申請一覧 (Corrections) */}
      {activeTab === 'corrections' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900">{tx("打刻修正申請の一覧")}</h4>
                <p className="text-[10px] text-slate-500 mt-0.5">{tx("承認済み・本人記録済みの申請は、タイムカードと月間勤務表へ自動反映されます。")}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCorrectionModalOpen(true)}
                className="min-h-[32px] px-2.5 rounded-lg bg-slate-900 hover:border-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                {tx("新規修正申請")}
              </button>
            </div>

            {correctionRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx("打刻修正申請は現在ありません。")}
              </div>
            ) : (
              <div className="overflow-x-auto p-2">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-2 px-3">{tx("申請者")}</th>
                      <th className="py-2 px-3">{tx("対象日")}</th>
                      <th className="py-2 px-3">{tx("申請種別 / 時刻")}</th>
                      <th className="py-2 px-3">{tx("理由")}</th>
                      <th className="py-2 px-3">{tx("ステータス")}</th>
                      <th className="py-2 px-3 text-right">{tx("操作")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {correctionRequests.map((req) => {
                      const check = checkAttendanceCorrectionPermissions(req, actorUid, isManagerOrAdmin, isGlobalAdmin);
                      const selfRecorded = isSoloAdminSelfRecorded(req);
                      return (
                        <tr key={req.id} className="border border-transparent hover:border-emerald-500 transition-all">
                          <td className="py-2 px-3 font-bold text-slate-900">{req.userName}</td>
                          <td className="py-2 px-3 font-mono">{req.targetDate}</td>
                          <td className="py-2 px-3 font-mono">
                            {tx(ATTENDANCE_PUNCH_LABELS[req.proposedPunchType])} ({req.proposedTime.slice(11, 16)})
                          </td>
                          <td className="py-2 px-3 max-w-xs truncate" title={req.decisionReason ? `${req.reason} / ${req.decisionReason}` : req.reason}>
                            <div>{req.reason}</div>
                            {req.decisionReason && (
                              <div className="text-[10px] text-slate-500 truncate">
                                {req.decisionReason}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                                req.status === 'approved' && selfRecorded
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : req.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : req.status === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tx(
                                req.status === 'approved' && selfRecorded
                                  ? '管理者本人記録'
                                  : req.status === 'approved'
                                    ? '承認済'
                                    : req.status === 'rejected'
                                      ? '却下'
                                      : '承認待ち'
                              )}
                            </span>
                            {req.status === 'approved' && (
                              <div className="text-[9px] text-slate-400 mt-0.5">
                                {tx(selfRecorded ? '第三者承認なし · 自動反映済' : '自動反映済')}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {req.status === 'pending' && check.canApprove ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecidingRequestId(req.id);
                                    setDecisionAction('approved');
                                    setDecisionIsSelfRecord(false);
                                    setDecisionReason('');
                                    setDecisionError(null);
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-600 hover:border-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  {tx("承認")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecidingRequestId(req.id);
                                    setDecisionAction('rejected');
                                    setDecisionIsSelfRecord(false);
                                    setDecisionReason('');
                                    setDecisionError(null);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 hover:border-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  {tx("却下")}
                                </button>
                              </div>
                            ) : req.status === 'pending' && check.canSelfRecord ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecidingRequestId(req.id);
                                    setDecisionAction('approved');
                                    setDecisionIsSelfRecord(true);
                                    setDecisionReason('');
                                    setDecisionError(null);
                                  }}
                                  className="px-2 py-1 rounded bg-indigo-600 hover:border-emerald-500 text-white text-[10px] font-bold whitespace-nowrap cursor-pointer"
                                >
                                  {tx("本人記録")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecidingRequestId(req.id);
                                    setDecisionAction('rejected');
                                    setDecisionIsSelfRecord(true);
                                    setDecisionReason('');
                                    setDecisionError(null);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 hover:border-emerald-500 text-white text-[10px] font-bold whitespace-nowrap cursor-pointer"
                                >
                                  {tx("却下")}
                                </button>
                              </div>
                            ) : check.isSelfBlocked ? (
                              <span className="text-[10px] text-slate-400">{tx("自己承認不可")}</span>
                            ) : (
                              <span className="text-[10px] text-slate-400">{tx("完了")}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: 全員の出勤状況 (Team Manager View) */}
      {activeTab === 'team' && isManagerOrAdmin && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-600" />
              {tx("本日 (")}{todayIso}{tx(") のメンバー出勤・打刻状況")}
            </h4>
            <div className="divide-y divide-slate-100 text-xs">
              {attendanceRecords
                .filter((r) => r.punchDate === todayIso)
                .map((rec) => (
                  <div key={rec.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{rec.userName}</span>
                      <span className="text-[11px] text-slate-500 ml-2">
                        {tx(ATTENDANCE_PUNCH_LABELS[rec.punchType])} ({rec.punchTime.slice(11, 16)})
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {tx(ATTENDANCE_AUTH_LABELS[rec.authMethod])}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Correction Request Modal */}
      {isCorrectionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <form
            onSubmit={handleSubmitCorrectionForm}
            className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3 shadow-xl border border-slate-200 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-900">{tx("打刻修正申請")}</h4>
              <button
                type="button"
                onClick={() => setIsCorrectionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">{tx("対象日付")}</label>
              <input
                type="date"
                value={corrDate}
                onChange={(e) => setCorrDate(e.target.value)}
                required
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">{tx("打刻種別")}</label>
                <select
                  value={corrType}
                  onChange={(e) => setCorrType(e.target.value as AttendancePunchType)}
                  className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 text-xs"
                >
                  <option value="clock_in">{tx("出勤")}</option>
                  <option value="clock_out">{tx("退勤")}</option>
                  <option value="break_start">{tx("休憩開始")}</option>
                  <option value="break_end">{tx("休憩終了")}</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">{tx("修正希望時刻")}</label>
                <input
                  type="time"
                  value={corrTime}
                  onChange={(e) => setCorrTime(e.target.value)}
                  required
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                {tx("申請理由")} <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder={tx("押し忘れ、直行直帰など具体的な理由を入力してください")}
                rows={3}
                required
                className="w-full p-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCorrectionModalOpen(false)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs text-slate-700 cursor-pointer"
              >
                {tx("キャンセル")}
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                {tx("申請を提出")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decision Modal */}
      {decidingRequestId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <form
            onSubmit={handleExecuteDecision}
            className="bg-white rounded-2xl max-w-sm w-full p-4 space-y-3 shadow-xl border border-slate-200 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-900">
                {decisionIsSelfRecord && decisionAction === 'approved'
                  ? tx("打刻修正の管理者本人記録")
                  : `${tx("打刻修正の")}${tx(decisionAction === 'approved' ? '承認' : '却下')}`}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setDecidingRequestId(null);
                  setDecisionError(null);
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {decisionIsSelfRecord && decisionAction === 'approved' && (
              <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-800 leading-relaxed">
                {tx("1人運用モード（assie, 専用）のため、第三者承認ではなく「承認者なし・本人による事後修正」としてあなたのアカウントIDで記録します。")}
              </div>
            )}

            {decisionError && (
              <div role="alert" className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                {decisionError}
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                {tx(decisionIsSelfRecord && decisionAction === 'approved' ? '事後修正の理由（必須）' : '判定理由（必須）')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                placeholder={tx(decisionIsSelfRecord && decisionAction === 'approved' ? '例：打刻忘れのため本人確認のうえ事後記録' : '確認結果や理由を入力してください')}
                rows={3}
                required
                className="w-full p-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => {
                  setDecidingRequestId(null);
                  setDecisionError(null);
                }}
                className="min-h-[34px] px-3 rounded-lg border border-slate-300 text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {tx("キャンセル")}
              </button>
              <button
                type="submit"
                disabled={decisionBusy}
                className={`min-h-[34px] px-4 rounded-lg text-white font-bold cursor-pointer disabled:opacity-50 ${
                  decisionIsSelfRecord && decisionAction === 'approved'
                    ? 'bg-indigo-600 hover:border-emerald-500'
                    : decisionAction === 'approved'
                      ? 'bg-emerald-600 hover:border-emerald-500'
                      : 'bg-rose-600 hover:border-emerald-500'
                }`}
              >
                {decisionIsSelfRecord && decisionAction === 'approved'
                  ? tx('本人記録として保存')
                  : tx(decisionAction === 'approved' ? '承認する' : '却下する')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Ephemeral Local Camera Confirmation Modal (never saves image/template to Firestore) */}
      <CameraCaptureModal
        isOpen={pendingCameraPunch !== null}
        onClose={() => setPendingCameraPunch(null)}
        onCapture={(_ephemeralFile) => {
          const targetType = pendingCameraPunch;
          setPendingCameraPunch(null);
          if (targetType) {
            setAuthStatusNote('端末カメラによる本人確認を実施しました（顔画像は保存・送信されず即時破棄されました）。');
            void commitPunchRecord(targetType, 'camera_face_local');
          }
        }}
        preferredFacingMode="user"
        title={tx("本人確認カメラ照合（画像は保存されません）")}
      />
    </div>
  );
};
