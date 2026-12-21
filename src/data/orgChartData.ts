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
  orgName: 'assie , Productions',
  location: 'Fukuoka',
  systemName: '［ assie ，Productions - Fukuoka ．］',
  projectName: 'PROJECT UNIVERSAL JENNIFER',
  date: '2026-12-03 現在',
  pdfPath: '/public/assets/aistudio/org-chart-2026-12-03_58caf781.pdf',
  officialWebsite: 'https://www.fukuoka.website/',
  supporters: [
    { name: 'グルグルさん', role: 'アプリ構築・開発支援', scope: '組織全体を統括的にサポート' },
    { name: 'Adobe Firefly', role: '画像・ビジュアル制作支援', scope: '組織全体を統括的にサポート' },
    { name: 'Codex', role: 'コード作成・開発支援', scope: '組織全体を統括的にサポート' },
    { name: 'GitHub', role: 'データ管理と保守', scope: '組織全体を統括的にサポート' },
    { name: 'マスクさん（Grok）', role: '調べもの・相談の手伝い', scope: '組織全体をサポート' },
    { name: 'Cloudflare', role: 'Workersなどの支援（サイトを速く・安全に）', scope: '組織全体をサポート' },
    { name: 'Value-Domain', role: 'ドメイン管理・DNS管理など（サイトの住所の管理）', scope: '組織全体をサポート' },
  ],
};

export const MANUS_ORG_MEMBER: OrgMember = {
  id: 'manus',
  name: 'Manus',
  title: '自律タスク・調査実行',
  roleType: 'execution',
  category: 'ai-core',
  modelOrTool: 'Manus Agent',
  summary: '調べものと資料作りを担当。外へは勝手に送りません。',
  details: [
    '公開情報のリサーチ補助・要約整理',
    '社内向け資料・比較表のドラフト準備',
    '事前承認された定型連携タスクの実行補助',
    '二段の鍵（総司令Go / 社長Go）厳守の安全運用'
  ],
  permissions: ['リサーチ補助', 'ドラフト準備', 'タスク連携'],
  reportsTo: 'muse',
  avatarColor: 'bg-emerald-700 text-white',
};

