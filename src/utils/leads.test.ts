import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeadsCsv,
  computeLeadPipelineMetrics,
  computeMonthlySalesProgress,
  INITIAL_MEDICAL_WELFARE_LEADS,
  MONTHLY_SALES_TARGET_JPY,
  MONTHLY_SALES_TARGET_LABEL,
  sanitizeWebLeadForFirestore,
} from './leads';

test('INITIAL_MEDICAL_WELFARE_LEADS focuses on 5 medical & welfare targets without websites (1 waiting for President Go)', () => {
  assert.equal(INITIAL_MEDICAL_WELFARE_LEADS.length, 5);
  const metrics = computeLeadPipelineMetrics(INITIAL_MEDICAL_WELFARE_LEADS);
  assert.equal(metrics.noWebsiteTargetCount, 5);
  assert.equal(metrics.presidentGoCount, 1);
  assert.equal(metrics.activePipelineJpy, 1530000);
  assert.equal(metrics.wonRevenueJpy, 550000);
  assert.equal(metrics.winRatePercent, 100);
});

test('computeLeadPipelineMetrics counts website 未存在 targets accurately without false-positives on existing websites', () => {
  const metrics = computeLeadPipelineMetrics([
    {
      id: 'lead_t1',
      projectName: '公式サイト構築（未存在）',
      clientName: 'テスト医療法人',
      channel: 'direct_sales',
      budgetJpy: 200000,
      status: 'new_lead',
      assigneeId: 'jenny',
      notes: '公式情報なし',
    },
    {
      id: 'lead_t2',
      projectName: '既存サイト保守',
      clientName: 'テスト事業所',
      channel: 'referral',
      budgetJpy: 100000,
      status: 'hearing',
      assigneeId: 'reed-mow',
      notes: '既存websiteあり・URLリニューアル',
    },
  ]);
  assert.equal(metrics.noWebsiteTargetCount, 1);
});

test('sanitizeWebLeadForFirestore enforces blueprint bounds and safe defaults', () => {
  const clean = sanitizeWebLeadForFirestore(
    {
      id: 'bad id with spaces!',
      projectName: '   ',
      clientName: '医療法人テスト',
      channel: 'fukuoka_web',
      budgetJpy: 999_999_999,
      status: 'president_go',
      assigneeId: 'invalid id!',
      notes: 'website 未存在',
    },
    'uid_123'
  );
  assert.match(clean.id, /^lead_\d+$/);
  assert.equal(clean.projectName, '新規Web制作案件');
  assert.equal(clean.clientName, '医療法人テスト');
  assert.equal(clean.budgetJpy, 100_000_000);
  assert.equal(clean.assigneeId, 'reed-mow');
  assert.equal(clean.updatedBy, 'uid_123');
});

test('buildLeadsCsv neutralizes CSV formula injection and escapes commas/quotes', () => {
  const csv = buildLeadsCsv([
    {
      id: 'lead_x',
      projectName: 'LP, "医療" 新規構築',
      clientName: '=HYPERLINK("http://evil")',
      channel: 'fukuoka_web',
      budgetJpy: 300000,
      status: 'new_lead',
      assigneeId: 'jenny',
      notes: 'website 未存在',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`));
  assert.ok(csv.includes(`"LP, ""医療"" 新規構築"`));
});

test('computeMonthlySalesProgress calculates achievement and remaining based on 200,000 JPY target', () => {
  assert.equal(MONTHLY_SALES_TARGET_JPY, 200000);
  assert.equal(MONTHLY_SALES_TARGET_LABEL, '毎月の売上目標：20万円');
  assert.deepEqual(computeMonthlySalesProgress(0), {
    targetJpy: 200000,
    actualJpy: 0,
    remainingJpy: 200000,
    achievementPct: 0,
  });
  assert.deepEqual(computeMonthlySalesProgress(50000), {
    targetJpy: 200000,
    actualJpy: 50000,
    remainingJpy: 150000,
    achievementPct: 25,
  });
  assert.deepEqual(computeMonthlySalesProgress(250000), {
    targetJpy: 200000,
    actualJpy: 250000,
    remainingJpy: 0,
    achievementPct: 125,
  });
});
