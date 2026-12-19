import { normalizeDisplayText } from './brand';
import {
  BLUEPRINT_CONSTRAINTS,
  type LeadChannel,
  type LeadStatus,
  type WebLead,
} from '../types/cloud';

export const LEAD_CHANNEL_LABELS: Record<LeadChannel, string> = {
  fukuoka_web: 'fukuoka.website 経由',
  direct_sales: '地域直接アプローチ',
  referral: '医療・福祉紹介ネットワーク',
  crowdsourcing: 'クラウドソーシング',
  sns_outreach: 'SNS・マップ開拓',
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new_lead: '新規発掘（website 未存在確認）',
  hearing: 'ヒアリング中',
  proposal: '見積・デザイン構成提案',
  president_go: '社長Go承認待ち',
  won: '受注確定',
  lost: '見送り・保留',
};

export const INITIAL_MEDICAL_WELFARE_LEADS: WebLead[] = [
  {
    id: 'lead_med_01',
    projectName: '公式サイト新規構築（website 未存在）',
    clientName: '医療法人 博多みなみ在宅クリニック',
    channel: 'fukuoka_web',
    budgetJpy: 480000,
    status: 'proposal',
    assigneeId: 'reed-mow',
    notes: 'website 未存在。在宅診療の案内・連携医療機関向けFAXフォーム・採用ページを重視。',
  },
  {
    id: 'lead_med_02',
    projectName: '事業所紹介LP＋見学予約導線（website 未存在）',
    clientName: '社会福祉法人 つくし福祉会 デイサービスあおば',
    channel: 'direct_sales',
    budgetJpy: 350000,
    status: 'president_go',
    assigneeId: 'jenny',
    notes: 'Googleマップのみ掲載で公式 website 未存在。ケアマネ向け空き状況表と家族向け安心写真構成を提案中。',
  },
  {
    id: 'lead_med_03',
    projectName: '採用強化・活動公開サイト制作（website 未存在）',
    clientName: '特定非営利活動法人 福岡こころケア訪問看護',
    channel: 'referral',
    budgetJpy: 420000,
    status: 'hearing',
    assigneeId: 'jennifer',
    notes: '公式 website 未存在・紙パンフレットのみ。看護師採用と利用者案内をfukuoka.website実績ベースで設計。',
  },
  {
    id: 'lead_med_04',
    projectName: '開院・診療案内サイト一式（website 未存在）',
    clientName: '天神さくら歯科・口腔ケア診療所',
    channel: 'fukuoka_web',
    budgetJpy: 550000,
    status: 'won',
    assigneeId: 'reed-mow',
    notes: 'website 未存在からの新規受注。バリアフリー案内・初診Web予約導線を実装進行中。',
  },
  {
    id: 'lead_med_05',
    projectName: '事業所ブランドサイト制作（website 未存在）',
    clientName: '合同会社ふくおか就労継続支援B型 ひだまり',
    channel: 'sns_outreach',
    budgetJpy: 280000,
    status: 'new_lead',
    assigneeId: 'jenny',
    notes: 'WAM NET登録情報あり・独自ドメインの website 未存在。工賃実績・作業内容の見える化を提案予定。',
  },
];

const VALID_CHANNELS: LeadChannel[] = [
  'fukuoka_web',
  'crowdsourcing',
  'referral',
  'sns_outreach',
  'direct_sales',
];

const VALID_STATUSES: LeadStatus[] = [
  'new_lead',
  'hearing',
  'proposal',
  'president_go',
  'won',
  'lost',
];

