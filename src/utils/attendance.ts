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

function minutesBetween(start: string, end: string): number {
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? Math.round((b - a) / 60000) : 0;
}

export function determineCurrentWorkStatus(records: AttendanceRecord[]) {
  const latest = [...records].sort((a, b) => a.punchTime.localeCompare(b.punchTime)).at(-1);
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

export function checkAttendanceCorrectionPermissions(
  request: AttendanceCorrectionRequest,
  actorUid: string,
  isManagerOrAdmin: boolean
) {
  const isOwner = request.userUid === actorUid;
  return {
    canView: isOwner || isManagerOrAdmin,
    canEdit: isOwner && request.status === 'pending',
    canApprove: isManagerOrAdmin && request.status === 'pending' && !isOwner,
    canReject: isManagerOrAdmin && request.status === 'pending' && !isOwner,
    isSelfBlocked: isManagerOrAdmin && isOwner && request.status === 'pending',
  };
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
    punches.sort((a, b) => a.punchTime.localeCompare(b.punchTime));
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
    ...summary.days.map(d => [d.date, d.clockInTime || '', d.clockOutTime || '', String(d.totalBreakMinutes), String(d.totalWorkMinutes), String(d.overtimeMinutes), d.status]),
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
