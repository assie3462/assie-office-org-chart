import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPunchGuard, roundCoordinate, todayIsoJst } from './attendance.ts';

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
