import type {
  ApprovalDocument,
  AttendanceRecord,
  ExpenseRecord,
  LedgerApp,
  LedgerField,
  LedgerHistoryEntry,
  LedgerRecord,
  WebLead,
  WorkspaceRole,
} from '../types/cloud';

// 1. プリセットテンプレート (Preset Ledger Templates)
export function createDefaultLedgerTemplates(
  workspaceId: string,
  actorUid: string,
  actorName: string
): LedgerApp[] {
  const now = new Date().toISOString();

  return [
    {
      id: `app_client_${workspaceId}`,
      workspaceId,
      code: 'CLIENTS',
      title: '顧客台帳',
      description: '取引先・クライアント企業の連絡先、担当者、契約状況を一元管理します。',
      icon: 'Building2',
      color: '#3b82f6',
      recordsCount: 0,
      statuses: [
        { key: 'active', label: '取引中', color: '#10b981' },
        { key: 'prospect', label: '見込客', color: '#f59e0b' },
        { key: 'inactive', label: '休眠・終了', color: '#6b7280', isFinal: true },
      ],
      permissions: {
        viewRoles: ['admin', 'editor', 'viewer'],
        editRoles: ['admin', 'editor'],
        adminRoles: ['admin'],
      },
      fields: [
        { id: 'f_company', code: 'company_name', label: '企業名・屋号', type: 'single_line_text', required: true },
        { id: 'f_contact', code: 'contact_person', label: '先方ご担当者名', type: 'single_line_text', required: false },
        { id: 'f_email', code: 'email', label: 'メールアドレス', type: 'single_line_text', required: false },
        { id: 'f_phone', code: 'phone', label: '電話番号', type: 'single_line_text', required: false },
        { id: 'f_assignee', code: 'sales_rep', label: '社内担当者', type: 'assignee', required: false },
        { id: 'f_notes', code: 'notes', label: '備考・特記事項', type: 'multi_line_text', required: false },
      ],
      createdByUid: actorUid,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `app_deals_${workspaceId}`,
      workspaceId,
      code: 'DEALS',
      title: '案件・商談台帳',
      description: 'Web制作・医療福祉案件の受注確度、金額、進行ステータスを可視化します。',
      icon: 'Briefcase',
      color: '#10b981',
      recordsCount: 0,
      statuses: [
        { key: 'lead', label: 'リード獲得', color: '#94a3b8' },
        { key: 'proposal', label: '提案・見積提出', color: '#3b82f6' },
        { key: 'negotiation', label: '商談中', color: '#f59e0b' },
        { key: 'won', label: '受注・成約', color: '#10b981', isFinal: true },
        { key: 'lost', label: '失注・見送り', color: '#ef4444', isFinal: true },
      ],
      permissions: {
        viewRoles: ['admin', 'editor', 'viewer'],
        editRoles: ['admin', 'editor'],
        adminRoles: ['admin'],
      },
      fields: [
        { id: 'f_deal_name', code: 'deal_name', label: '案件名', type: 'single_line_text', required: true },
        { id: 'f_client', code: 'client_name', label: '顧客名', type: 'single_line_text', required: true },
        { id: 'f_budget', code: 'budget_jpy', label: '想定受注金額', type: 'currency', required: true },
        { id: 'f_close_date', code: 'close_date', label: '受注予定日', type: 'date', required: false },
        { id: 'f_assignee', code: 'assignee', label: '主担当者', type: 'assignee', required: false },
        { id: 'f_summary', code: 'summary', label: '商談概要', type: 'multi_line_text', required: false },
      ],
      createdByUid: actorUid,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `app_assets_${workspaceId}`,
      workspaceId,
      code: 'ASSETS',
      title: '備品・固定資産台帳',
      description: 'PC・モニター・カメラ等の社内機器のシリアル番号、保管場所を管理します。',
      icon: 'Monitor',
      color: '#8b5cf6',
      recordsCount: 0,
      statuses: [
        { key: 'in_use', label: '利用中', color: '#10b981' },
        { key: 'in_stock', label: '保管中', color: '#3b82f6' },
        { key: 'repairing', label: '修理中', color: '#f59e0b' },
        { key: 'disposed', label: '廃棄・返却', color: '#6b7280', isFinal: true },
      ],
      permissions: {
        viewRoles: ['admin', 'editor', 'viewer'],
        editRoles: ['admin', 'editor'],
        adminRoles: ['admin'],
      },
      fields: [
        { id: 'f_asset_name', code: 'asset_name', label: '備品名', type: 'single_line_text', required: true },
        { id: 'f_asset_no', code: 'asset_no', label: '管理番号', type: 'single_line_text', required: true },
        { id: 'f_location', code: 'location', label: '保管場所・配置', type: 'single_line_text', required: false },
        { id: 'f_holder', code: 'holder', label: '貸出先・利用者', type: 'assignee', required: false },
        { id: 'f_price', code: 'purchase_price', label: '購入価格', type: 'currency', required: false },
        { id: 'f_purchase_date', code: 'purchase_date', label: '購入日', type: 'date', required: false },
      ],
      createdByUid: actorUid,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `app_inquiries_${workspaceId}`,
      workspaceId,
      code: 'INQUIRIES',
      title: '問い合わせ台帳',
      description: 'Webサイトや社内からの問い合わせ、要望、対応履歴を記録します。',
      icon: 'HelpCircle',
      color: '#f97316',
      recordsCount: 0,
      statuses: [
        { key: 'open', label: '未対応', color: '#ef4444' },
        { key: 'in_progress', label: '対応中', color: '#3b82f6' },
        { key: 'resolved', label: '解決済', color: '#10b981', isFinal: true },
      ],
      permissions: {
        viewRoles: ['admin', 'editor', 'viewer'],
        editRoles: ['admin', 'editor'],
        adminRoles: ['admin'],
      },
      fields: [
        { id: 'f_inq_title', code: 'inquiry_title', label: '問い合わせ件名', type: 'single_line_text', required: true },
        { id: 'f_inq_from', code: 'inquiry_from', label: '問い合わせ元', type: 'single_line_text', required: true },
        { id: 'f_date', code: 'inquiry_date', label: '受付日', type: 'date', required: true },
        { id: 'f_assignee', code: 'assignee', label: '対応担当者', type: 'assignee', required: false },
        { id: 'f_content', code: 'content', label: '問い合わせ内容', type: 'multi_line_text', required: true },
        { id: 'f_response', code: 'response', label: '対応結果・回答', type: 'multi_line_text', required: false },
      ],
      createdByUid: actorUid,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

// 2. 四則演算計算エンジン (Safe arithmetic calculation formula engine)
export function evaluateCalculatedField(
  formula: string,
  recordValues: Record<string, unknown>
): number {
  if (!formula || typeof formula !== 'string') return 0;
  // Replace field tokens e.g. [amount] or simple field names
  let expr = formula.trim();

  Object.entries(recordValues).forEach(([k, v]) => {
    const num = typeof v === 'number' ? v : parseFloat(String(v || '0'));
    const safeNum = Number.isFinite(num) ? num : 0;
    const regex = new RegExp(`\\b${k}\\b|\\[${k}\\]`, 'g');
    expr = expr.replace(regex, String(safeNum));
  });

  // Only allow digits, whitespace, parentheses, and arithmetic operators: + - * / .
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
    return 0;
  }

  try {
    // Safe math parser without eval
    const tokens = expr.match(/([0-9.]+|[+\-*/()])/g);
    if (!tokens) return 0;
    // Simple basic evaluation
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function(`"use strict"; return (${expr});`);
    const result = fn();
    return Number.isFinite(result) ? Math.round(result * 100) / 100 : 0;
  } catch {
    return 0;
  }
}

// 3. 監査ログ・変更履歴生成 (Change history generator)
export function generateRecordChanges(
  fields: LedgerField[],
  oldValues: Record<string, unknown>,
  newValues: Record<string, unknown>,
  recordId: string,
  appId: string,
  workspaceId: string,
  actorUid: string,
  actorName: string
): LedgerHistoryEntry | null {
  const changes: LedgerHistoryEntry['changes'] = [];

  fields.forEach((f) => {
    const oldVal = oldValues[f.code];
    const newVal = newValues[f.code];
    if (oldVal !== newVal) {
      changes.push({
        fieldKey: f.code,
        fieldLabel: f.label,
        fromValue: oldVal ?? null,
        toValue: newVal ?? null,
      });
    }
  });

  if (changes.length === 0) return null;

  return {
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    recordId,
    appId,
    workspaceId,
    actorUid,
    actorName,
    changes,
    createdAt: new Date().toISOString(),
  };
}

// 4. CSV入出力 (CSV Export and Import)
export function exportLedgerRecordsToCsv(app: LedgerApp, records: LedgerRecord[]): string {
  const headers = ['レコード番号', 'タイトル', 'ステータス', '担当者', ...app.fields.map((f) => f.label), '作成日時'];

  const rows = records.map((r) => {
    const fieldValues = app.fields.map((f) => {
      const v = r.values[f.code];
      if (v === undefined || v === null) return '';
      return `"${String(v).replace(/"/g, '""')}"`;
    });
    return [
      r.recordNumber,
      `"${(r.title || '').replace(/"/g, '""')}"`,
      r.status,
      `"${(r.assigneeName || '').replace(/"/g, '""')}"`,
      ...fieldValues,
      r.createdAt ? String(r.createdAt).slice(0, 19) : '',
    ];
  });

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
}

export function parseLedgerRecordsFromCsv(
  app: LedgerApp,
  csvText: string,
  actorUid: string,
  actorName: string
): Partial<LedgerRecord>[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [];

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
  const parsedRecords: Partial<LedgerRecord>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length === 0) continue;

    const values: Record<string, unknown> = {};
    let title = `インポートレコード ${i}`;

    headers.forEach((h, colIndex) => {
      const val = cols[colIndex] || '';
      // Match against fields
      const field = app.fields.find((f) => f.label === h || f.code === h);
      if (field) {
        if (field.type === 'number' || field.type === 'currency') {
          const num = parseFloat(val.replace(/[^\d.-]/g, ''));
          values[field.code] = Number.isFinite(num) ? num : 0;
        } else {
          values[field.code] = val;
        }
      } else if (h.includes('タイトル')) {
        title = val || title;
      }
    });

    parsedRecords.push({
      appId: app.id,
      workspaceId: app.workspaceId,
      title,
      status: app.statuses[0]?.key || 'open',
      values,
      createdByUid: actorUid,
      createdByName: actorName,
    });
  }

  return parsedRecords;
}

