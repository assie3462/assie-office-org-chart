import type {
  AttendanceAuthMethod,
  AttendanceCorrectionRequest,
  AttendancePunchType,
  AttendanceRecord,
  AttendanceWorkConfig,
} from '../types/cloud';

export const ATTENDANCE_AUTH_LABELS: Record<AttendanceAuthMethod, string> = {
  login: 'ログイン認証',
  webauthn_biometric: '端末生体認証',
  camera_face_local: '端末内カメラ照合',
};

export const ATTENDANCE_PUNCH_LABELS: Record<AttendancePunchType, string> = {
  clock_in: '出勤',
  clock_out: '退勤',
  break_start: '休憩開始',
  break_end: '休憩終了',
};

export const DEFAULT_WORK_CONFIG: AttendanceWorkConfig = {
  standardWorkMinutes: 480,
  standardBreakMinutes: 60,
  overtimeThresholdMinutes: 480,
  roundPunchMinutes: 1,
};

export function formatMinutesToHours(minutes: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(minutes) ? minutes : 0));
  return `${Math.floor(safe / 60)}時間${String(safe % 60).padStart(2, '0')}分`;
}

function toEpochMs(value: string): number {
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function minutesBetween(start: string, end: string): number {
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? Math.round((b - a) / 60000) : 0;
}

function toTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof value === 'object' && value !== null) {
    const v = value as { toMillis?: () => number; seconds?: number };
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
  }
  return 0;
}

/** ISO時刻（Z / +09:00 混在可）を JST の HH:mm 表示へ整形する。 */
export function formatPunchTimeJst(value: string | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) {
    return value.length >= 16 ? value.slice(11, 16) : value;
  }
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

