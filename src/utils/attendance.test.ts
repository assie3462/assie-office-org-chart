import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateMonthlyAttendance,
  applyApprovedCorrectionsToAttendance,
  checkAttendanceCorrectionPermissions,
  checkPunchGuard,
  determineCurrentWorkStatus,
  formatPunchTimeJst,
  formatSelfRecordReason,
  isSoloAdminSelfRecorded,
  normalizeProposedPunchTimeIso,
  roundCoordinate,
  SELF_RECORD_REASON_PREFIX,
  todayIsoJst,
} from './attendance.ts';

const rec = (punchType: string, punchTime: string) => ({ punchType, punchTime }) as never;

test('punch guard blocks invalid transition and duplicate', () => {
  assert.equal(checkPunchGuard([], 'clock_out').ok, false);
  assert.equal(checkPunchGuard([], 'clock_in').ok, true);
  const now = Date.parse('2026-12-20T09:00:00+09:00');
  assert.equal(checkPunchGuard([rec('clock_in', '2026-12-20T00:00:30.000Z')], 'break_start', now).ok, true);
  assert.equal(
    checkPunchGuard([rec('clock_in', '2026-12-20T00:00:00.000Z'), rec('break_start', '2026-12-20T03:00:00.000Z'), rec('break_end', '2026-12-20T03:59:30.000Z')], 'break_start', Date.parse('2026-12-20T13:00:00+09:00')).ok,
    true
  );
  // 退勤済みは再出勤不可
  assert.equal(checkPunchGuard([rec('clock_in', '2026-12-20T00:00:00.000Z'), rec('clock_out', '2026-12-20T09:00:00.000Z')], 'clock_in', now).ok, false);
});

test('jst date and coordinate rounding', () => {
  // UTC 2026-12-19 16:00 = JST 2026-12-20 01:00
  assert.equal(todayIsoJst(new Date('2026-12-19T16:00:00.000Z')), '2026-12-20');
  assert.equal(roundCoordinate(33.59012345), 33.59);
});

test('solo admin self-record mode is restricted to global admin only', () => {
  const ownPending = {
    id: 'c1',
    workspaceId: 'w1',
    userUid: 'assie_uid',
    userName: 'あっしぃ ,',
    targetDate: '2026-12-23',
    proposedPunchType: 'clock_in' as const,
    proposedTime: '2026-12-23T10:00:00',
    reason: '押し忘れ',
    status: 'pending' as const,
  };

  // Non-global workspace manager stays strictly blocked from self-approval
  const managerCheck = checkAttendanceCorrectionPermissions(ownPending, 'assie_uid', true, false);
  assert.equal(managerCheck.canApprove, false);
  assert.equal(managerCheck.canSelfRecord, false);
  assert.equal(managerCheck.isSelfBlocked, true);

  // Global admin (assie,) gets distinct solo self-record capability (never flagged as third-party approval)
  const adminOwnCheck = checkAttendanceCorrectionPermissions(ownPending, 'assie_uid', true, true);
  assert.equal(adminOwnCheck.canApprove, false);
  assert.equal(adminOwnCheck.canSelfRecord, true);
  assert.equal(adminOwnCheck.isSelfBlocked, false);

  // Global admin deciding another user's request uses standard approval path
  const adminOtherCheck = checkAttendanceCorrectionPermissions({ ...ownPending, userUid: 'other_uid' }, 'assie_uid', true, true);
  assert.equal(adminOtherCheck.canApprove, true);
  assert.equal(adminOtherCheck.canSelfRecord, false);
  assert.equal(adminOtherCheck.isSelfBlocked, false);
});

