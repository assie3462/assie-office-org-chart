import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAuditLogsCsv, buildWorkspaceBackupJson } from './backup.ts';

test('audit csv escapes quotes and excludes email', () => {
  const csv = buildAuditLogsCsv([
    { id: '1', action: '保存', targetName: 'a"b', details: 'x', actorUid: 'u1', actorName: '社長', createdAt: '2026-12-20T00:00:00.000Z' } as never,
  ]);
  assert.match(csv, /"a""b"/);
  assert.doesNotMatch(csv, /@/);
});

test('backup json has no invite codes or tokens', () => {
  const json = buildWorkspaceBackupJson({
    workspace: { id: 'ws1', name: 'WS', ownerId: 'u1' } as never,
    members: [],
    accessList: [{ uid: 'u1', displayName: '社長', email: 'a@example.jp', role: 'admin', inviteCode: 'secret-code' } as never],
    auditLogs: [],
    exportedAt: '2026-12-20T00:00:00.000Z',
    exportedByRole: 'admin',
  });
  assert.doesNotMatch(json, /secret-code/);
  assert.match(json, /assie-office-org-chart-backup/);
});