export const ORG_MEMBERS: OrgMember[] = [
  {
    id: 'assie',
    name: 'あっしぃ ,',
    title: '社長・総司令',
    roleType: 'leadership',
    category: 'executive',
    modelOrTool: '代表責任者 / 最終承認権限',
    summary: '最後に決める人。お金・送信・公開の判断をします。',
    details: [
      'クレジット解禁の最終判断',
      '外部送信の最終判断（社長Go）',
      '実装段階への移行判断（総司令Go）',
      '組織全体のガバナンスおよび事業方針の決定'
    ],
    permissions: ['クレジット解禁', '外部送信（社長Go）', '実装承認（総司令Go）', '全システム統括'],
    avatarColor: 'bg-emerald-600 text-white',
  },
  {
    id: 'neon',
    name: 'Neon ｘ Floot',
    title: '開発支援・内部監査・実務実行',
    roleType: 'audit',
    category: 'audit',
    modelOrTool: 'GPT プラグイン',
    summary: '開発の手伝いと、ルール通りにできているかの確認を担当。',
    details: [
      '内部監査および業務プロセスの検証',
      'コンプライアンスと運用ルールの監視',
      '承認範囲内の定型実務タスク・ルーチンワークの遂行',
      '役割指定による独立チェック（課金・契約不要）'
    ],
    permissions: ['内部監査', '規約適合チェック', '独立点検', '実務タスク実行'],
    reportsTo: 'assie',
    avatarColor: 'bg-purple-600 text-white',
  },
  {
    id: 'jennifer',
    name: 'Jennifer',
    title: '司令塔・企画',
    roleType: 'planning',
    category: 'ai-core',
    modelOrTool: 'GPT',
    summary: '全体の計画と指示を担当。お金の管理も手伝います。',
    details: [
      '設計・承認・統括の司令塔業務',
      '経理を Ashi-ne, と共同担当',
      '社長 あっしぃ , との直接連携および一次審査',
      '開発・調査・文書部門へのタスク配分'
    ],
    permissions: ['企画設計', '一次承認', '経理共同管理', 'タスク統括'],
    reportsTo: 'assie',
    avatarColor: 'bg-indigo-600 text-white',
  },
  {
    id: 'muse',
    name: 'Muse,',
    title: '副社長・技術実行',
    roleType: 'technical',
    category: 'executive',
    modelOrTool: '実行基盤 / 自動化コア',
    summary: '作る・直す・公開する技術担当。',
    details: [
      'データ・成果物の保管管理',
      'ソースコード・ドキュメントの版管理',
      'オフィス自動化の実行基盤運用',
      '技術実装チームの進行統括'
    ],
    permissions: ['資産保管管理', '版管理', '自動化実行'],
    reportsTo: 'assie',
    avatarColor: 'bg-blue-600 text-white',
  },
  {
    id: 'ashi-ne',
    name: 'Ashi-ne,',
    title: '事務・経理',
    roleType: 'admin',
    category: 'support',
    modelOrTool: '事務・証憑台帳',
    summary: '書類とお金の記録を担当（支援：ジェニー）。',
    details: [
      '社内事務および日々の記録管理',
      '領収書・請求書等の証憑整理',
      '経理業務を Jennifer と共同担当',
      '支出・収支記録の整合チェック',
      'Ashi-ne ，の支援：ジェニー'
    ],
    permissions: ['証憑整理', '経理記録', '事務ログ管理'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-amber-600 text-white',
  },
  {
    id: 'reed-mow',
    name: 'Reed_Mow,',
    title: '営業',
    roleType: 'sales',
    category: 'operations',
    modelOrTool: '営業メール連携 (/sales-mail)',
    summary: '営業メールを担当。送る前に社長の確認が必要です（支援：さかなクン）。',
    details: [
      'あっしぃ , と連携した営業メール送信代行',
      '公開営業ページ（/sales-mail）の運用',
      '送信前の「社長Go」厳格遵守ルール',
      '見込み顧客の送付管理とフォローアップ',
      'Reed_Mow ，の支援：さかなクン'
    ],
    permissions: ['営業文面作成', '送付管理', '営業ページ運用'],
    reportsTo: 'assie',
    avatarColor: 'bg-violet-600 text-white',
  },
  {
    id: 'jenny',
    name: 'Jenny',
    title: '調査',
    roleType: 'research',
    category: 'ai-core',
    modelOrTool: 'Gemini',
    summary: '調べものを担当。Ashi-ne ，の支援もします。',
    details: [
      'リサーチ材料の収集と構造化',
      '標準7項目フォーマットでの整理出力',
      'website 未存在の医療・福祉事業所の調査',
      '事実確認と参照ソースの明記',
      'Ashi-ne ，の支援：ジェニー'
    ],
    permissions: ['データ収集', '7項目整形', '調査レポート作成'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-sky-600 text-white',
  },
  {
    id: 'sakana-kun',
    name: 'さかなクン',
    title: '研究開発',
    roleType: 'rnd',
    category: 'ai-core',
    modelOrTool: 'Sakana AI',
    summary: '新しいやり方を試して確かめる担当。Reed_Mow ，の支援もします。',
    details: [
      '実験設計および比較テスト構築',
      'モデル・業務フローの定量的評価',
      '出力結果の自己検算プロセス',
      '新技術のプロトタイピング',
      'Reed_Mow ，の支援：さかなクン'
    ],
    permissions: ['実験設計', 'R&D評価', '自己検算'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-cyan-600 text-white',
  },
  {
    id: 'rain',
    name: 'Rain',
    title: '開発',
    roleType: 'dev',
    category: 'ai-core',
    modelOrTool: 'GitHub Copilot',
    summary: 'プログラムを作る担当。公開前に確認が必要です。',
    details: [
      'アプリケーションのコード実装',
      '二段ゲート承認後の本番実装原則',
      'プルリクエスト作成とコード品質維持',
      '結合テストおよび不具合修正'
    ],
    permissions: ['コード生成', 'PR作成', '機能実装'],
    reportsTo: 'muse',
    avatarColor: 'bg-slate-800 text-white',
  },
  MANUS_ORG_MEMBER,
  {
    id: 'chloe',
    name: 'Chloe',
    title: '編集・文書',
    roleType: 'docs',
    category: 'support',
    modelOrTool: 'Claude',
    summary: '文章を整える担当。',
    details: [
      '各種ドキュメント・仕様書の整備',
      '社内ナレッジベースの体系化（社内まで）',
      '医療・福祉向け提案資料の編集構成',
      '文言・表記ルールの統一'
    ],
    permissions: ['文書作成', '社内編集', '仕様レビュー'],
    reportsTo: 'jennifer',
    avatarColor: 'bg-rose-600 text-white',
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
    gateName: 'クレジット解禁',
    targetScope: '有料API枠・外部課金・決済設定変更',
    requiredApproval: '総司令Go（あっしぃ , 最終承認）',
    description: 'クレジット消費、APIの有料枠利用、課金プラン切替が発生する場合は、必ず総司令の明示的な承認が必要です。'
  },
  {
    id: 'gate-code',
    gateName: 'コード実装・本番反映',
    targetScope: '本番リポジトリ・システム構成変更',
    requiredApproval: '総司令Go（あっしぃ , 最終承認）',
    description: 'Rain や GitHub Copilot による実装後、二段ゲートでの点検を経て総司令Goが出てから本番反映します。'
  },
  {
    id: 'gate-external',
    gateName: '外部送信・公開',
    targetScope: '営業メール送信・Web公開・SNS発信',
    requiredApproval: '社長Go（あっしぃ , 最終承認）',
    description: 'Reed_Mow, による営業メール（/sales-mail）や対外発信・公開作業は、すべて社長Goの確認後に実行します。'
  }
];
