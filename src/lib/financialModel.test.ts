import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonthsToIso,
  calculateHireMonthlyCost,
  formatCurrency,
  formatProjectionCsv,
  runFinancialSimulation,
  SCENARIO_PRESETS,
  type FinancialInputs,
} from './financialModel';

function makeBaseInputs(overrides: Partial<FinancialInputs> = {}): FinancialInputs {
  return {
    startingCash: 600_000,
    startingMrr: 10_000,
    monthlyMrrGrowthRate: 0,
    monthlyChurnRate: 0,
    grossMarginPercent: 100,
    baseTeamCount: 2,
    baseMonthlyPayroll: 40_000,
    baseMonthlyOpex: 20_000,
    payrollBurdenPercent: 0,
    arpa: 500,
    cac: 1_000,
    horizonMonths: 24,
    startDateIso: '2026-12',
    plannedHires: [],
    ...overrides,
  };
}

test('zero growth and zero churn produces exact constant burn and zero-cash runway', () => {
  // Expenses = 40k + 20k = 60k, Gross Profit = 10k -> Net Burn = 50k/mo -> 600k / 50k = 12.0 mos
  const result = runFinancialSimulation(makeBaseInputs());
  assert.equal(result.runway.initialNetBurn, 50_000);
  assert.equal(result.runway.runwayMonths, 12);
  assert.equal(result.runway.zeroCashMonthIndex, 12);
  assert.equal(result.runway.zeroCashDateLabel, 'Nov 2027');
  assert.equal(result.runway.breakEvenMonthIndex, null);
  assert.equal(result.months[11].endingCash, 0);
});

test('fractional runway interpolates exact month exhaustion', () => {
  // 525k cash with 50k monthly burn -> 10.5 months (hits zero during Month 11)
  const result = runFinancialSimulation(makeBaseInputs({ startingCash: 525_000 }));
  assert.equal(result.runway.runwayMonths, 10.5);
  assert.equal(result.runway.zeroCashMonthIndex, 11);
  assert.equal(result.runway.zeroCashDateLabel, 'Oct 2027');
});

test('planned hire increases payroll only from startMonth onward and respects burden %', () => {
  const hireCost = calculateHireMonthlyCost(120_000, 20); // (120k * 1.2) / 12 = 12,000/mo
  assert.equal(hireCost, 12_000);

  const result = runFinancialSimulation(
    makeBaseInputs({
      payrollBurdenPercent: 20,
      plannedHires: [
        {
          id: 'h1',
          role: 'Engineer',
          department: 'Engineering',
          startMonth: 4,
          annualSalary: 120_000,
          enabled: true,
        },
        {
          id: 'h2',
          role: 'Disabled Role',
          department: 'Product',
          startMonth: 1,
          annualSalary: 150_000,
          enabled: false,
        },
      ],
    })
  );

  // Months 1..3 have base headcount 2 and 0 planned payroll
  assert.equal(result.months[2].headcount, 2);
  assert.equal(result.months[2].plannedHiresPayroll, 0);
  assert.equal(result.months[2].newHiresCount, 0);

  // Month 4 adds 1 hire and +12,000/mo payroll
  assert.equal(result.months[3].headcount, 3);
  assert.equal(result.months[3].newHiresCount, 1);
  assert.equal(result.months[3].plannedHiresPayroll, 12_000);
  assert.equal(result.months[3].totalExpenses, 72_000);
});

test('MRR compounding growth minus churn drives break-even month and default-alive status', () => {
  const result = runFinancialSimulation(
    makeBaseInputs({
      startingCash: 1_500_000,
      startingMrr: 25_000,
      monthlyMrrGrowthRate: 15,
      monthlyChurnRate: 3, // Net +12%/mo
      grossMarginPercent: 80,
      baseMonthlyPayroll: 45_000,
      baseMonthlyOpex: 15_000, // 60k total expenses -> needs 75k MRR for 60k gross profit
    })
  );

  assert.equal(result.unitEconomics.netMonthlyGrowthPercent, 12);
  assert.ok(result.runway.breakEvenMonthIndex !== null);
  assert.equal(result.runway.status, 'sustainable');
  assert.equal(result.runway.runwayMonths, null);

  const beMonth = result.extendedMonths[result.runway.breakEvenMonthIndex! - 1];
  assert.ok(beMonth.netCashFlow >= 0);
  assert.ok(beMonth.grossProfit >= beMonth.totalExpenses);
});

test('SaaS unit economics computes LTV, LTV:CAC, and CAC payback accurately', () => {
  // ARPA = 500, GM = 80% -> GP/customer = 400. Churn = 4% -> LTV = 400 / 0.04 = 10,000.
  // CAC = 2,000 -> LTV:CAC = 5.0x, Payback = 2,000 / 400 = 5.0 mos
  const result = runFinancialSimulation(
    makeBaseInputs({
      arpa: 500,
      grossMarginPercent: 80,
      monthlyChurnRate: 4,
      cac: 2_000,
    })
  );

  assert.equal(result.unitEconomics.grossProfitPerCustomer, 400);
  assert.equal(result.unitEconomics.ltv, 10_000);
  assert.equal(result.unitEconomics.ltvToCac, 5);
  assert.equal(result.unitEconomics.cacPaybackMonths, 5);
});

test('zero churn handles infinite LTV safely without NaN', () => {
  const result = runFinancialSimulation(makeBaseInputs({ monthlyChurnRate: 0 }));
  assert.equal(result.unitEconomics.ltv, Infinity);
  assert.equal(formatCurrency(result.unitEconomics.ltv), '∞');
});

test('date helper rolls across year boundaries cleanly', () => {
  assert.deepEqual(addMonthsToIso('2026-12', 0), {
    dateIso: '2026-12',
    label: "Dec '26",
    fullLabel: 'Dec 2026',
  });
  assert.deepEqual(addMonthsToIso('2026-12', 1), {
    dateIso: '2027-01',
    label: "Jan '27",
    fullLabel: 'Jan 2027',
  });
});

test('all default scenario presets simulate cleanly and export valid CSV', () => {
  for (const preset of SCENARIO_PRESETS) {
    const sim = runFinancialSimulation(preset.inputs);
    assert.equal(sim.months.length, preset.inputs.horizonMonths);
    const csv = formatProjectionCsv(sim);
    const lines = csv.split('\n');
    assert.equal(lines.length, preset.inputs.horizonMonths + 1);
  }
});
