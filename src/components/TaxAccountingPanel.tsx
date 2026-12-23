import React, { useMemo, useState } from 'react';
import { useTx } from '../i18n';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Info,
  Landmark,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type {
  AccountingEntityKind,
  ApprovalDocument,
  ExpenseRecord,
  FactoringRecord,
  FactoringStatus,
  JournalEntry,
  WorkspaceRole,
} from '../types/cloud';
import {
  calculateConsumptionTax,
  calculateTrialBalance,
  generateAccountingCsv,
  generateJournalFromApprovalDoc,
  generateJournalFromExpense,
  STANDARD_ACCOUNTS,
} from '../utils/taxAccounting';
import {
  evaluateFactoringCandidates,
  generateFactoringDepositJournal,
  generatePaytnerApplicationCsv,
  simulateFactoringFee,
} from '../utils/factoring';
import { PageHeader, StatusBadge } from './ui/AppPrimitives';

export interface TaxAccountingPanelProps {
  journalEntries: JournalEntry[];
  factoringRecords: FactoringRecord[];
  documents: ApprovalDocument[];
  expenses: ExpenseRecord[];
  workspaceId: string;
  actorUid: string;
  actorName: string;
  globalRole?: WorkspaceRole;
  workspaceRole?: WorkspaceRole;
  isLocalPreview: boolean;
  onSaveJournalEntry: (entry: JournalEntry) => Promise<void>;
  onDeleteJournalEntry: (entryId: string) => Promise<void>;
  onSaveFactoringRecord: (record: FactoringRecord) => Promise<void>;
}

