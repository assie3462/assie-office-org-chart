import type { OrgMember } from '../data/orgChartData';
import type { UiLanguage } from '../i18n';

/**
 * Direct (React-rendered) English text for org-chart members.
 *
 * The DOM dictionary translator cannot be relied on for member
 * summaries/titles: saved members (Firestore/localStorage) carry older
 * wording that differs from the source literals, so dictionary matching
 * misses them on the public screen (observed: Neon summary second half
 * and the whole Manus title/summary stayed Japanese, and other members
 * kept fullwidth punctuation such as 、 。 （） ，).
 *
 * Rendering the English text directly in React makes EN display
 * independent of the saved Japanese wording. Resolution is deliberately
 * tolerant so Neon/Manus always hit even when a saved copy has a
 * different id or name spelling:
 *   1. normalized id (case / underscores / extra segments),
 *   2. normalized name (NFKC, punctuation and parentheticals stripped,
 *      Japanese name variants included),
 *   3. distinctive content markers in title/summary/modelOrTool.
 * Unknown members fall back to generic English instead of leaking the
 * Japanese original into EN display. JA always shows the original text.
 *
 * All English strings here use halfwidth ASCII punctuation only
 * (no 、 。 （） ， ： ／ ・), enforced by memberI18n.test.ts.
 */
interface MemberEn {
  title: string;
  summary: string;
  modelOrTool: string;
  details: string[];
  permissions: string[];
}