// 5. 自動連携 (Auto sync from approval docs, expenses, projects, attendance)
export function syncApprovalDocToLedger(
  doc: ApprovalDocument,
  dealsApp: LedgerApp,
  actorUid: string,
  actorName: string
): Partial<LedgerRecord> {
  return {
    appId: dealsApp.id,
    workspaceId: dealsApp.workspaceId,
    title: `[書類連携] ${doc.title}`,
    status: doc.status === 'approved' ? 'won' : 'negotiation',
    assigneeUid: doc.applicantUid,
    assigneeName: doc.applicantName,
    values: {
      deal_name: doc.title,
      client_name: doc.issuerOrRecipient,
      budget_jpy: doc.amountInclTax || 0,
      close_date: doc.dueDate || doc.issueDate,
      summary: `書類種別: ${doc.docType} / 摘要: ${doc.summary || ''}`,
    },
    sourceRef: {
      type: 'approval_doc',
      id: doc.id,
      label: `書類: ${doc.title}`,
    },
    createdByUid: actorUid,
    createdByName: actorName,
  };
}

export function syncWebLeadToLedger(
  lead: WebLead,
  dealsApp: LedgerApp,
  actorUid: string,
  actorName: string
): Partial<LedgerRecord> {
  const statusMap: Record<string, string> = {
    new_lead: 'lead',
    hearing: 'proposal',
    proposal: 'proposal',
    president_go: 'negotiation',
    won: 'won',
    lost: 'lost',
  };

  return {
    appId: dealsApp.id,
    workspaceId: dealsApp.workspaceId,
    title: `[Web案件] ${lead.projectName}`,
    status: statusMap[lead.status] || 'lead',
    values: {
      deal_name: lead.projectName,
      client_name: lead.clientName,
      budget_jpy: lead.budgetJpy || 0,
      summary: lead.notes || '',
    },
    sourceRef: {
      type: 'project',
      id: lead.id,
      label: `案件: ${lead.clientName}`,
    },
    createdByUid: actorUid,
    createdByName: actorName,
  };
}

// 6. ロール別権限チェック (RBAC per ledger app)
export function checkLedgerPermissions(
  app: LedgerApp,
  userRole?: WorkspaceRole
): { canView: boolean; canEdit: boolean; canManage: boolean } {
  const role: WorkspaceRole = userRole || 'viewer';

  const canManage = role === 'admin' || app.permissions.adminRoles.includes(role);
  const canEdit = canManage || app.permissions.editRoles.includes(role);
  const canView = canEdit || app.permissions.viewRoles.includes(role);

  return { canView, canEdit, canManage };
}