export function sanitizeWebLeadForFirestore(
  lead: WebLead,
  actorUid: string
): {
  id: string;
  projectName: string;
  clientName: string;
  channel: LeadChannel;
  budgetJpy: number;
  status: LeadStatus;
  assigneeId: string;
  notes: string;
  updatedBy: string;
} {
  const safeId = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(lead.id)
    ? lead.id.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : `lead_${Date.now()}`;
  const safeActor = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(actorUid)
    ? actorUid.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : 'unknown_user';
  const safeAssignee = BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(lead.assigneeId)
    ? lead.assigneeId.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX)
    : 'reed-mow';

  const rawBudget = Number.isFinite(lead.budgetJpy) ? lead.budgetJpy : 0;
  const boundedBudget = Math.max(
    0,
    Math.min(BLUEPRINT_CONSTRAINTS.LEAD_BUDGET_MAX, Math.round(rawBudget))
  );

  return {
    id: safeId,
    projectName:
      (lead.projectName || '新規Web制作案件')
        .trim()
        .slice(0, BLUEPRINT_CONSTRAINTS.LEAD_PROJECT_MAX) || '新規Web制作案件',
    clientName:
      (lead.clientName || '医療・福祉事業所')
        .trim()
        .slice(0, BLUEPRINT_CONSTRAINTS.LEAD_CLIENT_MAX) || '医療・福祉事業所',
    channel: VALID_CHANNELS.includes(lead.channel) ? lead.channel : 'fukuoka_web',
    budgetJpy: boundedBudget,
    status: VALID_STATUSES.includes(lead.status) ? lead.status : 'new_lead',
    assigneeId: safeAssignee,
    notes: (lead.notes || '').trim().slice(0, BLUEPRINT_CONSTRAINTS.LEAD_NOTES_MAX),
    updatedBy: safeActor,
  };
}

export interface LeadPipelineMetrics {
  totalCount: number;
  activePipelineJpy: number;
  wonRevenueJpy: number;
  presidentGoCount: number;
  noWebsiteTargetCount: number;
  winRatePercent: number;
}

export function computeLeadPipelineMetrics(leads: WebLead[]): LeadPipelineMetrics {
  let activePipelineJpy = 0;
  let wonRevenueJpy = 0;
  let presidentGoCount = 0;
  let wonCount = 0;
  let closedCount = 0;
  let noWebsiteTargetCount = 0;

  for (const lead of leads) {
    const budget = Math.max(0, Math.round(lead.budgetJpy || 0));
    if (lead.status === 'won') {
      wonRevenueJpy += budget;
      wonCount += 1;
      closedCount += 1;
    } else if (lead.status === 'lost') {
      closedCount += 1;
    } else {
      activePipelineJpy += budget;
    }

    if (lead.status === 'president_go') {
      presidentGoCount += 1;
    }

    const combined = `${lead.projectName} ${lead.notes}`.toLowerCase();
    if (
      combined.includes('未存在') ||
      combined.includes('未開設') ||
      combined.includes('未制作') ||
      combined.includes('websiteなし') ||
      combined.includes('website なし') ||
      combined.includes('なし')
    ) {
      noWebsiteTargetCount += 1;
    }
  }

  const winRatePercent =
    closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0;

  return {
    totalCount: leads.length,
    activePipelineJpy,
    wonRevenueJpy,
    presidentGoCount,
    noWebsiteTargetCount,
    winRatePercent,
  };
}

export const MONTHLY_SALES_TARGET_JPY = 200_000;
export const MONTHLY_SALES_TARGET_LABEL = '毎月の売上目標：20万円';

export function computeMonthlySalesProgress(actualRevenueJpy: number): {
  targetJpy: number;
  actualJpy: number;
  remainingJpy: number;
  achievementPct: number;
} {
  const safeActual = Math.max(
    0,
    Math.round(Number.isFinite(actualRevenueJpy) ? actualRevenueJpy : 0)
  );
  const targetJpy = MONTHLY_SALES_TARGET_JPY;
  const remainingJpy = Math.max(0, targetJpy - safeActual);
  const achievementPct = Math.round((safeActual / targetJpy) * 100);
  return { targetJpy, actualJpy: safeActual, remainingJpy, achievementPct };
}

export function buildLeadsCsv(leads: WebLead[]): string {
  const header = [
    'id',
    'clientName',
    'projectName',
    'channel',
    'budgetJpy',
    'status',
    'assigneeId',
    'notes',
  ];
  const escapeCell = (value: string | number) => {
    const str = String(value);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = leads.map((lead) =>
    [
      lead.id,
      normalizeDisplayText(lead.clientName),
      normalizeDisplayText(lead.projectName),
      LEAD_CHANNEL_LABELS[lead.channel],
      lead.budgetJpy,
      LEAD_STATUS_LABELS[lead.status],
      lead.assigneeId === 'manus' ? 'Neon' : normalizeDisplayText(lead.assigneeId),
      normalizeDisplayText(lead.notes),
    ]
      .map(escapeCell)
      .join(',')
  );
  return '\uFEFF' + [header.join(','), ...rows].join('\n');
}
