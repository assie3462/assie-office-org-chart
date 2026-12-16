import type { SupportCategory, SupportTicketStatus, UpgradeRequestStatus } from '../types/cloud';

export const LEGAL_DOCUMENT_VERSION = 'v2026.12.16-p0';
export const LEGAL_REVISION_DATE = '2026-12-16';
export const SUPPORT_CONTACT_EMAIL = 'asi.tomoa@gmail.com';
export const SUPPORT_CONTACT_WEBSITE = 'https://www.fukuoka.website/';

export const CANONICAL_PRICING = {
  saasFreeMonthlyJpy: 0,
  saasPaidMonthlyJpy: 4800,
  webLightPackJpy: 180000,
  webStandardPackJpy: 350000,
  webMaintenanceMonthlyMinJpy: 9800,
} as const;

export const UNCONFIRMED_LEGAL_DISCLOSURES = [
  '特定商取引法表記上の事業者の正式所在地（請求時遅滞なく開示する旨を表記中）',
  '特定商取引法表記上の公開電話番号（請求時遅滞なく開示する旨を表記中）',
  '運営責任者の法定氏名（個人事業主本名または法人登記名）',
  '利用規約の専属的合意管轄裁判所（事業者所在地確定後に指定）',
] as const;

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, string> = {
  inquiry: '導入・機能に関するお問い合わせ',
  paid_consultation: '有料プラン・Web制作のお申し込み相談',
  cancellation: '解約・利用停止申請',
  privacy_request: '個人情報の開示・訂正・削除請求',
  bug_other: '不具合報告・その他',
};

export const SUPPORT_SUBJECT_TEMPLATES: Record<SupportCategory, string> = {
  inquiry: '【Office Org Chart｜導入・機能お問い合わせ】',
  paid_consultation: '【Office Org Chart｜有料プラン・Web制作ご相談】',
  cancellation: '【Office Org Chart｜解約・利用停止申請】',
  privacy_request: '【Office Org Chart｜個人情報 開示・訂正・削除請求】',
  bug_other: '【Office Org Chart｜不具合報告・その他】',
};

export const SUPPORT_BODY_TEMPLATES: Record<SupportCategory, string> = {
  inquiry: '会社名・団体名：\nご希望の確認事項：\nご返信先メールアドレス：',
  paid_consultation: '会社名・団体名：\nご検討プラン（SaaS有料 ¥4,800想定 / Web制作 ¥180,000 / ¥350,000）：\n希望開始時期・ご相談内容：',
  cancellation: '解約対象アカウント（メール）：\n対象組織・ワークスペース名：\n解約希望理由（任意）：\n確認事項：受理確認後に効力発生日を通知いたします。',
  privacy_request: 'ご請求種別（開示 / 訂正 / 利用停止 / 削除）：\n対象アカウント（メール）：\n対象データの詳細：',
  bug_other: '発生画面・タブ名：\n発生日時・操作内容：\n表示されたメッセージ：',
};

export const SUPPORT_TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  received: '受付済（確認待ち）',
  in_review: '対応中',
  resolved: '対応完了・通知済',
};

export const UPGRADE_STATUS_LABELS: Record<UpgradeRequestStatus, string> = {
  pending: '管理者承認待ち',
  approved: '承認済（有料フラグON）',
  rejected: '見送り',
};

export function buildSupportTicketNumber(date: Date = new Date(), suffix?: string): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const rand = (suffix || Math.random().toString(36).slice(2, 6)).toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 6);
  return `SUP-${yyyy}${mm}${dd}-${rand || '0001'}`;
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
  if (!ms) return '記録中...';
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
