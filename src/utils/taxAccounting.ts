import type {
  AccountingEntityKind,
  ApprovalDocument,
  ExpenseRecord,
  JournalEntry,
  TaxRateCategory,
  TrialBalanceRow,
} from '../types/cloud';

export interface AccountingPeriod {
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  entityKind: AccountingEntityKind;
  openingCashJpy: number;
  openingBankJpy: number;
}

export const STANDARD_ACCOUNTS = {
  // 資産 (Assets)
  CASH: { code: '101', name: '現金', category: 'asset' as const },
  BANK: { code: '102', name: '普通預金', category: 'asset' as const },
  RECEIVABLE: { code: '103', name: '売掛金', category: 'asset' as const },
  PREPAID: { code: '104', name: '前払費用', category: 'asset' as const },
  // 負債 (Liabilities)
  PAYABLE: { code: '201', name: '買掛金', category: 'liability' as const },
  ACCRUED_EXPENSE: { code: '202', name: '未払金', category: 'liability' as const },
  SUSPENSE_RECEIPT: { code: '203', name: '仮受金', category: 'liability' as const },
  // 純資産 (Equity)
  CAPITAL: { code: '301', name: '元入金・資本金', category: 'equity' as const },
  RETAINED_EARNINGS: { code: '302', name: '繰越利益剰余金', category: 'equity' as const },
  // 収益 (Revenue)
  SALES: { code: '401', name: '売上高', category: 'revenue' as const },
  MISC_INCOME: { code: '402', name: '雑収入', category: 'revenue' as const },
  // 費用 (Expenses)
  PURCHASES: { code: '501', name: '仕入高', category: 'expense' as const },
  TRAVEL: { code: '502', name: '旅費交通費', category: 'expense' as const },
  COMMUNICATION: { code: '503', name: '通信費', category: 'expense' as const },
  SUPPLIES: { code: '504', name: '消耗品費', category: 'expense' as const },
  MEETING: { code: '505', name: '会議費', category: 'expense' as const },
  ENTERTAINMENT: { code: '506', name: '交際接待費', category: 'expense' as const },
  FACTORING_FEE: { code: '507', name: '売上債権売却損', category: 'expense' as const },
  MISC_EXPENSE: { code: '508', name: '雑費', category: 'expense' as const },
} as const;

export function mapExpenseCategoryToAccount(category: string): { code: string; name: string } {
  const norm = (category || '').trim();
  if (norm.includes('交通') || norm.includes('旅費')) return STANDARD_ACCOUNTS.TRAVEL;
  if (norm.includes('通信') || norm.includes('回線') || norm.includes('サーバー')) return STANDARD_ACCOUNTS.COMMUNICATION;
  if (norm.includes('消耗品') || norm.includes('備品')) return STANDARD_ACCOUNTS.SUPPLIES;
  if (norm.includes('会議')) return STANDARD_ACCOUNTS.MEETING;
  if (norm.includes('交際') || norm.includes('飲食')) return STANDARD_ACCOUNTS.ENTERTAINMENT;
  if (norm.includes('仕入')) return STANDARD_ACCOUNTS.PURCHASES;
  return STANDARD_ACCOUNTS.MISC_EXPENSE;
}

export function generateJournalFromExpense(
  expense: ExpenseRecord,
  workspaceId: string,
  actorUid: string,
  actorName: string,
  entityKind: AccountingEntityKind = 'corporation'
): JournalEntry {
  const debitAccount = mapExpenseCategoryToAccount(expense.accountCategory);
  const creditAccount =
    expense.paymentMethod === 'cash'
      ? STANDARD_ACCOUNTS.CASH.name
      : expense.paymentMethod === 'bank_transfer'
        ? STANDARD_ACCOUNTS.BANK.name
        : STANDARD_ACCOUNTS.ACCRUED_EXPENSE.name;

  const taxCat: TaxRateCategory =
    expense.taxRateType === '8'
      ? 'reduced_8'
      : expense.taxRateType === '10' || expense.taxRateType === 'mixed'
        ? 'standard_10'
        : 'exempt';

  return {
    id: `jrnl_exp_${expense.id}`,
    workspaceId,
    entryDate: expense.issueDate,
    debitAccount: debitAccount.name,
    debitAmount: expense.totalInclTax,
    creditAccount,
    creditAmount: expense.totalInclTax,
    taxCategory: taxCat,
    taxAmount: expense.taxAmount,
    description: `[経費自動仕訳] ${expense.vendorName}: ${expense.summary || debitAccount.name}`,
    partnerName: expense.vendorName,
    voucherNumber: expense.invoiceNumber || expense.id,
    sourceExpenseId: expense.id,
    entityKind,
    createdByUid: actorUid,
    createdByName: actorName,
  };
}

