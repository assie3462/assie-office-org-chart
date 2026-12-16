import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAddOrgNode,
  canRolePerform,
  canUsePaidFeature,
  formatAccountRoleSummary,
  getPlanLabel,
  getRoleLabel,
  getSeatLimitForPlan,
  resolveEffectivePlanTier,
  resolveEffectiveRole,
  sanitizeOrgMemberForFirestore,
} from './billing';
import { ORG_MEMBERS } from '../data/orgChartData';

test('free and paid plan limits enforce seat caps properly', () => {
  assert.equal(getSeatLimitForPlan('free'), 15);
  assert.equal(getSeatLimitForPlan('paid'), 500);

  const underFree = canAddOrgNode('free', 14);
  assert.equal(underFree.allowed, true);
  assert.equal(underFree.remaining, 1);

  const atFree = canAddOrgNode('free', 15);
  assert.equal(atFree.allowed, false);
  assert.equal(atFree.remaining, 0);

  const underPaid = canAddOrgNode('paid', 15);
  assert.equal(underPaid.allowed, true);
  assert.equal(underPaid.remaining, 485);
});

test('paid features are strictly restricted on free tier and unlocked on paid tier', () => {
  assert.equal(canUsePaidFeature('free', 'csv_export'), false);
  assert.equal(canUsePaidFeature('free', 'multi_workspace'), false);
  assert.equal(canUsePaidFeature('free', 'full_audit_log'), false);
  assert.equal(canUsePaidFeature('free', 'agent_delegation'), false);
  assert.equal(canUsePaidFeature('free', 'unlimited_seats'), false);

  assert.equal(canUsePaidFeature('paid', 'csv_export'), true);
  assert.equal(canUsePaidFeature('paid', 'multi_workspace'), true);
  assert.equal(canUsePaidFeature('paid', 'full_audit_log'), true);
  assert.equal(canUsePaidFeature('paid', 'agent_delegation'), true);
  assert.equal(canUsePaidFeature('paid', 'unlimited_seats'), true);
});

test('all new users default strictly to viewer/free until promoted in Firestore', () => {
  assert.equal(resolveEffectiveRole(undefined, undefined), 'viewer');
  assert.equal(resolveEffectiveRole('viewer', 'viewer'), 'viewer');
  assert.equal(resolveEffectiveRole('editor', 'viewer'), 'editor');
  assert.equal(resolveEffectiveRole('admin', 'viewer'), 'admin');
  assert.equal(resolveEffectiveRole('viewer', 'admin'), 'admin');

  assert.equal(resolveEffectivePlanTier('free', 'free'), 'free');
  assert.equal(resolveEffectivePlanTier('paid', 'free'), 'paid');
  assert.equal(resolveEffectivePlanTier('free', 'paid'), 'paid');
});

test('RBAC role permissions distinguish admin, editor, and viewer', () => {
  assert.equal(canRolePerform('admin', 'view'), true);
  assert.equal(canRolePerform('admin', 'edit_org'), true);
  assert.equal(canRolePerform('admin', 'manage_roles'), true);
  assert.equal(canRolePerform('admin', 'manage_billing'), true);

  assert.equal(canRolePerform('editor', 'view'), true);
  assert.equal(canRolePerform('editor', 'edit_org'), true);
  assert.equal(canRolePerform('editor', 'manage_roles'), false);
  assert.equal(canRolePerform('editor', 'manage_billing'), false);

  assert.equal(canRolePerform('viewer', 'view'), true);
  assert.equal(canRolePerform('viewer', 'edit_org'), false);
  assert.equal(canRolePerform('viewer', 'manage_roles'), false);
  assert.equal(canRolePerform('viewer', 'manage_billing'), false);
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

test('Japanese labels map cleanly', () => {
  assert.equal(getRoleLabel('admin'), '管理者');
  assert.equal(getRoleLabel('editor'), '編集者');
  assert.equal(getRoleLabel('viewer'), '閲覧者');
  assert.equal(getPlanLabel('free'), '無料プラン');
  assert.equal(getPlanLabel('paid'), '有料プラン');
});

test('formatAccountRoleSummary clearly separates global admin from workspace-only admin', () => {
  assert.equal(formatAccountRoleSummary('admin', 'viewer'), 'システム管理者');
  assert.equal(formatAccountRoleSummary('admin', 'admin'), 'システム管理者');
  assert.equal(formatAccountRoleSummary('viewer', 'admin'), 'WS管理者（一般ユーザー）');
  assert.equal(formatAccountRoleSummary('editor', 'admin'), 'WS管理者（一般ユーザー）');
  assert.equal(formatAccountRoleSummary('viewer', 'editor'), '編集者');
  assert.equal(formatAccountRoleSummary('viewer', 'viewer'), '閲覧者');
  assert.equal(formatAccountRoleSummary(undefined, undefined), '閲覧者');
});