export const TaxAccountingPanel: React.FC<TaxAccountingPanelProps> = ({
  journalEntries,
  factoringRecords,
  documents,
  expenses,
  workspaceId,
  actorUid,
  actorName,
  globalRole,
  workspaceRole,
  isLocalPreview,
  onSaveJournalEntry,
  onDeleteJournalEntry,
  onSaveFactoringRecord,
}) => {
  const tx = useTx();
  const [activeSubTab, setActiveSubTab] = useState<'journal' | 'trial_balance' | 'tax' | 'factoring'>('journal');
  const [entityKind, setEntityKind] = useState<AccountingEntityKind>('corporation');
  const [searchQuery, setSearchQuery] = useState('');
  const [openingBankJpy, setOpeningBankJpy] = useState(0);

  // Manual entry modal
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [debitAccount, setDebitAccount] = useState('消耗品費');
  const [debitAmount, setDebitAmount] = useState<number>(0);
  const [creditAccount, setCreditAccount] = useState('普通預金');
  const [creditAmount, setCreditAmount] = useState<number>(0);
  const [taxCategory, setTaxCategory] = useState<'standard_10' | 'reduced_8' | 'exempt' | 'non_taxable'>('standard_10');
  const [description, setDescription] = useState('');
  const [partnerName, setPartnerName] = useState('');

  // Factoring simulation fee
  const [simInvoiceAmount, setSimInvoiceAmount] = useState(300000);
  const [simFeeRate, setSimFeeRate] = useState(10);

  const canManage = isLocalPreview || globalRole === 'admin' || workspaceRole === 'admin';

  // Trial balance calculation
  const trialBalance = useMemo(
    () => calculateTrialBalance(journalEntries, { 普通預金: openingBankJpy }),
    [journalEntries, openingBankJpy]
  );

  // Consumption tax calculation
  const taxSummary = useMemo(() => calculateConsumptionTax(journalEntries), [journalEntries]);

  // Factoring candidates from issued receivable invoices
  const factoringCandidates = useMemo(
    () => evaluateFactoringCandidates(documents),
    [documents]
  );

  // Filtered journal entries
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return journalEntries;
    return journalEntries.filter(
      (e) =>
        e.description.toLowerCase().includes(q) ||
        e.debitAccount.toLowerCase().includes(q) ||
        e.creditAccount.toLowerCase().includes(q) ||
        (e.partnerName && e.partnerName.toLowerCase().includes(q)) ||
        (e.voucherNumber && e.voucherNumber.toLowerCase().includes(q))
    );
  }, [journalEntries, searchQuery]);

  // Auto-sync journals from approved expenses & invoices
  const handleAutoSyncJournals = async () => {
    let count = 0;
    // 1. From approved expenses
    for (const exp of expenses) {
      if (exp.status === 'approved' || exp.status === 'paid') {
        const existing = journalEntries.some((j) => j.sourceExpenseId === exp.id);
        if (!existing) {
          const entry = generateJournalFromExpense(exp, workspaceId, actorUid, actorName, entityKind);
          await onSaveJournalEntry(entry);
          count++;
        }
      }
    }
    // 2. From approved documents
    for (const doc of documents) {
      if (doc.status === 'approved' && doc.amountInclTax && doc.amountInclTax > 0) {
        const existing = journalEntries.some((j) => j.sourceDocId === doc.id);
        if (!existing) {
          const entry = generateJournalFromApprovalDoc(doc, workspaceId, actorUid, actorName, entityKind);
          if (entry) {
            await onSaveJournalEntry(entry);
            count++;
          }
        }
      }
    }
    alert(tx(`承認済みの書類・経費から ${count}件 の仕訳を自動生成しました。`));
  };

  const handleDownloadJournalCsv = () => {
    const csv = generateAccountingCsv(journalEntries);
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `仕訳帳_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadFactoringCsv = () => {
    const csv = generatePaytnerApplicationCsv(factoringRecords);
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `早期資金化申請リスト_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (debitAmount <= 0 || creditAmount <= 0) {
      alert(tx('金額を入力してください。'));
      return;
    }
    if (debitAmount !== creditAmount) {
      alert(tx('借方金額と貸方金額が一致していません（貸借一致が必要です）。'));
      return;
    }

    const newEntry: JournalEntry = {
      id: `jrnl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId,
      entryDate,
      debitAccount,
      debitAmount,
      creditAccount,
      creditAmount,
      taxCategory,
      taxAmount: taxCategory === 'standard_10' ? Math.round((debitAmount * 10) / 110) : taxCategory === 'reduced_8' ? Math.round((debitAmount * 8) / 108) : 0,
      description: description.trim() || '手動入力仕訳',
      partnerName: partnerName.trim() || undefined,
      entityKind,
      createdByUid: actorUid,
      createdByName: actorName,
    };

    await onSaveJournalEntry(newEntry);
    setIsEntryModalOpen(false);
    setDescription('');
    setPartnerName('');
    setDebitAmount(0);
    setCreditAmount(0);
  };

  const handleCreateFactoringRecord = async (candidate: ApprovalDocument) => {
    const sim = simulateFactoringFee(candidate.amountInclTax || 0, 10);
    const newRecord: FactoringRecord = {
      id: `fct_${candidate.id}`,
      workspaceId,
      sourceInvoiceId: candidate.id,
      invoiceNumber: candidate.invoiceNumber || candidate.id,
      clientName: candidate.issuerOrRecipient,
      issueDate: candidate.issueDate,
      dueDate: candidate.dueDate || candidate.issueDate,
      invoiceAmount: candidate.amountInclTax || 0,
      estimatedFeeRatePercent: sim.feeRatePercent,
      estimatedFeeAmount: sim.feeAmount,
      estimatedDepositAmount: sim.depositAmount,
      status: 'preparing',
      updatedByUid: actorUid,
      updatedByName: actorName,
    };

    await onSaveFactoringRecord(newRecord);
    alert(`「${candidate.issuerOrRecipient}${tx('」の請求書を早期資金化の申請準備リストに追加しました。')}`);
  };

  const handleMarkFactoringDeposited = async (record: FactoringRecord) => {
    if (!confirm(`「${record.clientName}${tx('」のファクタリング入金（¥')}${record.estimatedDepositAmount.toLocaleString()}${tx('）を確認し、売掛金を消し込みますか？')}`)) {
      return;
    }

    const updated: FactoringRecord = {
      ...record,
      status: 'deposited',
      depositedAt: new Date().toISOString(),
      actualDepositAmount: record.estimatedDepositAmount,
      actualFeeAmount: record.estimatedFeeAmount,
      isJournalCreated: true,
      updatedByUid: actorUid,
      updatedByName: actorName,
    };
    await onSaveFactoringRecord(updated);

    // Auto generate offset journal entry
    const jrnl = generateFactoringDepositJournal(updated, actorUid, actorName);
    await onSaveJournalEntry(jrnl);
    alert(tx('入金済みに更新し、売掛金消込仕訳（普通預金・売上債権売却損 / 売掛金）を自動作成しました。'));
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={tx("会計・税務支援 & 早期資金化")}
        title={tx("決算・確定申告作成支援")}
        description={tx("複式簿記の仕訳帳、試算表、損益計算書、消費税集計、売掛債権の早期資金化試算を支援します。")}
        badges={
          <>
            <StatusBadge tone="slate" label={tx("無料・複式簿記")} />
            <StatusBadge tone="blue" label={tx(entityKind === 'corporation' ? '法人向け' : '個人事業主向け')} />
            {trialBalance.isBalanced ? (
              <StatusBadge tone="green" label={tx("貸借一致 ✓")} />
            ) : (
              <StatusBadge tone="red" label={tx(`貸借差額 ¥${trialBalance.balanceDiff.toLocaleString()}`)} />
            )}
          </>
        }
        primaryAction={
          <button
            type="button"
            onClick={handleAutoSyncJournals}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg bg-slate-900 hover:border-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Calculator className="w-4 h-4 text-emerald-400" />
{tx("承認書類から仕訳自動生成")}
</button>
        }
      />

      {/* Critical Legal & Safety Notice */}
      <div className="p-3 bg-amber-50/90 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-bold">{tx("安心・無料運用の厳守事項")}</p>
          <p className="text-amber-900 leading-relaxed">
{tx("※ 本機能は決算・確定申告の")}<strong>{tx("下書き計算および書類作成支援専用")}</strong>{tx("です。e-Tax自動送信は行いません（マイナンバー・電子署名・税理士確認が必要なため）。有料会計ソフトへの課金やAPI契約は一切不要です。")}
</p>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'journal'}
            onClick={() => setActiveSubTab('journal')}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSubTab === 'journal' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{tx(`仕訳帳 (${journalEntries.length})`)}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'trial_balance'}
            onClick={() => setActiveSubTab('trial_balance')}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSubTab === 'trial_balance' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{tx("試算表・決算書")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'tax'}
            onClick={() => setActiveSubTab('tax')}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSubTab === 'tax' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{tx("消費税集計 (8%/10%)")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'factoring'}
            onClick={() => setActiveSubTab('factoring')}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSubTab === 'factoring' ? 'bg-slate-900 text-white border-emerald-400' : 'bg-slate-100 text-slate-700 border-transparent hover:border-emerald-500'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 text-indigo-400" />
            <span>{tx("早期資金化（試算・準備）")}</span>
          </button>
        </div>

        {/* Entity Switcher */}
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <span className="text-[11px] font-semibold text-slate-600">{tx("事業形態:")}</span>
          <select
            value={entityKind}
            onChange={(e) => setEntityKind(e.target.value as AccountingEntityKind)}
            className="min-h-[32px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
          >
            <option value="corporation">{tx("法人（決算書・貸借対照表）")}</option>
            <option value="sole_proprietor">{tx("個人事業主（青色申告・収支内訳書）")}</option>
          </select>
        </div>
      </div>

      {/* SUBTAB 1: 仕訳帳 (Journal) */}
      {activeSubTab === 'journal' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3 border border-slate-200 rounded-xl">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tx("科目・摘要・取引先で検索")}
                className="w-full min-h-[36px] pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(true)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-emerald-500 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tx("手動仕訳入力")}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJournalCsv}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-emerald-500 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tx("仕訳CSV出力")}</span>
              </button>
            </div>
          </div>

          {/* Journal Entries Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            {filteredEntries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
{tx("仕訳データはまだありません。「承認書類から仕訳自動生成」を押すか、手動入力してください。")}
</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">{tx("日付")}</th>
                      <th className="py-2.5 px-3">{tx("借方科目 / 金額")}</th>
                      <th className="py-2.5 px-3">{tx("貸方科目 / 金額")}</th>
                      <th className="py-2.5 px-3">{tx("税区分")}</th>
                      <th className="py-2.5 px-3">{tx("摘要 / 取引先")}</th>
                      {canManage && <th className="py-2.5 px-3 text-right">{tx("操作")}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEntries.map((e) => (
                      <tr key={e.id} className="border border-transparent hover:border-emerald-500">
                        <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">{e.entryDate}</td>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-slate-900">{e.debitAccount}</span>
                          <span className="block font-mono text-slate-700">¥{e.debitAmount.toLocaleString()}</span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-slate-900">{e.creditAccount}</span>
                          <span className="block font-mono text-slate-700">¥{e.creditAmount.toLocaleString()}</span>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-700">
                            {tx(e.taxCategory === 'standard_10' ? '課税10%' : e.taxCategory === 'reduced_8' ? '軽減8%' : '非課税/免税')}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="block font-medium text-slate-900">{e.description}</span>
                          {e.partnerName && <span className="text-[10px] text-slate-500">{tx("取引先:")} {e.partnerName}</span>}
                        </td>
                        {canManage && (
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(tx('この仕訳を削除しますか？'))) {
                                  void onDeleteJournalEntry(e.id);
                                }
                              }}
                              className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                            >
{tx("削除")}
</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: 試算表・決算書 (Trial Balance, P&L, B/S) */}
      {activeSubTab === 'trial_balance' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 block">{tx("総売上高（収益）")}</span>
              <span className="text-lg font-bold font-mono text-emerald-700">
                ¥{trialBalance.revenueTotal.toLocaleString()}
              </span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 block">{tx("総費用（経費・仕入）")}</span>
              <span className="text-lg font-bold font-mono text-rose-700">
                ¥{trialBalance.expenseTotal.toLocaleString()}
              </span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 block">{tx("当期純利益（損益）")}</span>
              <span className={`text-lg font-bold font-mono ${trialBalance.netProfit >= 0 ? 'text-indigo-700' : 'text-rose-700'}`}>
                ¥{trialBalance.netProfit.toLocaleString()}
              </span>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 block">{tx("貸借検証ステータス")}</span>
              <span className="text-sm font-bold flex items-center gap-1 mt-1">
                {trialBalance.isBalanced ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">{tx("貸借完全一致")}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span className="text-rose-700">{tx("差額あり")}</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Trial Balance Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">{tx("合計残高試算表 (Trial Balance)")}</h4>
              <span className="text-[11px] text-slate-500 font-mono">
                {tx(`借方合計: ¥${trialBalance.totalDebit.toLocaleString()} / 貸方合計: ¥${trialBalance.totalCredit.toLocaleString()}`)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2 px-3">{tx("コード")}</th>
                    <th className="py-2 px-3">{tx("勘定科目名")}</th>
                    <th className="py-2 px-3">{tx("分類")}</th>
                    <th className="py-2 px-3 text-right">{tx("借方合計")}</th>
                    <th className="py-2 px-3 text-right">{tx("貸方合計")}</th>
                    <th className="py-2 px-3 text-right">{tx("借方残高")}</th>
                    <th className="py-2 px-3 text-right">{tx("貸方残高")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {trialBalance.rows.map((r) => (
                    <tr key={r.accountCode} className="border border-transparent hover:border-emerald-500">
                      <td className="py-2 px-3 text-slate-500">{r.accountCode}</td>
                      <td className="py-2 px-3 font-bold font-sans text-slate-900">{r.accountName}</td>
                      <td className="py-2 px-3 font-sans text-slate-600 text-[11px]">{r.category}</td>
                      <td className="py-2 px-3 text-right">¥{r.debitTotal.toLocaleString()}</td>
                      <td className="py-2 px-3 text-right">¥{r.creditTotal.toLocaleString()}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-800">
                        {r.balanceDebit > 0 ? `¥${r.balanceDebit.toLocaleString()}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-800">
                        {r.balanceCredit > 0 ? `¥${r.balanceCredit.toLocaleString()}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: 消費税集計 (Consumption Tax) */}
      {activeSubTab === 'tax' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-emerald-600" />
{tx("課税売上（預かり消費税）")}
</h4>
              <div className="space-y-1 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("標準10%対象額:")}</span>
                  <span className="font-bold">¥{taxSummary.standard10SalesTaxable.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("標準10%税額:")}</span>
                  <span className="font-bold text-emerald-700">¥{taxSummary.standard10SalesTax.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("軽減8%対象額:")}</span>
                  <span className="font-bold">¥{taxSummary.reduced8SalesTaxable.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("軽減8%税額:")}</span>
                  <span className="font-bold text-emerald-700">¥{taxSummary.reduced8SalesTax.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between font-bold">
                  <span>{tx("預かり税額計:")}</span>
                  <span className="text-emerald-800">¥{taxSummary.totalSalesTax.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-rose-600" />
{tx("課税仕入・経費（支払消費税）")}
</h4>
              <div className="space-y-1 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("標準10%仕入額:")}</span>
                  <span className="font-bold">¥{taxSummary.standard10PurchaseTaxable.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("標準10%控除税額:")}</span>
                  <span className="font-bold text-rose-700">¥{taxSummary.standard10PurchaseTax.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("軽減8%仕入額:")}</span>
                  <span className="font-bold">¥{taxSummary.reduced8PurchaseTaxable.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{tx("軽減8%控除税額:")}</span>
                  <span className="font-bold text-rose-700">¥{taxSummary.reduced8PurchaseTax.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between font-bold">
                  <span>{tx("支払控除税額計:")}</span>
                  <span className="text-rose-800">¥{taxSummary.totalPurchaseTax.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 text-white p-4 rounded-xl space-y-2 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4" />
{tx("差引納付見込税額")}
</h4>
                <p className="text-[11px] text-slate-300 mt-1">
{tx("預かり税額から仕入控除税額を差し引いた、消費税の概算納付額です。")}
</p>
              </div>
              <div className="pt-3 border-t border-slate-800 text-right">
                <span className="text-2xl font-bold font-mono text-white block">
                  ¥{taxSummary.estimatedTaxPayable.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400">{tx("※本則課税での概算試算")}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: 早期資金化ハブ（試算・申請準備） */}
      {activeSubTab === 'factoring' && (
        <div className="space-y-4">
          {/* Overview & Factoring Prep Information */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-sm font-bold text-slate-900">{tx("売掛債権 早期資金化シミュレーション・申請準備")}</h4>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
{tx("承認済みの売掛請求書をもとに手数料試算と申請用CSV整理を行い、入金後の消込仕訳を支援します。")}
</p>
              </div>
              <a
                href="https://paytner.co.jp/factoring"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3.5 rounded-lg bg-indigo-600 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
              >
                <span>{tx("外部サービス公式WEBを確認")}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Official route compliance banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900 block">{tx("① アプリ内試算＋本人申込")}</span>
                <span className="text-[11px] text-slate-600">{tx("自動申込や代理ログインは行わず、本アプリでの試算・CSV整理後に本人が公式ページから手続きします。")}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900 block">{tx("② アプリ利用料ゼロ")}</span>
                <span className="text-[11px] text-slate-600">{tx("本アプリ内での課金・追加利用料は発生しません。")}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900 block">{tx("③ 消込仕訳サポート")}</span>
                <span className="text-[11px] text-slate-600">{tx("入金後は売掛金と売上債権売却損の消込仕訳をワンクリックで生成し、二重計上を防ぎます。")}</span>
              </div>
            </div>
          </div>

          {/* Fee Simulation Calculator */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-indigo-600" />
{tx("手取額・手数料シミュレーター")}
</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("請求書金額 (円)")}</label>
                <input
                  type="number"
                  value={simInvoiceAmount}
                  onChange={(e) => setSimInvoiceAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("想定手数料率 (%)")}</label>
                <input
                  type="number"
                  value={simFeeRate}
                  onChange={(e) => setSimFeeRate(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 10)))}
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono flex flex-col justify-center">
                <div className="flex justify-between">
                  <span className="text-slate-600 font-sans">{tx("想定手数料:")}</span>
                  <span className="text-rose-700 font-bold">
                    ¥{Math.round(simInvoiceAmount * (simFeeRate / 100)).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between pt-1 font-bold text-indigo-900">
                  <span className="font-sans">{tx("想定手取額:")}</span>
                  <span>¥{Math.max(0, simInvoiceAmount - Math.round(simInvoiceAmount * (simFeeRate / 100))).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Eligible Candidate Invoices */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs space-y-2">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs font-bold text-slate-900">{tx("早期資金化の候補請求書（発行済み売掛金）")}</h4>
              </div>
              <button
                type="button"
                onClick={handleDownloadFactoringCsv}
                className="min-h-[32px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:border-emerald-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tx("申請用CSV出力")}</span>
              </button>
            </div>

            {factoringCandidates.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
{tx("発行済みの請求書（売掛債権）はまだありません。「書類添付・承認」タブから発行請求書を登録・承認してください。")}
</div>
            ) : (
              <div className="overflow-x-auto p-2">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-2 px-3">{tx("取引先（売掛先）")}</th>
                      <th className="py-2 px-3">{tx("請求件名")}</th>
                      <th className="py-2 px-3 text-right">{tx("請求金額")}</th>
                      <th className="py-2 px-3">{tx("支払期日")}</th>
                      <th className="py-2 px-3">{tx("期日までの日数")}</th>
                      <th className="py-2 px-3">{tx("適格性判定")}</th>
                      <th className="py-2 px-3 text-right">{tx("アクション")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {factoringCandidates.map((c) => (
                      <tr key={c.doc.id} className="border border-transparent hover:border-emerald-500">
                        <td className="py-2 px-3 font-bold text-slate-900">{c.doc.issuerOrRecipient}</td>
                        <td className="py-2 px-3 text-slate-700">{c.doc.title}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          ¥{(c.doc.amountInclTax || 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">{c.doc.dueDate || '—'}</td>
                        <td className="py-2 px-3 font-mono">
                          {c.daysUntilDue >= 0 ? (
                            <span className="text-emerald-700 font-bold">{tx(`あと${c.daysUntilDue}日`)}</span>
                          ) : (
                            <span className="text-rose-700 font-bold">{tx("超過")}</span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {c.isEligible ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
{tx("申請準備可能")}
</span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-medium" title={tx(c.ineligibilityReason)}>
                              {tx(c.ineligibilityReason)}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {c.isEligible && (
                            <button
                              type="button"
                              onClick={() => void handleCreateFactoringRecord(c.doc)}
                              className="px-2.5 py-1 rounded bg-slate-900 hover:border-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                            >
{tx("申請準備へ")}
</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Registered Factoring Records Status */}
          {factoringRecords.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs space-y-2">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900">{tx("申請追跡・入金消込ステータス")}</h4>
              </div>
              <div className="overflow-x-auto p-2">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-2 px-3">{tx("取引先")}</th>
                      <th className="py-2 px-3 text-right">{tx("請求額")}</th>
                      <th className="py-2 px-3 text-right">{tx("想定手数料")}</th>
                      <th className="py-2 px-3 text-right">{tx("想定手取額")}</th>
                      <th className="py-2 px-3">{tx("ステータス")}</th>
                      <th className="py-2 px-3 text-right">{tx("操作")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {factoringRecords.map((r) => (
                      <tr key={r.id} className="border border-transparent hover:border-emerald-500">
                        <td className="py-2 px-3 font-bold text-slate-900">{r.clientName}</td>
                        <td className="py-2 px-3 text-right font-mono">¥{r.invoiceAmount.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right font-mono text-rose-700">¥{r.estimatedFeeAmount.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700 font-bold">
                          ¥{r.estimatedDepositAmount.toLocaleString()}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              r.status === 'deposited'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'preparing'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {r.status === 'deposited' ? tx('入金・消込済') : r.status === 'preparing' ? tx('準備中') : r.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {r.status !== 'deposited' && canManage && (
                            <button
                              type="button"
                              onClick={() => void handleMarkFactoringDeposited(r)}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:border-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                            >
{tx("入金済・仕訳消込")}
</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Entry Modal */}
      {isEntryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <form
            onSubmit={handleSaveManualEntry}
            className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3 shadow-xl border border-slate-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-900">{tx("手動仕訳入力（複式簿記）")}</h4>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("取引日付")}</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("借方科目")}</label>
                <select
                  value={debitAccount}
                  onChange={(e) => setDebitAccount(e.target.value)}
                  className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 text-xs"
                >
                  {Object.values(STANDARD_ACCOUNTS).map((a) => (
                    <option key={a.code} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("借方金額")}</label>
                <input
                  type="number"
                  value={debitAmount || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10) || 0;
                    setDebitAmount(val);
                    setCreditAmount(val); // default match
                  }}
                  required
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("貸方科目")}</label>
                <select
                  value={creditAccount}
                  onChange={(e) => setCreditAccount(e.target.value)}
                  className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 text-xs"
                >
                  {Object.values(STANDARD_ACCOUNTS).map((a) => (
                    <option key={a.code} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("貸方金額")}</label>
                <input
                  type="number"
                  value={creditAmount || ''}
                  onChange={(e) => setCreditAmount(parseInt(e.target.value, 10) || 0)}
                  required
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("税区分")}</label>
              <select
                value={taxCategory}
                onChange={(e) => setTaxCategory(e.target.value as any)}
                className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 text-xs"
              >
                <option value="standard_10">{tx("標準税率 10%")}</option>
                <option value="reduced_8">{tx("軽減税率 8%")}</option>
                <option value="exempt">{tx("非課税 / 免税")}</option>
                <option value="non_taxable">{tx("対象外")}</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("摘要")}</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={tx("取引内容・目的を入力")}
                required
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">{tx("取引先名 (任意)")}</label>
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder={tx("取引先名")}
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs text-slate-700 cursor-pointer"
              >
{tx("キャンセル")}
</button>
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer hover:border-emerald-500"
              >
{tx("仕訳を保存")}
</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
