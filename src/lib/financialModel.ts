export type Department = 'Engineering' | 'Sales & GTM' | 'Product' | 'Operations';

export interface PlannedHire {
  id: string;
  role: string;
  department: Department;
  startMonth: number; // 1-indexed month (1..36)
  annualSalary: number; // Base annual salary in USD
  enabled: boolean;
}

export interface FinancialInputs {
  startingCash: number;
  startingMrr: number;
  monthlyMrrGrowthRate: number; // % gross new & expansion MRR per month
  monthlyChurnRate: number; // % gross MRR churn per month
  grossMarginPercent: number; // %
  baseTeamCount: number;
  baseMonthlyPayroll: number; // Existing team monthly fully-loaded payroll
  baseMonthlyOpex: number; // Non-headcount fixed monthly opex
  payrollBurdenPercent: number; // % benefits & payroll taxes on planned hires
  arpa: number; // Average revenue per account ($/mo)
  cac: number; // Customer acquisition cost ($)
  horizonMonths: 18 | 24 | 36;
  startDateIso: string; // YYYY-MM
  plannedHires: PlannedHire[];
}

export interface MonthlyProjection {
  monthIndex: number; // 1-indexed
  dateIso: string; // YYYY-MM
  label: string; // e.g., "Jan 27"
  fullLabel: string; // e.g., "Jan 2027"
  headcount: number;
  newHiresCount: number;
  newHiresRoles: string[];
  startingMrr: number;
  newMrr: number;
  churnedMrr: number;
  mrr: number;
  arr: number;
  grossProfit: number;
  basePayroll: number;
  plannedHiresPayroll: number;
  totalPayroll: number;
  baseOpex: number;
  totalExpenses: number;
  netBurn: number; // Positive = burning cash, Negative = generating cash
  netCashFlow: number; // Positive = cash surplus, Negative = cash deficit
  startingCash: number;
  endingCash: number;
  isCashOutMonth: boolean;
  isBreakEvenMonth: boolean;
}

export interface UnitEconomicsSummary {
  netMonthlyGrowthPercent: number;
  impliedAnnualGrowthPercent: number;
  currentCustomers: number;
  grossProfitPerCustomer: number;
  ltv: number; // Infinity if churn === 0
  ltvToCac: number; // Infinity if cac === 0 or churn === 0
  cacPaybackMonths: number; // Infinity if grossProfitPerCustomer === 0
  twelveMonthBurnMultiple: number | null; // null if cash-generative or non-positive net new ARR
  burnMultipleLabel: string;
  currentArr: number;
  horizonEndArr: number;
  horizonEndMrr: number;
}

export interface RunwaySummary {
  runwayMonths: number | null; // null means self-sustaining (never hits zero within 120 months)
  runwayDisplay: string;
  zeroCashMonthIndex: number | null;
  zeroCashDateLabel: string;
  zeroCashInHorizon: boolean;
  breakEvenMonthIndex: number | null;
  breakEvenDateLabel: string;
  breakEvenInHorizon: boolean;
  initialGrossBurn: number;
  initialNetBurn: number;
  peakMonthlyBurn: number;
  peakBurnMonthLabel: string;
  lowestCashBalance: number;
  lowestCashMonthLabel: string;
  endingCashAtHorizon: number;
  status: 'sustainable' | 'healthy' | 'caution' | 'critical';
  statusLabel: string;
}

export interface SimulationResult {
  months: MonthlyProjection[]; // Sliced to horizonMonths
  extendedMonths: MonthlyProjection[]; // Up to max(horizonMonths, 60)
  runway: RunwaySummary;
  unitEconomics: UnitEconomicsSummary;
}

