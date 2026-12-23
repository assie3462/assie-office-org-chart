import { normalizeDisplayText } from './brand';

export type EventLogTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface EventLogRelatedId {
  label: string;
  value: string;
}

export interface EventLogImageItem {
  id: string;
  url: string;
  title?: string;
  caption?: string;
}

export interface EventLogDocumentSection {
  heading: string;
  body: string;
}

export interface EventLogGeneratedDocument {
  title: string;
  docType?: string;
  createdBy?: string;
  createdAt?: string;
  statusLabel?: string;
  sections: EventLogDocumentSection[];
  note?: string;
}

export interface EventLogDetail {
  id: string;
  sourceLabel: string;
  occurredAt: string;
  eventType: string;
  status?: string;
  statusTone?: EventLogTone;
  actor: string;
  actorId?: string;
  workspace?: string;
  targetLabel?: string;
  targetId?: string;
  summary: string;
  beforeValue?: unknown;
  afterValue?: unknown;
  relatedIds?: EventLogRelatedId[];
  metadata?: Record<string, unknown>;
  images?: EventLogImageItem[];
  document?: EventLogGeneratedDocument;
}

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|api[-_]?key|authorization|cookie|credential|private[-_]?key|session|idToken/i;

const EMAIL_PATTERN = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;

export function maskEmailsInText(text: string): string {
  return text.replace(EMAIL_PATTERN, '$1***@$2');
}

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) ||
    /^https:\/\//i.test(trimmed) ||
    /^blob:/i.test(trimmed)
  );
}

export function sanitizeEventLogValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[省略]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return normalizeDisplayText(maskEmailsInText(value));
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeEventLogValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        sanitized[k] = '[非表示]';
      } else {
        sanitized[k] = sanitizeEventLogValue(v, depth + 1);
      }
    }
    return sanitized;
  }
  return String(value);
}

export function sanitizeEventLogDocument(
  doc: EventLogGeneratedDocument | undefined
): EventLogGeneratedDocument | undefined {
  if (!doc || !doc.title) return undefined;
  const sections = Array.isArray(doc.sections)
    ? doc.sections
        .filter((s) => s && (s.heading?.trim() || s.body?.trim()))
        .slice(0, 20)
        .map((s) => ({
          heading: normalizeDisplayText(maskEmailsInText((s.heading || '').trim())),
          body: normalizeDisplayText(maskEmailsInText((s.body || '').trim())),
        }))
    : [];
  if (sections.length === 0 && !doc.note?.trim()) return undefined;
  return {
    title: normalizeDisplayText(maskEmailsInText(doc.title.trim())),
    docType: doc.docType ? normalizeDisplayText(maskEmailsInText(doc.docType.trim())) : undefined,
    createdBy: doc.createdBy ? normalizeDisplayText(maskEmailsInText(doc.createdBy.trim())) : undefined,
    createdAt: doc.createdAt ? doc.createdAt.trim() : undefined,
    statusLabel: doc.statusLabel ? normalizeDisplayText(maskEmailsInText(doc.statusLabel.trim())) : undefined,
    sections,
    note: doc.note ? normalizeDisplayText(maskEmailsInText(doc.note.trim())) : undefined,
  };
}