export function generateJournalFromApprovalDoc(
  doc: ApprovalDocument,
  workspaceId: string,
  actorUid: string,
  actorName: string,
  entityKind: AccountingEntityKind = 'corporation'
): JournalEntry | null {
  if (doc.status !== 'approved' || !doc.amountInclTax || doc.amountInclTax <= 0) {
    return null;
  }

  const isReceivable = doc.invoiceDirection === 'receivable';

  let debitAccount = '';
  let creditAccount = '';
  let desc = '';

  if (doc.docType === 'withholding') {
    debitAccount = '仮払源泉税';
    creditAccount = STANDARD_ACCOUNTS.SALES.name;
    desc = `[源泉徴収] ${doc.issuerOrRecipient}: ${doc.title}`;
  } else if (isReceivable) {
    // 発行請求書（売掛金計上）
    debitAccount = STANDARD_ACCOUNTS.RECEIVABLE.name;
    creditAccount = STANDARD_ACCOUNTS.SALES.name;
    desc = `[売上計上] ${doc.issuerOrRecipient}: ${doc.title}`;
  } else if (doc.docType === 'receipt') {
    // 領収書（即時支払）
    debitAccount = mapExpenseCategoryToAccount(doc.department).name;
    creditAccount = STANDARD_ACCOUNTS.CASH.name;
    desc = `[領収書経費] ${doc.issuerOrRecipient}: ${doc.title}`;
  } else {
    // 受取請求書（未払金/買掛金計上）
    debitAccount = mapExpenseCategoryToAccount(doc.department).name;
    creditAccount = STANDARD_ACCOUNTS.ACCRUED_EXPENSE.name;
    desc = `[受取請求書] ${doc.issuerOrRecipient}: ${doc.title}`;
  }

  const taxCat: TaxRateCategory = doc.taxBreakdown?.reduced8
    ? 'reduced_8'
    : doc.taxBreakdown?.standard10
      ? 'standard_10'
      : 'standard_10';

  return {
    id: `jrnl_doc_${doc.id}`,
    workspaceId,
    entryDate: doc.issueDate,
    debitAccount,
    debitAmount: doc.amountInclTax,
    creditAccount,
    creditAmount: doc.amountInclTax,
    taxCategory: taxCat,
    taxAmount: doc.taxAmount || 0,
    description: desc,
    partnerName: doc.issuerOrRecipient,
    voucherNumber: doc.invoiceNumber || doc.id,
    sourceDocId: doc.id,
    entityKind,
    createdByUid: actorUid,
    createdByName: actorName,
  };
}

export interface TrialBalanceSummary {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  balanceDiff: number;
  revenueTotal: number;
  expenseTotal: number;
  netProfit: number;
}

export function calculateTrialBalance(
  entries: JournalEntry[],
  openingBalances: Record<string, number> = {}
): TrialBalanceSummary {
  const accountMap: Record<
    string,
    {
      code: string;
      category: TrialBalanceRow['category'];
      debitTotal: number;
      creditTotal: number;
    }
  > = {};

  // Initialize standard accounts
  Object.values(STANDARD_ACCOUNTS).forEach((acc) => {
    accountMap[acc.name] = {
      code: acc.code,
      category: acc.category,
      debitTotal: 0,
      creditTotal: 0,
    };
  });

  // Apply opening balances
  Object.entries(openingBalances).forEach(([name, amount]) => {
    if (accountMap[name]) {
      if (accountMap[name].category === 'asset' || accountMap[name].category === 'expense') {
        accountMap[name].debitTotal += amount;
      } else {
        accountMap[name].creditTotal += amount;
      }
    }
  });

  // Aggregate journal entries
  entries.forEach((e) => {
    if (!accountMap[e.debitAccount]) {
      accountMap[e.debitAccount] = {
        code: '901',
        category: 'expense',
        debitTotal: 0,
        creditTotal: 0,
      };
    }
    if (!accountMap[e.creditAccount]) {
      accountMap[e.creditAccount] = {
        code: '902',
        category: 'liability',
        debitTotal: 0,
        creditTotal: 0,
      };
    }

    accountMap[e.debitAccount].debitTotal += e.debitAmount || 0;
    accountMap[e.creditAccount].creditTotal += e.creditAmount || 0;
  });

  let totalDebit = 0;
  let totalCredit = 0;
  let revenueTotal = 0;
  let expenseTotal = 0;

  const rows: TrialBalanceRow[] = Object.entries(accountMap)
    .map(([name, data]) => {
      totalDebit += data.debitTotal;
      totalCredit += data.creditTotal;

      let balanceDebit = 0;
      let balanceCredit = 0;

      if (data.category === 'asset' || data.category === 'expense') {
        const diff = data.debitTotal - data.creditTotal;
        balanceDebit = Math.max(0, diff);
        balanceCredit = Math.max(0, -diff);
      } else {
        const diff = data.creditTotal - data.debitTotal;
        balanceCredit = Math.max(0, diff);
        balanceDebit = Math.max(0, -diff);
      }

      if (data.category === 'revenue') {
        revenueTotal += balanceCredit - balanceDebit;
      } else if (data.category === 'expense') {
        expenseTotal += balanceDebit - balanceCredit;
      }

      return {
        accountCode: data.code,
        accountName: name,
        category: data.category,
        debitTotal: data.debitTotal,
        creditTotal: data.creditTotal,
        balanceDebit,
        balanceCredit,
      };
    })
    .filter((r) => r.debitTotal > 0 || r.creditTotal > 0)
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode));

  const diff = Math.abs(totalDebit - totalCredit);
  const isBalanced = diff === 0;

  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced,
    balanceDiff: diff,
    revenueTotal,
    expenseTotal,
    netProfit: revenueTotal - expenseTotal,
  };
}