export interface ScenarioPreset {
  id: string;
  name: string;
  summary: string;
  inputs: FinancialInputs;
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function addMonthsToIso(startIso: string, offsetMonths: number): {
  dateIso: string;
  label: string;
  fullLabel: string;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(startIso.trim());
  const baseYear = match ? Number(match[1]) : 2026;
  const baseMonthZeroIndexed = match ? Math.min(11, Math.max(0, Number(match[2]) - 1)) : 11;

  const totalMonths = baseYear * 12 + baseMonthZeroIndexed + offsetMonths;
  const year = Math.floor(totalMonths / 12);
  const monthIdx = ((totalMonths % 12) + 12) % 12;
  const monthNum = String(monthIdx + 1).padStart(2, '0');
  const shortYear = String(year).slice(-2);
  const abbr = MONTH_ABBR[monthIdx];

  return {
    dateIso: `${year}-${monthNum}`,
    label: `${abbr} '${shortYear}`,
    fullLabel: `${abbr} ${year}`,
  };
}

export function calculateHireMonthlyCost(annualSalary: number, payrollBurdenPercent: number): number {
  const safeSalary = Math.max(0, annualSalary);
  const safeBurden = Math.max(0, payrollBurdenPercent);
  return (safeSalary * (1 + safeBurden / 100)) / 12;
}

export function runFinancialSimulation(rawInputs: FinancialInputs): SimulationResult {
  const inputs: FinancialInputs = {
    ...rawInputs,
    startingCash: Math.max(0, rawInputs.startingCash),
    startingMrr: Math.max(0, rawInputs.startingMrr),
    monthlyMrrGrowthRate: Math.max(0, rawInputs.monthlyMrrGrowthRate),
    monthlyChurnRate: Math.min(100, Math.max(0, rawInputs.monthlyChurnRate)),
    grossMarginPercent: Math.min(100, Math.max(0, rawInputs.grossMarginPercent)),
    baseTeamCount: Math.max(0, Math.round(rawInputs.baseTeamCount)),
    baseMonthlyPayroll: Math.max(0, rawInputs.baseMonthlyPayroll),
    baseMonthlyOpex: Math.max(0, rawInputs.baseMonthlyOpex),
    payrollBurdenPercent: Math.max(0, rawInputs.payrollBurdenPercent),
    arpa: Math.max(1, rawInputs.arpa),
    cac: Math.max(0, rawInputs.cac),
  };

  const simLength = Math.max(inputs.horizonMonths, 60);
  const activeHires = inputs.plannedHires.filter((h) => h.enabled);

  const extendedMonths: MonthlyProjection[] = [];
  let runningMrr = inputs.startingMrr;
  let runningCash = inputs.startingCash;

  for (let m = 1; m <= simLength; m++) {
    const dateMeta = addMonthsToIso(inputs.startDateIso, m - 1);

    const hiresStartedByMonth = activeHires.filter((h) => h.startMonth <= m);
    const hiresStartingThisMonth = activeHires.filter((h) => h.startMonth === m);

    const plannedHiresPayroll = hiresStartedByMonth.reduce(
      (sum, h) => sum + calculateHireMonthlyCost(h.annualSalary, inputs.payrollBurdenPercent),
      0
    );

    const headcount = inputs.baseTeamCount + hiresStartedByMonth.length;
    const totalPayroll = inputs.baseMonthlyPayroll + plannedHiresPayroll;
    const totalExpenses = totalPayroll + inputs.baseMonthlyOpex;

    const prevMrr = runningMrr;
    const newMrr = prevMrr * (inputs.monthlyMrrGrowthRate / 100);
    const churnedMrr = prevMrr * (inputs.monthlyChurnRate / 100);
    const mrr = Math.max(0, prevMrr + newMrr - churnedMrr);
    const grossProfit = mrr * (inputs.grossMarginPercent / 100);

    const netBurn = totalExpenses - grossProfit;
    const netCashFlow = -netBurn;
    const startingCash = runningCash;
    const endingCash = startingCash + netCashFlow;

    extendedMonths.push({
      monthIndex: m,
      dateIso: dateMeta.dateIso,
      label: dateMeta.label,
      fullLabel: dateMeta.fullLabel,
      headcount,
      newHiresCount: hiresStartingThisMonth.length,
      newHiresRoles: hiresStartingThisMonth.map((h) => h.role),
      startingMrr: prevMrr,
      newMrr,
      churnedMrr,
      mrr,
      arr: mrr * 12,
      grossProfit,
      basePayroll: inputs.baseMonthlyPayroll,
      plannedHiresPayroll,
      totalPayroll,
      baseOpex: inputs.baseMonthlyOpex,
      totalExpenses,
      netBurn,
      netCashFlow,
      startingCash,
      endingCash,
      isCashOutMonth: false,
      isBreakEvenMonth: false,
    });

    runningMrr = mrr;
    runningCash = endingCash;
  }

  // Determine sustained break-even month: earliest month m where netCashFlow >= 0 for m..end
  let breakEvenMonthIndex: number | null = null;
  for (let i = 0; i < extendedMonths.length; i++) {
    const remainsPositive = extendedMonths.slice(i).every((row) => row.netCashFlow >= 0);
    if (remainsPositive) {
      breakEvenMonthIndex = extendedMonths[i].monthIndex;
      extendedMonths[i].isBreakEvenMonth = true;
      break;
    }
  }

  // Determine zero-cash month & fractional runway
  let zeroCashMonthIndex: number | null = null;
  let runwayMonths: number | null = null;

  if (inputs.startingCash <= 0) {
    zeroCashMonthIndex = 1;
    runwayMonths = 0;
    if (extendedMonths[0]) {
      extendedMonths[0].isCashOutMonth = true;
    }
  } else {
    for (let i = 0; i < extendedMonths.length; i++) {
      const row = extendedMonths[i];
      if (row.endingCash <= 0) {
        zeroCashMonthIndex = row.monthIndex;
        row.isCashOutMonth = true;
        const cashNeeded = row.startingCash;
        const monthlyDraw = row.netBurn;
        const fraction = monthlyDraw > 0 ? Math.min(1, Math.max(0, cashNeeded / monthlyDraw)) : 0;
        runwayMonths = i + fraction;
        break;
      }
    }
  }

  const months = extendedMonths.slice(0, inputs.horizonMonths);

  // Metrics over the selected horizon + first month
  const firstMonth = months[0];
  const lastHorizonMonth = months[months.length - 1];

  let peakBurnRow = months[0];
  let lowestCashRow = months[0];
  for (const row of months) {
    if (row.netBurn > peakBurnRow.netBurn) {
      peakBurnRow = row;
    }
    if (row.endingCash < lowestCashRow.endingCash) {
      lowestCashRow = row;
    }
  }

  const zeroCashInHorizon =
    zeroCashMonthIndex !== null && zeroCashMonthIndex <= inputs.horizonMonths;
  const breakEvenInHorizon =
    breakEvenMonthIndex !== null && breakEvenMonthIndex <= inputs.horizonMonths;

  const zeroCashDateLabel =
    zeroCashMonthIndex !== null
      ? extendedMonths[zeroCashMonthIndex - 1].fullLabel
      : 'Never (Self-Sustaining)';

  const breakEvenDateLabel =
    breakEvenMonthIndex !== null
      ? `Mo ${breakEvenMonthIndex} · ${extendedMonths[breakEvenMonthIndex - 1].fullLabel}`
      : 'Beyond 60m';

  let runwayDisplay = '60+ mos';
  if (runwayMonths === null) {
    runwayDisplay = breakEvenMonthIndex !== null ? 'Default Alive' : '60+ mos';
  } else {
    runwayDisplay = `${runwayMonths.toFixed(1)} mos`;
  }

  let status: RunwaySummary['status'] = 'healthy';
  let statusLabel = 'Healthy Runway';
  if (runwayMonths === null && breakEvenMonthIndex !== null) {
    status = 'sustainable';
    statusLabel = 'Cash-flow positive';
  } else if (runwayMonths !== null && runwayMonths < 9) {
    status = 'critical';
    statusLabel = 'Critical Cash Risk';
  } else if (runwayMonths !== null && runwayMonths < 18) {
    status = 'caution';
    statusLabel = 'Fundraise Window';
  } else {
    status = 'healthy';
    statusLabel = 'Healthy Runway';
  }

  // SaaS Unit Economics
  const netMonthlyGrowthPercent = inputs.monthlyMrrGrowthRate - inputs.monthlyChurnRate;
  const monthlyCompoundFactor = Math.max(0, 1 + netMonthlyGrowthPercent / 100);
  const impliedAnnualGrowthPercent = (Math.pow(monthlyCompoundFactor, 12) - 1) * 100;

  const currentCustomers = inputs.startingMrr / inputs.arpa;
  const grossProfitPerCustomer = inputs.arpa * (inputs.grossMarginPercent / 100);
  const churnDecimal = inputs.monthlyChurnRate / 100;
  const ltv = churnDecimal > 0 ? grossProfitPerCustomer / churnDecimal : Infinity;
  const ltvToCac =
    inputs.cac > 0 ? (Number.isFinite(ltv) ? ltv / inputs.cac : Infinity) : Infinity;
  const cacPaybackMonths =
    grossProfitPerCustomer > 0 ? inputs.cac / grossProfitPerCustomer : Infinity;

  // 12-Month Burn Multiple
  const first12 = extendedMonths.slice(0, 12);
  const cumulative12mBurn = first12.reduce((sum, r) => sum + r.netBurn, 0);
  const netNewArr12m = (first12[first12.length - 1].mrr - inputs.startingMrr) * 12;

  let twelveMonthBurnMultiple: number | null = null;
  let burnMultipleLabel = 'Cash-Generative';
  if (cumulative12mBurn <= 0) {
    twelveMonthBurnMultiple = 0;
    burnMultipleLabel = '0.0x · Cash-Generative';
  } else if (netNewArr12m <= 0) {
    twelveMonthBurnMultiple = null;
    burnMultipleLabel = 'N/A · Flat/Shrinking ARR';
  } else {
    twelveMonthBurnMultiple = cumulative12mBurn / netNewArr12m;
    burnMultipleLabel = `${twelveMonthBurnMultiple.toFixed(2)}x`;
  }

  return {
    months,
    extendedMonths,
    runway: {
      runwayMonths,
      runwayDisplay,
      zeroCashMonthIndex,
      zeroCashDateLabel,
      zeroCashInHorizon,
      breakEvenMonthIndex,
      breakEvenDateLabel,
      breakEvenInHorizon,
      initialGrossBurn: firstMonth.totalExpenses,
      initialNetBurn: firstMonth.netBurn,
      peakMonthlyBurn: peakBurnRow.netBurn,
      peakBurnMonthLabel: peakBurnRow.fullLabel,
      lowestCashBalance: lowestCashRow.endingCash,
      lowestCashMonthLabel: lowestCashRow.fullLabel,
      endingCashAtHorizon: lastHorizonMonth.endingCash,
      status,
      statusLabel,
    },
    unitEconomics: {
      netMonthlyGrowthPercent,
      impliedAnnualGrowthPercent,
      currentCustomers,
      grossProfitPerCustomer,
      ltv,
      ltvToCac,
      cacPaybackMonths,
      twelveMonthBurnMultiple,
      burnMultipleLabel,
      currentArr: inputs.startingMrr * 12,
      horizonEndArr: lastHorizonMonth.arr,
      horizonEndMrr: lastHorizonMonth.mrr,
    },
  };
}

export function formatCurrency(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '∞';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
    }
    if (abs >= 1_000) {
      return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatProjectionCsv(result: SimulationResult): string {
  const headers = [
    'Month',
    'Date',
    'Headcount',
    'New Hires',
    'Starting MRR',
    'New & Expansion MRR',
    'Churned MRR',
    'Ending MRR',
    'ARR',
    'Gross Profit',
    'Base Payroll',
    'Planned Hires Payroll',
    'Base Opex',
    'Total Expenses',
    'Net Burn',
    'Ending Cash',
  ];

  const rows = result.months.map((m) => [
    m.monthIndex,
    m.fullLabel,
    m.headcount,
    m.newHiresCount,
    Math.round(m.startingMrr),
    Math.round(m.newMrr),
    Math.round(m.churnedMrr),
    Math.round(m.mrr),
    Math.round(m.arr),
    Math.round(m.grossProfit),
    Math.round(m.basePayroll),
    Math.round(m.plannedHiresPayroll),
    Math.round(m.baseOpex),
    Math.round(m.totalExpenses),
    Math.round(m.netBurn),
    Math.round(m.endingCash),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'seed-baseline',
    name: 'Seed Baseline',
    summary: '$1.45M cash, 4 planned hires, 11.5% gross MRR growth',
    inputs: {
      startingCash: 1_450_000,
      startingMrr: 28_000,
      monthlyMrrGrowthRate: 11.5,
      monthlyChurnRate: 3.0,
      grossMarginPercent: 82,
      baseTeamCount: 5,
      baseMonthlyPayroll: 52_000,
      baseMonthlyOpex: 16_000,
      payrollBurdenPercent: 18,
      arpa: 450,
      cac: 2_200,
      horizonMonths: 24,
      startDateIso: '2026-12',
      plannedHires: [
        {
          id: 'hire-1',
          role: 'Senior Full-Stack Engineer',
          department: 'Engineering',
          startMonth: 2,
          annualSalary: 165_000,
          enabled: true,
        },
        {
          id: 'hire-2',
          role: 'Founding Account Executive',
          department: 'Sales & GTM',
          startMonth: 4,
          annualSalary: 130_000,
          enabled: true,
        },
        {
          id: 'hire-3',
          role: 'Product Designer',
          department: 'Product',
          startMonth: 7,
          annualSalary: 140_000,
          enabled: true,
        },
        {
          id: 'hire-4',
          role: 'Customer Success Lead',
          department: 'Operations',
          startMonth: 10,
          annualSalary: 105_000,
          enabled: true,
        },
      ],
    },
  },
  {
    id: 'aggressive-growth',
    name: 'Aggressive Hiring',
    summary: 'Front-loaded GTM + engineering push; tests runway ceiling',
    inputs: {
      startingCash: 1_450_000,
      startingMrr: 28_000,
      monthlyMrrGrowthRate: 13.5,
      monthlyChurnRate: 3.5,
      grossMarginPercent: 80,
      baseTeamCount: 5,
      baseMonthlyPayroll: 52_000,
      baseMonthlyOpex: 24_000,
      payrollBurdenPercent: 18,
      arpa: 450,
      cac: 2_900,
      horizonMonths: 24,
      startDateIso: '2026-12',
      plannedHires: [
        {
          id: 'agg-1',
          role: 'Staff Backend Engineer',
          department: 'Engineering',
          startMonth: 2,
          annualSalary: 190_000,
          enabled: true,
        },
        {
          id: 'agg-2',
          role: 'Senior Frontend Engineer',
          department: 'Engineering',
          startMonth: 3,
          annualSalary: 165_000,
          enabled: true,
        },
        {
          id: 'agg-3',
          role: 'Enterprise AE #1',
          department: 'Sales & GTM',
          startMonth: 3,
          annualSalary: 145_000,
          enabled: true,
        },
        {
          id: 'agg-4',
          role: 'Enterprise AE #2',
          department: 'Sales & GTM',
          startMonth: 5,
          annualSalary: 145_000,
          enabled: true,
        },
        {
          id: 'agg-5',
          role: 'Head of Growth',
          department: 'Sales & GTM',
          startMonth: 6,
          annualSalary: 175_000,
          enabled: true,
        },
      ],
    },
  },
  {
    id: 'lean-default-alive',
    name: 'Lean Default-Alive',
    summary: 'Disciplined hiring delayed until MRR scales; reaches break-even',
    inputs: {
      startingCash: 1_450_000,
      startingMrr: 38_000,
      monthlyMrrGrowthRate: 11.0,
      monthlyChurnRate: 2.2,
      grossMarginPercent: 85,
      baseTeamCount: 4,
      baseMonthlyPayroll: 42_000,
      baseMonthlyOpex: 12_000,
      payrollBurdenPercent: 16,
      arpa: 520,
      cac: 1_850,
      horizonMonths: 24,
      startDateIso: '2026-12',
      plannedHires: [
        {
          id: 'lean-1',
          role: 'Full-Stack Engineer',
          department: 'Engineering',
          startMonth: 5,
          annualSalary: 150_000,
          enabled: true,
        },
        {
          id: 'lean-2',
          role: 'Growth & Lifecycle Marketer',
          department: 'Sales & GTM',
          startMonth: 9,
          annualSalary: 120_000,
          enabled: true,
        },
      ],
    },
  },
];
