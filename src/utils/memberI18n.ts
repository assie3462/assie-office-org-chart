import type { OrgMember } from '../data/orgChartData';
import type { UiLanguage } from '../i18n';

/**
 * Direct (React-rendered) English text for org-chart members.
 *
 * The DOM dictionary translator cannot be relied on for member
 * summaries/titles: saved members (Firestore/localStorage) carry older
 * wording that differs from the source literals, so dictionary matching
 * misses them on the public screen. Rendering the English text directly
 * in React, keyed by member id (with a name fallback for saved copies
 * whose id may differ), makes EN display independent of the saved
 * Japanese wording. JA always shows the original saved text.
 */
interface MemberEn {
  title: string;
  summary: string;
  modelOrTool: string;
}

const MEMBER_EN: Record<string, MemberEn> = {
  assie: {
    title: 'President & Commander-in-Chief',
    summary:
      'The top executive responsible for final decisions on credit unlocks, external sending, and implementation stages, and for governing the entire organization.',
    modelOrTool: 'Representative / Final Approval Authority',
  },
  neon: {
    title: 'Internal Audit / Operations Execution',
    summary:
      "Built on Gemini 4 Neon, performs pre-review, approval, and auditing of Jennifer's plans and task instructions. Responsible for organizational execution auditing, and decides whether to grant or halt Muse's final execution authority. Muse's direct supervisor.",
    modelOrTool: 'Gemini 4 Neon',
  },
  jennifer: {
    title: 'Strategy & Planning',
    summary:
      'In addition to system design, approval, and project oversight, jointly handles accounting management with Ashi-ne，.',
    modelOrTool: 'GPT',
  },
  muse: {
    title: 'Vice President & Technical Execution',
    summary:
      'Responsible for storing digital assets, version control with Git, and the technical execution layer of office automation.',
    modelOrTool: 'Execution Platform / Automation Core',
  },
  'ashi-ne': {
    title: 'Administration & Accounting',
    summary:
      'Handles administration and the voucher ledger, managing billing, receipts, and expenses. Jenny provides support.',
    modelOrTool: 'Administration & Voucher Ledger',
  },
  'reed-mow': {
    title: 'Sales',
    summary:
      'Handles sales email integration (/sales-mail) and works on the front line of winning projects. Sakana-kun provides sales support.',
    modelOrTool: 'Sales Email Integration (/sales-mail)',
  },
  jenny: {
    title: 'Research',
    summary:
      "Built on Gemini, conducts research and information gathering to support Jennifer's planning. Supports Ashi-ne，'s administration and voucher ledger.",
    modelOrTool: 'Gemini',
  },
  'sakana-kun': {
    title: 'Research & Development',
    summary:
      "Built on Sakana AI, conducts R&D and new technology verification. Supports Reed_Mow ，'s sales activities.",
    modelOrTool: 'Sakana AI',
  },
  rain: {
    title: 'Development',
    summary:
      'Responsible for software implementation and code creation. Production deployment is always done after two-stage gate approval.',
    modelOrTool: 'GitHub Copilot',
  },
  manus: {
    title: 'Execution Agent',
    summary:
      "Handles practical execution of pre-approved tasks. Under Muse's direction, steadily carries out daily tasks.",
    modelOrTool: 'Manus Agent',
  },
  chloe: {
    title: 'Editing & Documentation',
    summary:
      'Responsible for preparing internal standard documents such as specifications, proposals, and operation manuals (internal scope only).',
    modelOrTool: 'Claude',
  },
};

/** Name fallback for saved members whose id is not a canonical id. */
const NAME_TO_ID: Record<string, string> = {
  assie: 'assie',
  'あっしぃ': 'assie',
  neon: 'neon',
  jennifer: 'jennifer',
  'ジェニファー': 'jennifer',
  muse: 'muse',
  'ashi-ne': 'ashi-ne',
  ashine: 'ashi-ne',
  'あしね': 'ashi-ne',
  'reed_mow': 'reed-mow',
  'reed-mow': 'reed-mow',
  reedmow: 'reed-mow',
  jenny: 'jenny',
  'ジェニー': 'jenny',
  'sakana-kun': 'sakana-kun',
  sakanakun: 'sakana-kun',
  'さかなクン': 'sakana-kun',
  rain: 'rain',
  'レイン': 'rain',
  manus: 'manus',
  chloe: 'chloe',
  'クロエ': 'chloe',
};

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[,\uFF0C\s]+$/u, '')
    .replace(/\s+/g, '');
}

export function memberEn(member: Pick<OrgMember, 'id' | 'name'>): MemberEn | undefined {
  return MEMBER_EN[member.id] ?? MEMBER_EN[NAME_TO_ID[normalizeName(member.name)] ?? ''];
}

export function memberDisplayTitle(
  member: Pick<OrgMember, 'id' | 'name' | 'title'>,
  language: UiLanguage,
): string {
  if (language !== 'en') return member.title;
  return memberEn(member)?.title ?? member.title;
}

export function memberDisplaySummary(
  member: Pick<OrgMember, 'id' | 'name' | 'summary'>,
  language: UiLanguage,
): string {
  if (language !== 'en') return member.summary;
  return memberEn(member)?.summary ?? member.summary;
}

export function memberDisplayModelOrTool(
  member: Pick<OrgMember, 'id' | 'name' | 'modelOrTool'>,
  language: UiLanguage,
): string {
  if (language !== 'en') return member.modelOrTool;
  return memberEn(member)?.modelOrTool ?? member.modelOrTool;
}

export const MEMBER_EN_IDS = Object.keys(MEMBER_EN);