export function sanitizeEventLogDetail(detail: EventLogDetail): EventLogDetail {
  const safeImages = Array.isArray(detail.images)
    ? detail.images
        .filter((img) => img && isSafeImageUrl(img.url))
        .slice(0, 12)
        .map((img, idx) => ({
          id: img.id || `img_${idx}`,
          url: img.url.trim(),
          title: img.title ? normalizeDisplayText(maskEmailsInText(img.title)) : undefined,
          caption: img.caption ? normalizeDisplayText(maskEmailsInText(img.caption)) : undefined,
        }))
    : undefined;

  return {
    ...detail,
    sourceLabel: normalizeDisplayText(detail.sourceLabel),
    eventType: normalizeDisplayText(detail.eventType),
    status: detail.status ? normalizeDisplayText(detail.status) : undefined,
    actor: normalizeDisplayText(maskEmailsInText(detail.actor || '—')),
    workspace: detail.workspace ? normalizeDisplayText(detail.workspace) : undefined,
    targetLabel: detail.targetLabel ? normalizeDisplayText(detail.targetLabel) : undefined,
    summary: normalizeDisplayText(maskEmailsInText(detail.summary || '—')),
    beforeValue:
      detail.beforeValue !== undefined ? sanitizeEventLogValue(detail.beforeValue) : undefined,
    afterValue:
      detail.afterValue !== undefined ? sanitizeEventLogValue(detail.afterValue) : undefined,
    metadata: detail.metadata
      ? (sanitizeEventLogValue(detail.metadata) as Record<string, unknown>)
      : undefined,
    images: safeImages && safeImages.length > 0 ? safeImages : undefined,
    document: sanitizeEventLogDocument(detail.document),
  };
}

export function buildGeneratedDocumentText(doc: EventLogGeneratedDocument): string {
  const safe = sanitizeEventLogDocument(doc);
  if (!safe) return '';
  const lines: string[] = [`■ ${safe.title}`];
  const meta: string[] = [];
  if (safe.docType) meta.push(`種別: ${safe.docType}`);
  if (safe.createdBy) meta.push(`作成: ${safe.createdBy}`);
  if (safe.createdAt) meta.push(`作成日時: ${safe.createdAt}`);
  if (safe.statusLabel) meta.push(`状態: ${safe.statusLabel}`);
  if (meta.length > 0) lines.push(meta.join(' / '));
  for (const s of safe.sections) {
    lines.push('');
    if (s.heading) lines.push(`【${s.heading}】`);
    if (s.body) lines.push(s.body);
  }
  if (safe.note) {
    lines.push('');
    lines.push(`※ ${safe.note}`);
  }
  return lines.join('\n');
}

export function formatValueForDisplay(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function formatMetadataRows(
  metadata?: Record<string, unknown>
): { key: string; value: string }[] {
  if (!metadata) return [];
  const safe = sanitizeEventLogValue(metadata) as Record<string, unknown>;
  return Object.entries(safe)
    .filter(([, v]) => v !== undefined)
    .map(([key, value]) => ({
      key,
      value: formatValueForDisplay(value),
    }));
}

export function buildEventLogCopyText(detail: EventLogDetail): string {
  const safe = sanitizeEventLogDetail(detail);
  const lines: string[] = [
    `【${safe.sourceLabel}】${safe.eventType}`,
    `ログID: ${safe.id}`,
    `発生日時: ${safe.occurredAt || '—'}`,
  ];
  if (safe.status) lines.push(`ステータス: ${safe.status}`);
  lines.push(`実行者: ${safe.actor}${safe.actorId ? ` (${safe.actorId})` : ''}`);
  if (safe.workspace) lines.push(`ワークスペース: ${safe.workspace}`);
  if (safe.targetLabel || safe.targetId) {
    lines.push(
      `対象: ${safe.targetLabel || '—'}${safe.targetId ? ` [${safe.targetId}]` : ''}`
    );
  }
  lines.push(`内容: ${safe.summary}`);
  if (safe.document) {
    lines.push('');
    lines.push('--- 生成された書類 ---');
    lines.push(buildGeneratedDocumentText(safe.document));
  }
  if (safe.beforeValue !== undefined) {
    lines.push(`変更前: ${formatValueForDisplay(safe.beforeValue)}`);
  }
  if (safe.afterValue !== undefined) {
    lines.push(`変更後: ${formatValueForDisplay(safe.afterValue)}`);
  }
  if (safe.relatedIds && safe.relatedIds.length > 0) {
    lines.push(
      '関連ID: ' + safe.relatedIds.map((r) => `${r.label}=${r.value}`).join(' / ')
    );
  }
  const rows = formatMetadataRows(safe.metadata);
  if (rows.length > 0) {
    lines.push('メタデータ:');
    for (const row of rows) {
      lines.push(`  - ${row.key}: ${row.value}`);
    }
  }
  return lines.join('\n');
}