export interface ConsumptionTaxBreakdown {
  standard10SalesTaxable: number;
  standard10SalesTax: number;
  reduced8SalesTaxable: number;
  reduced8SalesTax: number;
  exemptSales: number;
  totalSalesTax: number;

  standard10PurchaseTaxable: number;
  standard10PurchaseTax: number;
  reduced8PurchaseTaxable: number;
  reduced8PurchaseTax: number;
  exemptPurchases: number;
  totalPurchaseTax: number;

  estimatedTaxPayable: number; // 差引納付見込額
}

export function calculateConsumptionTax(entries: JournalEntry[]): ConsumptionTaxBreakdown {
  let standard10SalesTaxable = 0;
  let standard10SalesTax = 0;
  let reduced8SalesTaxable = 0;
  let reduced8SalesTax = 0;
  let exemptSales = 0;

  let standard10PurchaseTaxable = 0;
  let standard10PurchaseTax = 0;
  let reduced8PurchaseTaxable = 0;
  let reduced8PurchaseTax = 0;
  let exemptPurchases = 0;

  entries.forEach((e) => {
    const isSales = e.creditAccount === STANDARD_ACCOUNTS.SALES.name;
    const isPurchaseOrExpense =
      e.debitAccount === STANDARD_ACCOUNTS.PURCHASES.name ||
      e.debitAccount.includes('費') ||
      e.debitAccount.includes('仕入');

    const amount = e.debitAmount || e.creditAmount || 0;
    const taxAmt = e.taxAmount || 0;

    if (isSales) {
      if (e.taxCategory === 'standard_10') {
        standard10SalesTaxable += amount;
        standard10SalesTax += taxAmt || Math.round((amount * 10) / 110);
      } else if (e.taxCategory === 'reduced_8') {
        reduced8SalesTaxable += amount;
        reduced8SalesTax += taxAmt || Math.round((amount * 8) / 108);
      } else {
        exemptSales += amount;
      }
    } else if (isPurchaseOrExpense) {
      if (e.taxCategory === 'standard_10') {
        standard10PurchaseTaxable += amount;
        standard10PurchaseTax += taxAmt || Math.round((amount * 10) / 110);
      } else if (e.taxCategory === 'reduced_8') {
        reduced8PurchaseTaxable += amount;
        reduced8PurchaseTax += taxAmt || Math.round((amount * 8) / 108);
      } else {
        exemptPurchases += amount;
      }
    }
  });

  const totalSalesTax = standard10SalesTax + reduced8SalesTax;
  const totalPurchaseTax = standard10PurchaseTax + reduced8PurchaseTax;
  const estimatedTaxPayable = Math.max(0, totalSalesTax - totalPurchaseTax);

  return {
    standard10SalesTaxable,
    standard10SalesTax,
    reduced8SalesTaxable,
    reduced8SalesTax,
    exemptSales,
    totalSalesTax,
    standard10PurchaseTaxable,
    standard10PurchaseTax,
    reduced8PurchaseTaxable,
    reduced8PurchaseTax,
    exemptPurchases,
    totalPurchaseTax,
    estimatedTaxPayable,
  };
}

export function generateAccountingCsv(entries: JournalEntry[]): string {
  const header = ['伝票ID', '取引日付', '借方科目', '借方金額', '貸方科目', '貸方金額', '税区分', '消費税額', '摘要', '取引先', '証憑番号'];
  const rows = entries.map((e) => [
    e.id,
    e.entryDate,
    e.debitAccount,
    e.debitAmount,
    e.creditAccount,
    e.creditAmount,
    e.taxCategory,
    e.taxAmount || 0,
    `"${(e.description || '').replace(/"/g, '""')}"`,
    `"${(e.partnerName || '').replace(/"/g, '""')}"`,
    e.voucherNumber || '',
  ]);

  return [header.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}
