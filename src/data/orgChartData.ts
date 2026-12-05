export interface OrgMember {
  id: string;
  name: string;
  title: string;
  roleType: 'leadership' | 'planning' | 'technical' | 'admin' | 'sales' | 'research' | 'rnd' | 'dev' | 'docs' | 'execution' | 'audit';
  category: 'executive' | 'ai-core' | 'support' | 'operations' | 'audit';
  modelOrTool: string;
  summary: string;
  details: string[];
  permissions: string[];
  reportsTo?: string;
  avatarColor: string;
}

export interface OrgMetadata {
  orgName: string;
  location: string;
  systemName: string;
  projectName: string;
  date: string;
  pdfPath: string;
  officialWebsite: string;
  supporters: { name: string; role: string; scope: string }[];
}

export const ORG_METADATA: OrgMetadata = {
  orgName: 'assie, Productions',
  location: 'Fukuoka',
  systemName: 'ASSIE AI UNIVERSAL CONTROL SYSTEM',
  projectName: 'PROJECT UNIVERSAL JENNIFER',
  date: '2026-12-03 現在',
  pdfPath: '/public/assets/aistudio/org-chart-2026-12-03_58caf781.pdf',
  officialWebsite: 'https://www.fukuoka.website/',
  supporters: [
    { name: 'グルグルさん (Guruguru-san)', role: 'AIアプリ構築・公式サポーター', scope: '組織全体を統括的にサポート (Overarching Organization-Wide Support)' },
    { name: 'Replit', role: 'エコシステム・インフラ・サポーター', scope: '組織全体を統括的にサポート (Overarching Organization-Wide Support)' },
    { name: 'Adobe Firefly', role: 'クリエイティブ生成・ビジュアル支援サポーター', scope: '組織全体を統括的にサポート (Overarching Organization-Wide Support)' },
    { name: 'Codex', role: '開発エコシステム・コード・サポーター', scope: '組織全体を統括的にサポート (Overarching Organization-Wide Support)' },
    { name: 'GitHub', role: 'データ管理と保守・リポジトリサポーター', scope: '組織全体を統括的にサポート (Overarching Organization-Wide Support)' },
  ],
};

