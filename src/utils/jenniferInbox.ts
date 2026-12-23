export type JenniferNoticeKind = 'commander_go' | 'president_go' | 'commander_review' | 'hold' | 'lead_go' | 'document_approved';

export interface JenniferNotice {
  id: string;
  kind: JenniferNoticeKind;
  source: string;
  title: string;
  detail?: string;
  actor?: string;
  createdAt: string;
  read: boolean;
}

export const JENNIFER_INBOX_STORAGE_KEY = 'assie-office-jennifer-inbox-v1';
export const JENNIFER_INBOX_EVENT = 'jennifer-inbox-updated';
const MAX_NOTICES = 100;

const KIND_LABELS: Record<JenniferNoticeKind, string> = {
  commander_go: '総司令GO（承認）',
  president_go: '社長GO（最終承認）',
  commander_review: '一次点検済（Jennifer）',
  hold: '停止・差戻し',
  lead_go: 'Web案件 社長GO・成約',
  document_approved: '書類承認（GO）',
};

const KIND_FOLLOWUP: Record<JenniferNoticeKind, string> = {
  commander_go: '実装・設定・公開範囲の確認を受け取りました。承認範囲のみ実行チーム（Muse，／Rain）と連携して進めます。',
  president_go: '対外連絡・金額・公開に関する社長GOを確認しました。承認範囲内で次の実務工程へ進めます。',
  commander_review: '一次点検の記録を共有しました。Neonの審査または社長の最終確認へつなげます。',
  hold: '停止・差戻しの指示を確認しました。実行は行わず、指摘事項の修正・再確認を優先します。',
  lead_go: '案件の社長GO／成約ステータスを確認しました。提出物・送付内容・次工程のチェックを進めます。',
  document_approved: '書類の承認完了を確認しました。関連する経理・証憑記録への反映を確認します。',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadJenniferInbox(): JenniferNotice[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(JENNIFER_INBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is JenniferNotice =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.kind === 'string')
    );
  } catch {
    return [];
  }
}

export function saveJenniferInbox(notices: JenniferNotice[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(JENNIFER_INBOX_STORAGE_KEY, JSON.stringify(notices.slice(0, MAX_NOTICES)));
  } catch {
    // Ignore storage quota errors
  }
}

function emitInboxUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(JENNIFER_INBOX_EVENT));
  }
}

export function pushJenniferNotice(input: {
  kind: JenniferNoticeKind;
  source: string;
  title: string;
  detail?: string;
  actor?: string;
}): JenniferNotice {
  const notice: JenniferNotice = {
    id: `jn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: input.kind,
    source: input.source,
    title: input.title.trim(),
    detail: input.detail?.trim() || undefined,
    actor: input.actor?.trim() || undefined,
    createdAt: new Date().toISOString(),
    read: false,
  };
  const current = loadJenniferInbox();
  saveJenniferInbox([notice, ...current]);
  emitInboxUpdated();
  return notice;
}

export function markAllJenniferNoticesRead(): JenniferNotice[] {
  const current = loadJenniferInbox();
  let changed = false;
  const updated = current.map((n) => {
    if (!n.read) {
      changed = true;
      return { ...n, read: true };
    }
    return n;
  });
  if (changed) {
    saveJenniferInbox(updated);
    emitInboxUpdated();
  }
  return updated;
}

export function clearJenniferInbox(): void {
  saveJenniferInbox([]);
  emitInboxUpdated();
}

export function getUnreadJenniferCount(): number {
  return loadJenniferInbox().filter((n) => !n.read).length;
}

export function formatJenniferNoticeMessage(notice: JenniferNotice): string {
  const label = KIND_LABELS[notice.kind] || notice.kind;
  const followup = KIND_FOLLOWUP[notice.kind] || '内容を確認し、次の工程を整理します。';
  const lines = [
    `【${label}】${notice.source}`,
    `対象：${notice.title}`,
  ];
  if (notice.actor) lines.push(`判断者：${notice.actor}`);
  if (notice.detail) lines.push(`内容・メモ：${notice.detail}`);
  lines.push('');
  lines.push(`Jenniferからの応答：${followup}`);
  return lines.join('\n');
}
