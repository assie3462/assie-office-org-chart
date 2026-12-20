import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MONEY_USE_CATEGORIES,
  buildMoneyUseCsv,
  computeMoneyUseTotals,
  createMoneyUseEntry,
  formatSenYen,
  parseMoneyUseEntries,
  parseYenToSen,
  senToInputValue,
  validateMoneyUseInput,
  type MoneyUseEntry,
} from './moneyUse';

function entry(overrides: Partial<MoneyUseEntry> = {}): MoneyUseEntry {
  return {
    id: 'mu_test',
    purpose: 'API利用',
    category: 'AI/API利用料',
    date: '2026-12-20',
    payee: 'OpenAI',
    memo: '',
    amountSen: 37,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

test('生活費カテゴリは含まれない', () => {
  assert.equal((MONEY_USE_CATEGORIES as readonly string[]).includes('生活費'), false);
  assert.deepEqual([...MONEY_USE_CATEGORIES], [
    'AI/API利用料',
    'サーバー',
    'ドメイン',
    'ツール',
    '制作',
    '営業',
    '通信',
    'その他',
  ]);
});

test('0.01円単位で金額を解析・表示できる', () => {
  assert.equal(parseYenToSen('0.37'), 37);
  assert.equal(parseYenToSen('0.01'), 1);
  assert.equal(parseYenToSen('1,234.5'), 123450);
  assert.equal(parseYenToSen('¥1200円'), 120000);
  assert.equal(parseYenToSen('0.001'), null);
  assert.equal(parseYenToSen('-5'), null);
  assert.equal(parseYenToSen(''), null);
  assert.equal(formatSenYen(37), '0.37円');
  assert.equal(formatSenYen(123450), '1,234.50円');
  assert.equal(senToInputValue(37), '0.37');
});

test('入力検証: 使い道・カテゴリ・日付・金額', () => {
  const ok = {
    purpose: 'サーバー代',
    category: 'サーバー',
    date: '2026-12-20',
    payee: '',
    memo: '',
    amountText: '0.37',
  };
  assert.deepEqual(validateMoneyUseInput(ok), []);
  assert.ok(validateMoneyUseInput({ ...ok, purpose: ' ' }).length > 0);
  assert.ok(validateMoneyUseInput({ ...ok, category: '生活費' }).length > 0);
  assert.ok(validateMoneyUseInput({ ...ok, amountText: '0' }).length > 0);
  assert.ok(validateMoneyUseInput({ ...ok, amountText: '1.234' }).length > 0);
  const created = createMoneyUseEntry(ok, '2026-12-20T00:00:00.000Z');
  assert.equal(created?.amountSen, 37);
});

test('カテゴリ別・月別・1円未満の合計', () => {
  const totals = computeMoneyUseTotals([
    entry({ id: 'a', amountSen: 37, date: '2026-12-01' }),
    entry({ id: 'b', amountSen: 63, date: '2026-12-15', category: 'ドメイン' }),
    entry({ id: 'c', amountSen: 100050, date: '2026-11-30', category: 'サーバー' }),
  ]);
  assert.equal(totals.totalSen, 100150);
  assert.equal(totals.subYenCount, 2);
  assert.equal(totals.subYenTotalSen, 100);
  assert.equal(totals.fractionTotalSen, 37 + 63 + 50);
  assert.equal(totals.byCategory.find((r) => r.category === 'AI/API利用料')?.totalSen, 37);
  assert.equal(totals.byCategory.find((r) => r.category === '通信')?.totalSen, 0);
  assert.deepEqual(
    totals.byMonth.map((r) => [r.month, r.totalSen, r.subYenTotalSen]),
    [
      ['2026-12', 100, 100],
      ['2026-11', 100050, 0],
    ]
  );
});

test('保存データの読み戻しは不正行を捨てて互換を保つ', () => {
  const restored = parseMoneyUseEntries(
    JSON.stringify([
      entry({ id: 'ok', amountSen: 37 }),
      { id: 'bad-amount', purpose: 'x', date: '2026-12-20', amountSen: 0 },
      { id: 'bad-date', purpose: 'x', date: 'not-a-date', amountSen: 100 },
      { id: 'legacy', purpose: '旧形式', date: '2026-12-19', amountYen: 0.37, category: '生活費' },
      'garbage',
    ])
  );
  assert.deepEqual(
    restored.map((e) => e.id),
    ['ok', 'legacy']
  );
  assert.equal(restored[1].amountSen, 37);
  assert.equal(restored[1].category, 'その他');
  assert.deepEqual(parseMoneyUseEntries('not json'), []);
  assert.deepEqual(parseMoneyUseEntries(null), []);
});

test('CSVに小数2桁の金額が出る', () => {
  const csv = buildMoneyUseCsv([entry({ amountSen: 37 })]);
  assert.ok(csv.includes('"0.37"'));
  assert.ok(csv.includes('使い道（目的）'));
});
