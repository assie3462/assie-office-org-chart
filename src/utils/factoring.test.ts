import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateFactoringCandidates,
  simulateFactoringFee,
  generatePaytnerApplicationCsv,
  generateFactoringDepositJournal,
} from './factoring';
import type { ApprovalDocument, FactoringRecord } from '../types/cloud';

describe('Factoring Utilities', () => {
  test('evaluates eligible and ineligible receivable invoices', () => {
    const docs: ApprovalDocument[] = [
      {
        id: 'doc1',
        workspaceId: 'ws1',
        docType: 'invoice',
        invoiceDirection: 'receivable',
        title: '4月度保守費用請求書',
        issuerOrRecipient: 'クライアントA',
        issueDate: '2026-04-01',
        dueDate: '2026-04-30',
        amountInclTax: 330000,
        department: '開発部',
        project: 'Web制作',
        priority: 'normal',
        status: 'approved',
        summary: '月額保守',
        applicantUid: 'u1',
        applicantName: 'User',
        approverUid: 'a1',
        approverName: 'Manager',
        attachments: [
          {
            id: 'att1',
            fileName: 'invoice.pdf',
            mimeType: 'image/jpeg',
            originalSizeBytes: 1000,
            compressedSizeBytes: 800,
            chunkCount: 1,
            sha256Hash: 'hash1',
            width: 1200,
            height: 1600,
          },
        ],
        history: [],
      },
      {
        id: 'doc2',
        workspaceId: 'ws1',
        docType: 'invoice',
        invoiceDirection: 'receivable',
        title: '未承認請求書',
        issuerOrRecipient: 'クライアントB',
        issueDate: '2026-04-01',
        dueDate: '2026-04-30',
        amountInclTax: 100000,
        department: '開発部',
        project: 'Web制作',
        priority: 'normal',
        status: 'submitted', // not approved yet
        summary: '下書き',
        applicantUid: 'u1',
        applicantName: 'User',
        approverUid: 'a1',
        approverName: 'Manager',
        attachments: [],
        history: [],
      },
    ];

    const candidates = evaluateFactoringCandidates(docs, '2026-04-10');
    assert.strictEqual(candidates.length, 2);
    assert.strictEqual(candidates[0].isEligible, true);
    assert.strictEqual(candidates[0].daysUntilDue, 20);
    assert.strictEqual(candidates[1].isEligible, false);
    assert.ok(candidates[1].ineligibilityReason?.includes('社内承認'));
  });

  test('simulates 10% fee calculation accurately', () => {
    const sim = simulateFactoringFee(300000, 10);
    assert.strictEqual(sim.feeAmount, 30000);
    assert.strictEqual(sim.depositAmount, 270000);
    assert.strictEqual(sim.feeRatePercent, 10);
  });

  test('generates deposit journal for factored invoice', () => {
    const record: FactoringRecord = {
      id: 'fct1',
      workspaceId: 'ws1',
      sourceInvoiceId: 'doc1',
      invoiceNumber: 'INV-2026-001',
      clientName: 'クライアントA',
      issueDate: '2026-04-01',
      dueDate: '2026-04-30',
      invoiceAmount: 300000,
      estimatedFeeRatePercent: 10,
      estimatedFeeAmount: 30000,
      estimatedDepositAmount: 270000,
      status: 'deposited',
      updatedByUid: 'u1',
      updatedByName: 'Admin',
    };

    const jrnl = generateFactoringDepositJournal(record, 'u1', 'Admin', '2026-04-15');
    assert.strictEqual(jrnl.debitAccount, '普通預金');
    assert.strictEqual(jrnl.debitAmount, 270000);
    assert.strictEqual(jrnl.creditAccount, '売掛金');
    assert.strictEqual(jrnl.creditAmount, 300000);
  });
});