const MEMBER_EN: Record<string, MemberEn> = {
  assie: {
    title: 'President and Commander-in-Chief',
    summary:
      'The top executive responsible for final decisions on credit unlocks, external sending, and implementation stages, and for governing the entire organization.',
    modelOrTool: 'Representative / Final Approval Authority',
    details: [
      'Final decision on credit unlocks',
      'Final decision on external sending (President Go)',
      'Decision on moving to the implementation stage (Commander Go)',
      'Governance of the whole organization and business policy decisions',
    ],
    permissions: [
      'Credit unlocks',
      'External sending (President Go)',
      'Implementation approval (Commander Go)',
      'Overall system oversight',
    ],
  },
  neon: {
    title: 'Internal Audit / Operations Execution',
    summary:
      "Built on GPT Plugin, performs pre-review, approval, and auditing of Jennifer's plans and task instructions. Responsible for organizational execution auditing, and decides whether to grant or halt Muse's final execution authority. Muse's direct supervisor. Also executes daily routine operations tasks within the pre-approved scope.",
    modelOrTool: 'GPT Plugin',
    details: [
      'Organizational execution auditing',
      "Judgment on Muse's final execution authority",
      'Final judgment on approval and halting',
      'Internal audit and business process verification',
      'Monitoring of compliance and operating rules',
      'Execution of routine operations tasks within the approved scope',
    ],
    permissions: [
      'Internal audit',
      'Compliance checks',
      'Independent inspection',
      'Operations task execution',
    ],
  },
  jennifer: {
    title: 'Strategy and Planning',
    summary:
      'In addition to system design, approval, and project oversight, jointly handles accounting management with Ashi-ne.',
    modelOrTool: 'GPT',
    details: [
      'Command work for design, approval, and oversight',
      'Joint accounting responsibility with Ashi-ne',
      'Direct coordination with the president and first-stage review',
      'Task allocation to development, research, and documentation',
    ],
    permissions: ['Planning and design', 'First-stage approval', 'Joint accounting management', 'Task oversight'],
  },
  muse: {
    title: 'Vice President and Technical Execution',
    summary:
      'Responsible for storing digital assets, version control with Git, and the technical execution layer of office automation.',
    modelOrTool: 'Execution Platform / Automation Core',
    details: [
      'Storage and management of data and deliverables',
      'Version control of source code and documents',
      'Operation of the office automation execution platform',
      'Progress oversight of the technical implementation team',
    ],
    permissions: ['Asset storage management', 'Version control', 'Automation execution'],
  },
  'ashi-ne': {
    title: 'Administration and Accounting',
    summary:
      'Handles administration and the voucher ledger, managing billing, receipts, and expenses. Jenny provides support.',
    modelOrTool: 'Administration and Voucher Ledger',
    details: [
      'Administrative processing',
      'Voucher ledger management',
      'Recording of billing, receipts, and expenses',
      'Internal administration and daily record management',
      'Organization of vouchers such as receipts and invoices',
      'Joint accounting responsibility with Jennifer',
      'Support: Jenny',
    ],
    permissions: ['Voucher organization', 'Accounting records', 'Administrative log management'],
  },
  'reed-mow': {
    title: 'Sales',
    summary:
      'Handles sales email integration (/sales-mail) and works on the front line of winning projects. Sakana-kun provides sales support.',
    modelOrTool: 'Sales Email Integration (/sales-mail)',
    details: [
      'Sales activities',
      'Winning projects',
      'Sales email integration',
      'Sales email sending support in coordination with the president',
      'Operation of the public sales page (/sales-mail)',
      'Strict observance of the President Go rule before sending',
      'Support: Sakana-kun',
    ],
    permissions: ['Sales copy creation', 'Sending management', 'Sales page operation'],
  },
  jenny: {
    title: 'Research',
    summary:
      "Built on Gemini, conducts research and information gathering to support Jennifer's planning. Supports the administration and voucher ledger work of Ashi-ne.",
    modelOrTool: 'Gemini',
    details: [
      'Research and information gathering',
      'Support for Ashi-ne',
      'Reporting to Jennifer',
      'Collection and structuring of research materials',
      'Fact checking and clear citation of reference sources',
    ],
    permissions: ['Data collection', 'Seven-item formatting', 'Research report creation'],
  },
  'sakana-kun': {
    title: 'Research and Development',
    summary:
      "Built on Sakana AI, conducts R&D and new technology verification. Supports the sales activities of Reed_Mow.",
    modelOrTool: 'Sakana AI',
    details: [
      'Research and development',
      'New technology verification',
      'Sales support for Reed_Mow',
      'Experiment design and comparative test construction',
      'Quantitative evaluation of models and business flows',
    ],
    permissions: ['Experiment design', 'R&D evaluation', 'Self-checking calculations'],
  },
  rain: {
    title: 'Development',
    summary:
      'Responsible for software implementation and code creation. Production deployment is always done after two-stage gate approval.',
    modelOrTool: 'GitHub Copilot',
    details: [
      'Application code implementation',
      'Production implementation only after two-stage gate approval',
      'Pull request creation and code quality maintenance',
      'Integration testing and defect fixes',
    ],
    permissions: ['Code generation', 'Pull request creation', 'Feature implementation'],
  },
  manus: {
    title: 'Execution Agent',
    summary:
      "Handles practical execution of pre-approved tasks. Under Muse's direction, steadily carries out daily tasks, including research support with public information and organizing comparison tables and draft materials, with no automatic external sending.",
    modelOrTool: 'Manus Agent',
    details: [
      'Practical execution',
      'Carrying out pre-approved tasks',
      'Progress reporting to Muse',
      'Research support and summary organization using public information',
      'Draft preparation of internal materials and comparison tables',
      'Safe operation strictly following the two-key rule (Commander Go / President Go)',
    ],
    permissions: ['Research support', 'Draft preparation', 'Task coordination'],
  },
  chloe: {
    title: 'Editing and Documentation',
    summary:
      'Responsible for preparing internal standard documents such as specifications, proposals, and operation manuals (internal scope only).',
    modelOrTool: 'Claude',
    details: [
      'Preparation of documents and specifications',
      'Systematization of the internal knowledge base (internal scope)',
      'Editing and structuring of proposal materials for medical and welfare clients',
      'Unification of wording and notation rules',
    ],
    permissions: ['Document creation', 'Internal editing', 'Specification review'],
  },
};

/** Name fallback for saved members whose id is not a canonical id. */
const NAME_TO_ID: Record<string, string> = {
  assie: 'assie',
  'あっしぃ': 'assie',
  neon: 'neon',
  'ネオン': 'neon',
  neonxfloot: 'neon',
  jennifer: 'jennifer',
  'ジェニファー': 'jennifer',
  muse: 'muse',
  'ミューズ': 'muse',
  'ashi-ne': 'ashi-ne',
  ashine: 'ashi-ne',
  'あしね': 'ashi-ne',
  'あしーね': 'ashi-ne',
  reed_mow: 'reed-mow',
  'reed-mow': 'reed-mow',
  reedmow: 'reed-mow',
  'リードモウ': 'reed-mow',
  jenny: 'jenny',
  'ジェニー': 'jenny',
  'sakana-kun': 'sakana-kun',
  sakanakun: 'sakana-kun',
  sakana: 'sakana-kun',
  'さかなクン': 'sakana-kun',
  'さかな': 'sakana-kun',
  rain: 'rain',
  'レイン': 'rain',
  manus: 'manus',
  'マヌス': 'manus',
  chloe: 'chloe',
  'クロエ': 'chloe',
};

const CANONICAL_IDS = Object.keys(MEMBER_EN);

