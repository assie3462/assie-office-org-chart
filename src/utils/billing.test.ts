import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAddOrgNode,
  canRolePerform,
  formatAccountRoleSummary,
  getPlanLabel,
  getRoleLabel,
  getSeatLimitForInternal,
  INTERNAL_MODE_LABEL,
  INTERNAL_SEAT_LIMIT,
  normalizeToInternalMode,
  resolveEffectivePlanTier,
  resolveEffectiveRole,
  sanitizeOrgMemberForFirestore,
} from './billing';
import { ORG_MEMBERS } from '../data/orgChartData';

test('internal-only mode removes paid/free caps and uses single internal seat limit', () => {
  assert.equal(INTERNAL_SEAT_LIMIT, 500);
  assert.equal(getSeatLimitForInternal(), 500);
  assert.equal(normalizeToInternalMode('paid'), 'internal');
  assert.equal(normalizeToInternalMode('free'), 'internal');
  assert.equal(normalizeToInternalMode(undefined), 'internal');
  assert.equal(resolveEffectivePlanTier('paid', 'free'), 'internal');
  assert.equal(resolveEffectivePlanTier('free', 'free'), 'internal');

  const underLimit = canAddOrgNode(15);
  assert.equal(underLimit.allowed, true);
  assert.equal(underLimit.limit, 500);
  assert.equal(underLimit.remaining, 485);

  const atLimit = canAddOrgNode(500);
  assert.equal(atLimit.allowed, false);
  assert.equal(atLimit.remaining, 0);
});

test('all new users default strictly to viewer until promoted in Firestore', () => {
  assert.equal(resolveEffectiveRole(undefined, undefined), 'viewer');
  assert.equal(resolveEffectiveRole('viewer', 'viewer'), 'viewer');
  assert.equal(resolveEffectiveRole('editor', 'viewer'), 'editor');
  assert.equal(resolveEffectiveRole('admin', 'viewer'), 'admin');
  assert.equal(resolveEffectiveRole('viewer', 'admin'), 'admin');
});

test('RBAC role permissions distinguish admin, editor, and viewer without billing action', () => {
  assert.equal(canRolePerform('admin', 'view'), true);
  assert.equal(canRolePerform('admin', 'edit_org'), true);
  assert.equal(canRolePerform('admin', 'manage_roles'), true);

  assert.equal(canRolePerform('editor', 'view'), true);
  assert.equal(canRolePerform('editor', 'edit_org'), true);
  assert.equal(canRolePerform('editor', 'manage_roles'), false);

  assert.equal(canRolePerform('viewer', 'view'), true);
  assert.equal(canRolePerform('viewer', 'edit_org'), false);
  assert.equal(canRolePerform('viewer', 'manage_roles'), false);
});

test('sanitizeOrgMemberForFirestore enforces blueprint bounds on all 11 existing members', () => {
  assert.equal(ORG_MEMBERS.length, 11);
  ORG_MEMBERS.forEach((member, idx) => {
    const clean = sanitizeOrgMemberForFirestore(member, idx, 'uid_test_123');
    assert.equal(clean.id, member.id);
    assert.ok(clean.name.length >= 1 && clean.name.length <= 100);
    assert.ok(clean.summary.length >= 1 && clean.summary.length <= 500);
    assert.equal(clean.sortOrder, idx);
    assert.equal(clean.updatedBy, 'uid_test_123');
  });
});

test('Japanese labels map cleanly to internal-only wording', () => {
  assert.equal(getRoleLabel('admin'), '管理者');
  assert.equal(getRoleLabel('editor'), '編集者');
  assert.equal(getRoleLabel('viewer'), '閲覧者');
  assert.equal(getPlanLabel('free'), INTERNAL_MODE_LABEL);
  assert.equal(getPlanLabel('paid'), INTERNAL_MODE_LABEL);
  assert.equal(getPlanLabel('internal'), INTERNAL_MODE_LABEL);
});

test('formatAccountRoleSummary clearly separates global admin from workspace-only admin', () => {
  assert.equal(formatAccountRoleSummary('admin', 'viewer'), 'システム管理者');
  assert.equal(formatAccountRoleSummary('admin', 'admin'), 'システム管理者');
  assert.equal(formatAccountRoleSummary('viewer', 'admin'), 'WS管理者（一般メンバー）');
  assert.equal(formatAccountRoleSummary('editor', 'admin'), 'WS管理者（一般メンバー）');
  assert.equal(formatAccountRoleSummary('viewer', 'editor'), '編集者');
  assert.equal(formatAccountRoleSummary('viewer', 'viewer'), '閲覧者');
  assert.equal(formatAccountRoleSummary(undefined, undefined), '閲覧者');
});