test('formatSelfRecordReason prefixes transparently and caps at 300 chars', () => {
  const formatted = formatSelfRecordReason('打刻忘れのため本人確認');
  assert.equal(formatted.startsWith(SELF_RECORD_REASON_PREFIX), true);
  assert.equal(formatSelfRecordReason(formatted), formatted);
  assert.equal(formatSelfRecordReason('あ'.repeat(400)).length, 300);

  const recorded = {
    id: 'c1',
    workspaceId: 'w1',
    userUid: 'assie_uid',
    userName: 'あっしぃ ,',
    targetDate: '2026-12-23',
    proposedPunchType: 'clock_out' as const,
    proposedTime: '2026-12-23T22:00:00',
    reason: '押し忘れ',
    status: 'approved' as const,
    decidedByUid: 'assie_uid',
    decisionReason: formatted,
  };
  assert.equal(isSoloAdminSelfRecorded(recorded), true);
  assert.equal(
    isSoloAdminSelfRecorded({ ...recorded, decidedByUid: 'other_admin', decisionReason: '確認済み' }),
    false
  );
});

test('approved and self-recorded corrections auto-reflect in work status and monthly timesheet', () => {
  const corrections = [
    {
      id: 'c_in',
      workspaceId: 'w1',
      userUid: 'assie_uid',
      userName: 'あっしぃ ,',
      targetDate: '2026-12-23',
      proposedPunchType: 'clock_in' as const,
      proposedTime: '2026-12-23T10:00:00',
      reason: '押し忘れ',
      status: 'approved' as const,
      decidedByUid: 'assie_uid',
      decisionReason: '[管理者本人記録・第三者承認なし] 確認済み',
      decidedAt: '2026-12-23T13:00:00Z',
    },
    {
      id: 'c_out',
      workspaceId: 'w1',
      userUid: 'assie_uid',
      userName: 'あっしぃ ,',
      targetDate: '2026-12-23',
      proposedPunchType: 'clock_out' as const,
      proposedTime: '2026-12-23T22:00:00',
      reason: '押し忘れ',
      status: 'approved' as const,
      decidedByUid: 'assie_uid',
      decisionReason: '[管理者本人記録・第三者承認なし] 確認済み',
      decidedAt: '2026-12-23T13:01:00Z',
    },
    {
      id: 'c_pending',
      workspaceId: 'w1',
      userUid: 'assie_uid',
      userName: 'あっしぃ ,',
      targetDate: '2026-12-24',
      proposedPunchType: 'clock_in' as const,
      proposedTime: '2026-12-24T09:00:00',
      reason: '承認待ちのため未反映',
      status: 'pending' as const,
    },
  ];

  // Existing stale clock_in for 2026-12-23 should be cleanly overridden by the approved correction
  const raw = [
    {
      id: 'raw_in',
      workspaceId: 'w1',
      userUid: 'assie_uid',
      userName: 'あっしぃ ,',
      punchType: 'clock_in' as const,
      punchTime: '2026-12-23T02:00:00.000Z', // 11:00 JST (stale)
      punchDate: '2026-12-23',
      authMethod: 'login' as const,
      locationConsent: false,
    },
  ];

  const effective = applyApprovedCorrectionsToAttendance(raw, corrections);
  assert.equal(effective.length, 2); // stale raw_in overridden, c_pending excluded

  const status = determineCurrentWorkStatus(effective.filter((r) => r.punchDate === '2026-12-23'));
  assert.equal(status.status, 'clocked_out');

  const summary = aggregateMonthlyAttendance('assie_uid', 'あっしぃ ,', '2026-12', effective);
  assert.equal(summary.workDaysCount, 1);
  assert.equal(summary.totalWorkMinutes, 720); // 10:00 -> 22:00 = 12h
  assert.equal(summary.totalOvertimeMinutes, 240); // 12h - 8h = 4h
  assert.equal(summary.days[0].status, 'complete');
  assert.equal(formatPunchTimeJst(summary.days[0].clockInTime), '10:00');
  assert.equal(formatPunchTimeJst(summary.days[0].clockOutTime), '22:00');
  assert.equal(normalizeProposedPunchTimeIso('2026-12-23', '2026-12-23T10:00:00'), '2026-12-23T10:00:00+09:00');
});