/** NFKC + lowercase + strip spaces and punctuation (halfwidth and fullwidth). */
function normalizeKey(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[(（][^)）]*[)）]/g, '') // drop parenthetical suffixes
    .replace(/[\s,、。．.・:：/／\-_]+/g, '');
}

function idFromNormalized(normalized: string): string | undefined {
  if (!normalized) return undefined;
  const direct = NAME_TO_ID[normalized] ?? (MEMBER_EN[normalized] ? normalized : undefined);
  if (direct) return direct;
  // Saved ids such as "manus-agent", "member-manus" or "neon2" still hit.
  // Limited to neon/manus so unrelated names (e.g. "rainbow") cannot
  // false-match a canonical member.
  for (const id of ['neon', 'manus']) {
    const key = normalizeKey(id);
    if (normalized === key || normalized.startsWith(key) || normalized.endsWith(key)) {
      return id;
    }
  }
  return undefined;
}

type MemberLike = Partial<Pick<OrgMember, 'id' | 'name' | 'title' | 'summary' | 'modelOrTool'>>;

/**
 * Distinctive content markers, used only when id and name both miss.
 * This is what guarantees Neon/Manus hit even if a saved copy was
 * renamed (for example by brand normalization) in Firestore/localStorage.
 */
function idFromContent(member: MemberLike): string | undefined {
  const text = [member.title, member.summary, member.modelOrTool].filter(Boolean).join(' ');
  if (!text) return undefined;
  if (/manus|マヌス|実行エージェント|自律タスク|事前承認済みタスク|事前承認範囲内の定型タスク/i.test(text)) {
    return 'manus';
  }
  if (/gpt\s*(?:プラグイン|plugin)|gemini\s*4\s*neon|ネオン|直属上司|最終実行権限の付与|内部監査/i.test(text)) {
    return 'neon';
  }
  return undefined;
}

export function memberEn(member: MemberLike): MemberEn | undefined {
  const byId = member.id ? idFromNormalized(normalizeKey(member.id)) : undefined;
  if (byId) return MEMBER_EN[byId];
  const byName = member.name ? idFromNormalized(normalizeKey(member.name)) : undefined;
  if (byName) return MEMBER_EN[byName];
  const byContent = idFromContent(member);
  return byContent ? MEMBER_EN[byContent] : undefined;
}

const JP_OR_FULLWIDTH = /[\u3000-\u303f\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]/;

/** Convert any fullwidth punctuation to halfwidth and drop Japanese leftovers. */
export function toHalfwidthEnglish(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/、/g, ', ')
    .replace(/。/g, '. ')
    .replace(/・/g, ' / ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .trim();
}

function englishOrFallback(text: string, fallback: string): string {
  const cleaned = toHalfwidthEnglish(text);
  return cleaned && !JP_OR_FULLWIDTH.test(cleaned) ? cleaned : fallback;
}

export function memberDisplayTitle(member: MemberLike, language: UiLanguage): string {
  if (language !== 'en') return member.title ?? '';
  return memberEn(member)?.title ?? englishOrFallback(member.title ?? '', 'Team Member');
}

export function memberDisplaySummary(member: MemberLike, language: UiLanguage): string {
  if (language !== 'en') return member.summary ?? '';
  return (
    memberEn(member)?.summary ??
    englishOrFallback(member.summary ?? '', 'Handles assigned duties within the approved scope.')
  );
}

export function memberDisplayModelOrTool(member: MemberLike, language: UiLanguage): string {
  if (member.id === 'neon' || /gemini\s*4\s*neon/i.test(member.modelOrTool || '')) {
    return language === 'en' ? 'GPT Plugin' : 'GPT プラグイン';
  }
  if (language !== 'en') return member.modelOrTool ?? '';
  return memberEn(member)?.modelOrTool ?? englishOrFallback(member.modelOrTool ?? '', 'Internal Tool');
}

export function memberDisplayDetails(
  member: MemberLike & { details?: string[] },
  language: UiLanguage,
): string[] {
  const details = member.details ?? [];
  if (language !== 'en') return details;
  const en = memberEn(member);
  if (en) return en.details;
  return details.map((d) => englishOrFallback(d, 'Assigned duty'));
}

export function memberDisplayPermissions(
  member: MemberLike & { permissions?: string[] },
  language: UiLanguage,
): string[] {
  const permissions = member.permissions ?? [];
  if (language !== 'en') return permissions;
  const en = memberEn(member);
  if (en) return en.permissions;
  return permissions.map((p) => englishOrFallback(p, 'Assigned permission'));
}

export const MEMBER_EN_IDS = CANONICAL_IDS;
export const MEMBER_EN_ALL: Readonly<Record<string, MemberEn>> = MEMBER_EN;
