import type { ApprovalDocument, FactoringRecord, JournalEntry } from '../types/cloud';

export function simulateFactoringFee(invoiceAmount: number, feeRatePercent: number) {
  const amount = Math.max(0, Number(invoiceAmount) || 0);
  const rate = Math.min(100, Math.max(0, Number(feeRatePercent) || 0));
  const feeAmount = Math.round(amount * rate / 100);
  return { invoiceAmount: amount, feeRatePercent: rate, feeAmount, depositAmount: Math.max(0, amount - feeAmount) };
}

export function evaluateFactoringCandidates(documents: ApprovalDocument[], todayIso = new Date().toISOString().slice(0, 10)) {
  return documents
    .filter(doc => doc.docType === 'invoice' && doc.invoiceDirection !== 'payable' && doc.status !== 'rejected' && doc.status !== 'cancelled' && (doc.amountInclTax || 0) > 0)
    .map(doc => {
      const dueDate = doc.dueDate || doc.issueDate;
      const daysUntilDue = Math.ceil((new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${todayIso}T00:00:00`).getTime()) / 86400000);
      const isEligible = Boolean(doc.status === 'approved' && dueDate && daysUntilDue >= 0 && !doc.linkedExpenseId);
      return {
        doc,
        daysUntilDue,
        isEligible,
        ineligibilityReason: doc.status !== 'approved' ? '社内承認待ち' : !dueDate ? '支払期日未設定' : daysUntilDue < 0 ? '支払期日超過' : doc.linkedExpenseId ? '経費連携済み' : '',
      };
    });
}

export function generatePaytnerApplicationCsv(records: FactoringRecord[]): string {
  const header = ['請求書番号', '取引先', '発行日', '支払期日', '請求金額', '手数料率(%)', '手数料', '入金予定額', 'ステータス'];
  const rows = records.map(r => [r.invoiceNumber, r.clientName, r.issueDate, r.dueDate, r.invoiceAmount, r.estimatedFeeRatePercent, r.estimatedFeeAmount, r.estimatedDepositAmount, r.status]);
  return [header, ...rows].map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
}

export function generateFactoringDepositJournal(
  record: FactoringRecord,
  actorUid: string,
  actorName: string,
  entryDate?: string
): JournalEntry {
  const deposit = record.actualDepositAmount ?? record.estimatedDepositAmount;
  const fee = record.actualFeeAmount ?? record.estimatedFeeAmount;
  return {
    id: `jrnl_factoring_${record.id}`,
    workspaceId: record.workspaceId,
    entryDate: entryDate || record.depositedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    debitAccount: '普通預金',
    debitAmount: deposit,
    creditAccount: '売掛金',
    creditAmount: record.invoiceAmount,
    taxCategory: 'non_taxable',
    taxAmount: 0,
    description: `ファクタリング入金・売上債権売却損 ${fee.toLocaleString()}円`,
    partnerName: record.clientName,
    sourceDocId: record.sourceInvoiceId,
    entityKind: 'corporation',
    createdByUid: actorUid,
    createdByName: actorName,
  };
}