/** 修正申請の proposedTime を JST オフセット付き ISO 文字列へ正規化する。 */
export function normalizeProposedPunchTimeIso(targetDate: string, proposedTime: string): string {
  const trimmed = (proposedTime || '').trim();
  if (/Z$|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const timeMatch = trimmed.match(/(\d{2}:\d{2})(?::(\d{2}))?/);
  if (timeMatch) {
    const hhmm = timeMatch[1];
    const ss = timeMatch[2] || '00';
    return `${targetDate}T${hhmm}:${ss}+09:00`;
  }
  return `${targetDate}T00:00:00+09:00`;
}

export function determineCurrentWorkStatus(records: AttendanceRecord[]) {
  const latest = [...records].sort((a, b) => toEpochMs(a.punchTime) - toEpochMs(b.punchTime)).at(-1);
  const status = !latest || latest.punchType === 'clock_out'
    ? (latest ? 'clocked_out' : 'not_started')
    : latest.punchType === 'break_start'
      ? 'on_break'
      : latest.punchType === 'clock_in' || latest.punchType === 'break_end'
        ? 'working'
        : 'not_started';
  return {
    status,
    canClockIn: status === 'not_started',
    canClockOut: status === 'working' || status === 'on_break',
    canStartBreak: status === 'working',
    canEndBreak: status === 'on_break',
  };
}

export const SELF_RECORD_REASON_PREFIX = '[管理者本人記録・第三者承認なし] ';

export function formatSelfRecordReason(reason: string): string {
  const clean = reason.trim();
  if (clean.startsWith(SELF_RECORD_REASON_PREFIX.trim())) {
    return clean.slice(0, 300);
  }
  return `${SELF_RECORD_REASON_PREFIX}${clean}`.slice(0, 300);
}

export function isSoloAdminSelfRecorded(request: AttendanceCorrectionRequest): boolean {
  if (request.status === 'pending') return false;
  const reason = request.decisionReason || '';
  return (
    reason.startsWith(SELF_RECORD_REASON_PREFIX.trim()) ||
    Boolean(request.decidedByUid && request.decidedByUid === request.userUid)
  );
}

export function checkAttendanceCorrectionPermissions(
  request: AttendanceCorrectionRequest,
  actorUid: string,
  isManagerOrAdmin: boolean,
  isGlobalAdmin: boolean = false
) {
  const isOwner = request.userUid === actorUid;
  const isPending = request.status === 'pending';
  const canSelfRecord = isGlobalAdmin && isOwner && isPending;
  return {
    canView: isOwner || isManagerOrAdmin || isGlobalAdmin,
    canEdit: isOwner && isPending,
    canApprove: isManagerOrAdmin && isPending && !isOwner,
    canReject: (isManagerOrAdmin && isPending && !isOwner) || canSelfRecord,
    canSelfRecord,
    isSelfBlocked: isManagerOrAdmin && isOwner && isPending && !isGlobalAdmin,
  };
}

/**
 * 承認済み・管理者本人記録済みの打刻修正申請を、元の打刻レコードに自動反映する。
 * - 元の打刻レコードは変更しない（不変の監査証跡として維持）。
 * - 同じ (userUid, date, punchType) スロットに承認済み修正がある場合は最新の修正を優先反映し二重計上を防ぐ。
 * - pending / rejected は反映しない。
 */
export function applyApprovedCorrectionsToAttendance(
  records: AttendanceRecord[],
  corrections: AttendanceCorrectionRequest[]
): AttendanceRecord[] {
  const approved = corrections.filter((req) => req.status === 'approved');
  if (approved.length === 0) return records;

  const latestBySlot = new Map<string, { req: AttendanceCorrectionRequest; orderMs: number }>();
  approved.forEach((req, index) => {
    const slotKey = `${req.userUid}|${req.targetDate}|${req.proposedPunchType}`;
    const orderMs =
      toTimestampMs(req.decidedAt) ||
      toTimestampMs(req.updatedAt) ||
      toTimestampMs(req.createdAt) ||
      index;
    const prev = latestBySlot.get(slotKey);
    if (!prev || orderMs >= prev.orderMs) {
      latestBySlot.set(slotKey, { req, orderMs });
    }
  });

  const keptRaw = records.filter((rec) => {
    const slotKey = `${rec.userUid}|${rec.punchDate}|${rec.punchType}`;
    return !latestBySlot.has(slotKey);
  });

  const synthesized: AttendanceRecord[] = [...latestBySlot.values()].map(({ req }) => ({
    id: `corr_applied_${req.id}`,
    workspaceId: req.workspaceId,
    userUid: req.userUid,
    userName: req.userName,
    punchType: req.proposedPunchType,
    punchTime: normalizeProposedPunchTimeIso(req.targetDate, req.proposedTime),
    punchDate: req.targetDate,
    authMethod: 'login',
    note: isSoloAdminSelfRecorded(req)
      ? `[管理者本人記録・自動反映] ${req.reason}`
      : `[修正承認・自動反映] ${req.reason}`,
    locationConsent: false,
    createdAt: req.decidedAt || req.updatedAt || req.createdAt,
  }));

  return [...keptRaw, ...synthesized].sort(
    (a, b) => toEpochMs(b.punchTime) - toEpochMs(a.punchTime)
  );
}

export interface AttendanceDaySummary {
  date: string;
  clockInTime?: string;
  clockOutTime?: string;
  totalBreakMinutes: number;
  totalWorkMinutes: number;
  overtimeMinutes: number;
  status: 'complete' | 'working' | 'incomplete';
}
export interface MonthlyAttendanceSummary {
  userUid: string;
  userName: string;
  month: string;
  workDaysCount: number;
  totalWorkMinutes: number;
  totalBreakMinutes: number;
  totalOvertimeMinutes: number;
  days: AttendanceDaySummary[];
}

export function aggregateMonthlyAttendance(
  userUid: string,
  userName: string,
  month: string,
  records: AttendanceRecord[],
  config: AttendanceWorkConfig = DEFAULT_WORK_CONFIG
): MonthlyAttendanceSummary {
  const grouped = new Map<string, AttendanceRecord[]>();
  records.filter(r => r.userUid === userUid && r.punchDate.startsWith(month)).forEach(r => {
    const list = grouped.get(r.punchDate) || [];
    list.push(r);
    grouped.set(r.punchDate, list);
  });
  const days = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, punches]) => {
    punches.sort((a, b) => toEpochMs(a.punchTime) - toEpochMs(b.punchTime));
    let clockInTime: string | undefined;
    let clockOutTime: string | undefined;
    let breakStart: string | undefined;
    let totalBreakMinutes = 0;
    for (const p of punches) {
      if (p.punchType === 'clock_in' && !clockInTime) clockInTime = p.punchTime;
      if (p.punchType === 'break_start') breakStart = p.punchTime;
      if (p.punchType === 'break_end' && breakStart) {
        totalBreakMinutes += minutesBetween(breakStart, p.punchTime);
        breakStart = undefined;
      }
      if (p.punchType === 'clock_out') clockOutTime = p.punchTime;
    }
    if (breakStart) totalBreakMinutes += minutesBetween(breakStart, new Date().toISOString());
    const totalWorkMinutes = clockInTime
      ? Math.max(0, minutesBetween(clockInTime, clockOutTime || new Date().toISOString()) - totalBreakMinutes)
      : 0;
    const status: AttendanceDaySummary['status'] = clockOutTime ? 'complete' : clockInTime ? 'working' : 'incomplete';
    return {
      date, clockInTime, clockOutTime, totalBreakMinutes, totalWorkMinutes,
      overtimeMinutes: Math.max(0, totalWorkMinutes - config.overtimeThresholdMinutes), status,
    };
  });
  return {
    userUid, userName, month, days,
    workDaysCount: days.filter(d => Boolean(d.clockInTime)).length,
    totalWorkMinutes: days.reduce((sum, d) => sum + d.totalWorkMinutes, 0),
    totalBreakMinutes: days.reduce((sum, d) => sum + d.totalBreakMinutes, 0),
    totalOvertimeMinutes: days.reduce((sum, d) => sum + d.overtimeMinutes, 0),
  };
}

