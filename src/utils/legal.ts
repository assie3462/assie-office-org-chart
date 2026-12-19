import { normalizeDisplayText } from './brand';
import type {
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
} from '../types/cloud';

export const LEGAL_DOCUMENT_VERSION = 'v2026.12.19-internal';
export const LEGAL_REVISION_DATE = '2026-12-19';
export const SUPPORT_CONTACT_EMAIL = 'asi.tomoa@gmail.com';
export const SUPPORT_CONTACT_WEBSITE = 'https://www.fukuoka.website/';

/** Active inquiry categories available for internal members. */
export const INTERNAL_SUPPORT_CATEGORIES: Array<Exclude<SupportCategory, 'paid_consultation' | 'tokusho_disclosure'>> = [
  'inquiry',
  'privacy_request',
  'cancellation',
  'bug_other',
];

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, string> = {
  inquiry: '利用・権限・運用に関する社内相談',
  cancellation: 'アカウント利用停止・退会申請',
  privacy_request: '個人情報の開示・訂正・削除請求',
  bug_other: '不具合報告・その他',
  // Legacy labels retained strictly for viewing archived records if present
  paid_consultation: '（旧記録）導入・制作相談',
  tokusho_disclosure: '（旧記録）事業者情報開示請求',
};

export const SUPPORT_SUBJECT_TEMPLATES: Record<SupportCategory, string> = {
  inquiry: '【社内問い合わせ｜Office Org Chart 利用・権限】',
  cancellation: '【社内申請｜アカウント利用停止・退会】',
  privacy_request: '【社内申請｜個人情報 開示・訂正・削除請求】',
  bug_other: '【社内報告｜不具合・その他】',
  paid_consultation: '【社内問い合わせ｜案件相談】',
  tokusho_disclosure: '【社内問い合わせ｜情報開示】',
};

export const SUPPORT_BODY_TEMPLATES: Record<SupportCategory, string> = {
  inquiry: '所属・ワークスペース名：\nご希望の確認事項・権限変更依頼：\n連絡先メール：',
  cancellation:
    '対象アカウント（メール）：\n対象ワークスペース名：\n停止希望理由（任意）：\n確認事項：管理者確認後に停止処理と履歴記録を行います。',
  privacy_request:
    'ご請求種別（開示 / 訂正 / 利用停止 / 削除）：\n対象アカウント（メール）：\n対象データの詳細：',
  bug_other: '発生画面・タブ名：\n発生日時・操作内容：\n表示されたメッセージ：',
  paid_consultation: '所属・案件名：\nご相談内容：',
  tokusho_disclosure: 'お名前：\n確認事項：',
};

export const SUPPORT_TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  received: '受付済（確認待ち）',
  in_review: '対応中',
  resolved: '対応完了・通知済',
};

export function buildSupportTicketNumber(date: Date = new Date(), suffix?: string): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const rand = (suffix || Math.random().toString(36).slice(2, 6))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, 'X')
    .slice(0, 6);
  return `INQ-${yyyy}${mm}${dd}-${rand || '0001'}`;
}

export function buildSupportMailtoHref(
  category: SupportCategory,
  subject: string,
  body: string
): string {
  const finalSubject = (subject || SUPPORT_SUBJECT_TEMPLATES[category]).trim();
  const finalBody = (body || SUPPORT_BODY_TEMPLATES[category]).trim();
  return `mailto:${SUPPORT_CONTACT_EMAIL}?subject=${encodeURIComponent(finalSubject)}&body=${encodeURIComponent(finalBody)}`;
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object') {
    const rec = ts as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof rec.toMillis === 'function') {
      try {
        return rec.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof rec.seconds === 'number') {
      return rec.seconds * 1000 + Math.floor((rec.nanoseconds || 0) / 1_000_000);
    }
  }
  return 0;
}

export function formatFirestoreDateTime(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '記録済';
  }
}

export function filterSupportTickets(
  tickets: SupportTicket[],
  searchQuery: string,
  categoryFilter: 'all' | SupportCategory,
  statusFilter: 'all' | SupportTicketStatus
): SupportTicket[] {
  const q = searchQuery.trim().toLowerCase();
  return tickets.filter((ticket) => {
    if (categoryFilter !== 'all' && ticket.category !== categoryFilter) {
      return false;
    }
    if (statusFilter !== 'all' && ticket.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      ticket.ticketNumber.toLowerCase().includes(q) ||
      ticket.displayName.toLowerCase().includes(q) ||
      ticket.email.toLowerCase().includes(q) ||
      ticket.subject.toLowerCase().includes(q) ||
      ticket.message.toLowerCase().includes(q) ||
      (ticket.replyMessage || '').toLowerCase().includes(q)
    );
  });
}

function escapeCsvCell(value: unknown): string {
  const raw = normalizeDisplayText(String(value ?? '').replace(/\r\n|\r|\n/g, ' '));
  const neutralized = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSupportTicketsCsv(tickets: SupportTicket[]): string {
  const header = [
    '受付番号',
    'ステータス',
    '区分',
    '件名',
    '申請者名',
    'メール',
    '内容',
    '受付日時',
    '対応メモ',
    '管理者回答',
    '回答日時',
  ];
  const rows = tickets.map((t) =>
    [
      t.ticketNumber,
      SUPPORT_TICKET_STATUS_LABELS[t.status],
      SUPPORT_CATEGORY_LABELS[t.category] || t.category,
      t.subject,
      t.displayName,
      t.email,
      t.message,
      formatFirestoreDateTime(t.createdAt),
      t.effectiveDateNote || '—',
      t.replyMessage || '—',
      t.repliedAt ? formatFirestoreDateTime(t.repliedAt) : '—',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}