export const ORG_MEMBERS: OrgMember[] = [
  {
    id: 'assie',
    name: 'assie,',
    title: '社長・総司令 (President & Commander-in-Chief)',
    roleType: 'leadership',
    category: 'executive',
    modelOrTool: 'Human Leader / Final Authority',
    summary: 'Ultimate decision-making authority for credit release, external transmission, and implementation stages.',
    details: [
      'Final decision on credit release (クレジット解禁)',
      'Final decision on external transmission (外部送信 - President Go)',
      'Final decision on implementation stages (実装段階)',
      'Overall organizational governance and direction'
    ],
    permissions: ['Credit Release', 'External Transmission (President Go)', 'Implementation Go', 'All-System Override'],
    avatarColor: 'bg-emerald-600 text-white',
  },
  {
    id: 'neon',
    name: 'Neon',
    title: '内部監査 (Internal Audit)',
    roleType: 'audit',
    category: 'audit',
    modelOrTool: 'Gemini 4 Neon',
    summary: 'Internal audit and compliance oversight for the organization (role designation only; no billing or subscription required).',
    details: [
      'Internal audit and process verification (内部監査)',
      'Compliance and operational oversight',
      'Role designation only (no billing or subscription required)'
    ],
    permissions: ['Internal Audit', 'Compliance Review', 'Independent Inspection'],
    reportsTo: 'assie',
    avatarColor: 'bg-purple-600 text-white',
  },
  {
    id: 'jennifer',
    name: 'Jennifer',
    title: '司令塔・企画 (Commander & Planning)',
    roleType: 'planning',
    category: 'ai-core',
    modelOrTool: 'GPT',
    summary: 'Core architectural design, project supervision, plan approval, and co-management of accounting with Ashi-ne.',
    details: [
      'System design, approval, and supervision (設計・承認・統括)',
      'Co-manages accounting with Ashi-ne (経理を Ashi-ne と共同担当)',
      'Direct coordination with President assie',
      'Task delegation across development and research branches'
    ],
    permissions: ['Plan Design', 'Internal Approval', 'Accounting Co-Management', 'Task Routing'],
    reportsTo: 'assie',
    avatarColor: 'bg-indigo-600 text-white',
  },
  {
    id: 'muse',
    name: 'Muse,',
    title: '副社長・技術実行 (Vice President & Technical Execution)',
    roleType: 'technical',
    category: 'executive',
    modelOrTool: 'Execution Layer / Automation Core',
    summary: 'Manages digital asset storage, version control (Git), and automated workflow execution.',
    details: [
      'Storage and asset preservation (保管)',
      'Version control management (版管理)',
      'Automation infrastructure layer (自動化の実行層)',
      'Technical execution oversight'
    ],
    permissions: ['Storage Control', 'Version Management', 'Automation Execution'],
    reportsTo: 'assie',
    avatarColor: 'bg-blue-600 text-white',
  },
  {
    id: 'ashi-ne',
    name: 'Ashi-ne,',
    title: '事務・経理 (Administration & Accounting)',
    roleType: 'admin',
    category: 'support',
    modelOrTool: 'Admin & Financial Ledger',
    summary: 'Handles general office administration, records, financial voucher organization, and co-manages accounting with Jennifer.',
    details: [
      'Office administration & record keeping (事務・記録)',
      'Financial voucher organization (証憑整理)',
      'Co-manages accounting with Jennifer (経理は Jennifer と共同)',
      'Financial compliance tracking'
    ],
    permissions: ['Voucher Organization', 'Accounting Records', 'Admin Logging'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-amber-600 text-white',
  },
  {
    id: 'reed-mow',
    name: 'Reed_Mow,',
    title: '営業 (Sales)',
    roleType: 'sales',
    category: 'operations',
    modelOrTool: 'Sales Automation & Outreach',
    summary: 'Assists assie with sales email outreach campaigns. Published page: /sales-mail. Requires President Go for sending.',
    details: [
      'Assists assie with sales email transmission delegation (assie と一緒に営業メール送信代行)',
      'Published sales page endpoint: /sales-mail',
      'Strict execution under President Go rule (送信は社長Go制)',
      'Outreach tracking and pipeline management'
    ],
    permissions: ['Draft Sales Emails', 'Outreach Management', 'Sales Page Maintenance'],
    reportsTo: 'assie',
    avatarColor: 'bg-violet-600 text-white',
  },
  {
    id: 'jenny',
    name: 'Jenny',
    title: '調査 (Research)',
    roleType: 'research',
    category: 'ai-core',
    modelOrTool: 'Gemini',
    summary: 'Gathers research materials, structured insights, and market data using the standardized 7-item format.',
    details: [
      'Material collection and synthesis (材料を収集)',
      'Standardized 7-item collection format (7項目フォーマット)',
      'Deep research and web grounding',
      'Information verification'
    ],
    permissions: ['Data Gathering', '7-Item Formatting', 'Research Reports'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-sky-600 text-white',
  },
  {
    id: 'sakana-kun',
    name: 'さかなクン',
    title: '研究開発 (R&D)',
    roleType: 'rnd',
    category: 'ai-core',
    modelOrTool: 'Sakana AI',
    summary: 'Performs experimental design, rigorous algorithmic evaluation, and automated self-verification.',
    details: [
      'Experimental design (実験設計)',
      'Model and algorithm evaluation (評価)',
      'Automated self-verification (自己検算)',
      'Advanced prototyping'
    ],
    permissions: ['Experiment Design', 'R&D Evaluation', 'Self-Verification'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-cyan-600 text-white',
  },
  {
    id: 'rain',
    name: 'Rain',
    title: '開発 (Development)',
    roleType: 'dev',
    category: 'ai-core',
    modelOrTool: 'GitHub Copilot',
    summary: 'Implements production software and code features strictly subject to the two-tier gate verification.',
    details: [
      'Code implementation (実装)',
      'Strict two-tier gate requirement for production code (実装は二段ゲート後)',
      'Pull requests and code reviews',
      'Integration testing'
    ],
    permissions: ['Code Generation', 'Pull Request Authoring', 'Implementation'],
    reportsTo: 'muse',
    avatarColor: 'bg-slate-800 text-white',
  },
  {
    id: 'chloe',
    name: 'Chloe',
    title: '編集・文書 (Editing & Documentation)',
    roleType: 'docs',
    category: 'support',
    modelOrTool: 'Claude',
    summary: 'Prepares, edits, and organizes comprehensive documentation up to internal company standards.',
    details: [
      'Document preparation and maintenance (文書の整備)',
      'Internal knowledge base curation (社内まで)',
      'Technical writing and editing',
      'Specification structuring'
    ],
    permissions: ['Doc Authoring', 'Internal Editing', 'Specification Review'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-rose-600 text-white',
  },
  {
    id: 'manus',
    name: 'Manus',
    title: '実務実行 (Practical Execution)',
    roleType: 'execution',
    category: 'operations',
    modelOrTool: 'Execution Agent',
    summary: 'Executes day-to-day practical tasks and operational routines strictly within authorized pre-approved scope.',
    details: [
      'Executes practical tasks (実務タスクを実行)',
      'Authorized scope enforcement (承認範囲内)',
      'Routine task automation',
      'Operational support'
    ],
    permissions: ['Task Execution', 'Routine Automation', 'Authorized Operations'],
    reportsTo: 'muse',
    avatarColor: 'bg-orange-600 text-white',
  }
];

export interface GateRule {
  id: string;
  gateName: string;
  targetScope: string;
  requiredApproval: string;
  description: string;
}

export const GATE_RULES: GateRule[] = [
  {
    id: 'gate-credit',
    gateName: 'クレジット解禁 (Credit Release)',
    targetScope: 'Financial Expenditures & API Quotas',
    requiredApproval: '総司令Go (Commander-in-Chief Go - assie)',
    description: 'Any credit expenditure, API billing tier upgrade, or financial fund release requires explicit approval from the Commander-in-Chief.'
  },
  {
    id: 'gate-code',
    gateName: 'コード実装・マージ (Code Implementation)',
    targetScope: 'Production Repository Code',
    requiredApproval: '総司令Go (Commander-in-Chief Go - assie)',
    description: 'Rain & GitHub Copilot implement code, but final production merge and execution require two-tier gate approval by President assie.'
  },
  {
    id: 'gate-external',
    gateName: '外部送信 (External Transmission)',
    targetScope: 'Outbound Emails, Public Releases, Partner Comms',
    requiredApproval: '社長Go (President Go - assie)',
    description: 'Reed_Mow / sales email outreach or any external communication transmitted outside the internal network requires explicit President Go authorization.'
  }
];
