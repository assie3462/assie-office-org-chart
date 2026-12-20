import type { AuditLog, Workspace, WorkspaceAccess } from '../types/cloud';
import type { OrgMember } from '../data/orgChartData';

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function isoOf(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  const maybe = value as { toDate?: () => Date; seconds?: number };
  if (typeof maybe.toDate === 'function') return maybe.toDate().toISOString();
  if (typeof maybe.seconds === 'number') return new Date(maybe.seconds * 1000).toISOString();
  return String(value);
}

/** 監査ログCSV（操作履歴の保管用）。個人情報は氏名・UIDのみで、メールは含めない。 */
export function buildAuditLogsCsv(logs: AuditLog[]): string {
  const rows = [
    ['日時', '操作', '対象', '詳細', '実行者', '実行者UID'],
    ...logs.map((l) => [isoOf(l.createdAt), l.action, l.targetName, l.details, l.actorName, l.actorUid]),
  ];
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export interface WorkspaceBackupInput {
  workspace: Workspace | null;
  members: OrgMember[];
  accessList: WorkspaceAccess[];
  auditLogs: AuditLog[];
  exportedAt: string;
  exportedByRole: string;
}

/**
 * ワークスペース保管用JSONバックアップ。
 * 復旧は自動上書きせず、管理者が内容確認のうえ再登録する運用（security_spec.md参照）。
 * 招待コード・トークン類は含めない。
 */
export function buildWorkspaceBackupJson(input: WorkspaceBackupInput): string {
  const payload = {
    kind: 'assie-office-org-chart-backup',
    version: 1,
    exportedAt: input.exportedAt,
    exportedByRole: input.exportedByRole,
    workspace: input.workspace
      ? { id: input.workspace.id, name: input.workspace.name, ownerId: input.workspace.ownerId }
      : null,
    members: input.members,
    access: input.accessList.map((a) => ({
      uid: a.uid,
      displayName: a.displayName,
      email: a.email,
      role: a.role,
    })),
    auditLogs: input.auditLogs.map((l) => ({
      id: l.id,
      action: l.action,
      targetName: l.targetName,
      details: l.details,
      actorUid: l.actorUid,
      actorName: l.actorName,
      createdAt: isoOf(l.createdAt),
    })),
    restoreNote:
      '復旧手順: 管理者がこのJSONと各CSV（経費・勤務表・仕訳）を確認し、組織図は再登録、経費・勤怠はCSV保管分から手入力/修正申請で戻す。自動上書きはしない。',
  };
  return JSON.stringify(payload, null, 2);
}