export function generateAttendanceTimesheetCsv(summary: MonthlyAttendanceSummary): string {
  const rows = [
    ['日付', '出勤', '退勤', '休憩(分)', '実働(分)', '残業(分)', '状態'],
    ...summary.days.map(d => [
      d.date,
      d.clockInTime ? formatPunchTimeJst(d.clockInTime) : '',
      d.clockOutTime ? formatPunchTimeJst(d.clockOutTime) : '',
      String(d.totalBreakMinutes),
      String(d.totalWorkMinutes),
      String(d.overtimeMinutes),
      d.status,
    ]),
  ];
  return rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

/** 日本時間（Asia/Tokyo）の日付 YYYY-MM-DD。UTC日付ずれ防止。 */
export function todayIsoJst(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** 位置情報の最小化: 小数3桁（約100m）に丸める。 */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export interface PunchGuardResult { ok: boolean; reason?: string }

/**
 * 二重打刻防止ガード。
 * - 状態遷移として不可能な打刻（例: 未出勤で退勤、退勤済みで再出勤）を拒否
 * - 同種打刻が2分以内に既にある場合は連打・再送の重複として拒否
 */
export function checkPunchGuard(
  todayRecords: AttendanceRecord[],
  punchType: AttendancePunchType,
  nowMs: number = Date.now()
): PunchGuardResult {
  const status = determineCurrentWorkStatus(todayRecords);
  const allowed =
    punchType === 'clock_in' ? status.canClockIn
    : punchType === 'clock_out' ? status.canClockOut
    : punchType === 'break_start' ? status.canStartBreak
    : status.canEndBreak;
  if (!allowed) {
    return { ok: false, reason: `現在の状態では「${ATTENDANCE_PUNCH_LABELS[punchType]}」は打刻できません（二重打刻防止）。` };
  }
  const duplicate = todayRecords.some((r) => {
    if (r.punchType !== punchType) return false;
    const t = new Date(r.punchTime).getTime();
    return Number.isFinite(t) && Math.abs(nowMs - t) < 2 * 60 * 1000;
  });
  if (duplicate) {
    return { ok: false, reason: '直前に同じ打刻が記録されています（二重打刻防止）。' };
  }
  return { ok: true };
}
