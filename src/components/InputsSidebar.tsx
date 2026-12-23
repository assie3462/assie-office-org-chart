import React from 'react';
import { formatCurrency, type FinancialInputs } from '../lib/financialModel';

interface InputsSidebarProps {
  inputs: FinancialInputs;
  netMonthlyGrowthPercent: number;
  impliedAnnualGrowthPercent: number;
  onChange: (patch: Partial<FinancialInputs>) => void;
}

interface NumberSliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  suffix?: string;
  helperText?: string;
  onValueChange: (val: number) => void;
}

const NumberSliderRow: React.FC<NumberSliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  prefix,
  suffix,
  helperText,
  onValueChange,
}) => {
  const sliderVal = Math.min(max, Math.max(min, value));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-700">
          {label}
        </label>
        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus-within:border-slate-900 focus-within:bg-white transition-colors">
          {prefix && <span className="text-xs text-slate-500 mr-1 font-mono-tabular">{prefix}</span>}
          <input
            id={id}
            type="number"
            value={Number.isFinite(value) ? value : 0}
            min={0}
            step={step}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onValueChange(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
            }}
            className="w-20 text-right text-xs font-medium text-slate-900 bg-transparent focus:outline-none font-mono-tabular"
          />
          {suffix && <span className="text-xs text-slate-500 ml-1 font-mono-tabular">{suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        value={sliderVal}
        onChange={(e) => onValueChange(parseFloat(e.target.value))}
        className="w-full ledger-slider"
      />
      {helperText && <p className="text-[11px] text-slate-500 font-mono-tabular">{helperText}</p>}
    </div>
  );
};

export const InputsSidebar: React.FC<InputsSidebarProps> = ({
  inputs,
  netMonthlyGrowthPercent,
  impliedAnnualGrowthPercent,
  onChange,
}) => {
  return (
    <aside
      aria-label="Financial model assumptions"
      className="w-full lg:w-[340px] xl:w-[360px] shrink-0 bg-white border border-slate-200 rounded-xl p-5 space-y-6 self-start"
    >
      {/* Section 1: Cash & Growth */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">Cash &amp; Revenue Drivers</h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {formatCurrency(inputs.startingMrr * 12, true)} ARR
          </span>
        </div>

        <NumberSliderRow
          id="input-starting-cash"
          label="Starting Cash"
          value={inputs.startingCash}
          min={0}
          max={5_000_000}
          step={25_000}
          prefix="$"
          onValueChange={(startingCash) => onChange({ startingCash })}
        />

        <NumberSliderRow
          id="input-starting-mrr"
          label="Starting MRR"
          value={inputs.startingMrr}
          min={0}
          max={250_000}
          step={1_000}
          prefix="$"
          onValueChange={(startingMrr) => onChange({ startingMrr })}
        />

        <NumberSliderRow
          id="input-mrr-growth"
          label="Monthly MRR Growth"
          value={inputs.monthlyMrrGrowthRate}
          min={0}
          max={30}
          step={0.5}
          suffix="%"
          onValueChange={(monthlyMrrGrowthRate) => onChange({ monthlyMrrGrowthRate })}
        />

        <NumberSliderRow
          id="input-monthly-churn"
          label="Monthly Gross Churn"
          value={inputs.monthlyChurnRate}
          min={0}
          max={15}
          step={0.1}
          suffix="%"
          onValueChange={(monthlyChurnRate) => onChange({ monthlyChurnRate })}
        />

        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
          <span className="text-slate-600">Net MRR Growth</span>
          <span
            className={`font-mono-tabular font-medium ${
              netMonthlyGrowthPercent > 0
                ? 'text-emerald-700'
                : netMonthlyGrowthPercent < 0
                ? 'text-red-700'
                : 'text-slate-700'
            }`}
          >
            {netMonthlyGrowthPercent >= 0 ? '+' : ''}
            {netMonthlyGrowthPercent.toFixed(1)}%/mo · {impliedAnnualGrowthPercent >= 0 ? '+' : ''}
            {Math.round(impliedAnnualGrowthPercent)}%/yr
          </span>
        </div>
      </section>

      {/* Section 2: Cost Structure */}
      <section className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">Operating Expenses</h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {formatCurrency(inputs.baseMonthlyPayroll + inputs.baseMonthlyOpex, true)}/mo base
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="input-base-team" className="block text-xs font-medium text-slate-700 mb-1">
              Current Team (FTE)
            </label>
            <input
              id="input-base-team"
              type="number"
              min={0}
              max={500}
              value={inputs.baseTeamCount}
              onChange={(e) =>
                onChange({ baseTeamCount: Math.max(0, parseInt(e.target.value || '0', 10)) })
              }
              className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="input-burden" className="block text-xs font-medium text-slate-700 mb-1">
              Payroll Burden (%)
            </label>
            <input
              id="input-burden"
              type="number"
              min={0}
              max={60}
              step={1}
              value={inputs.payrollBurdenPercent}
              onChange={(e) =>
                onChange({ payrollBurdenPercent: Math.max(0, parseFloat(e.target.value || '0')) })
              }
              className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
            />
          </div>
        </div>

        <NumberSliderRow
          id="input-base-payroll"
          label="Base Monthly Payroll"
          value={inputs.baseMonthlyPayroll}
          min={0}
          max={250_000}
          step={1_000}
          prefix="$"
          onValueChange={(baseMonthlyPayroll) => onChange({ baseMonthlyPayroll })}
        />

        <NumberSliderRow
          id="input-base-opex"
          label="Base Non-Payroll Opex"
          value={inputs.baseMonthlyOpex}
          min={0}
          max={150_000}
          step={1_000}
          prefix="$"
          onValueChange={(baseMonthlyOpex) => onChange({ baseMonthlyOpex })}
        />
      </section>

      {/* Section 3: Unit Economics */}
      <section className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">SaaS Unit Economics</h2>
        </div>

        <NumberSliderRow
          id="input-gross-margin"
          label="Gross Margin"
          value={inputs.grossMarginPercent}
          min={20}
          max={100}
          step={1}
          suffix="%"
          onValueChange={(grossMarginPercent) => onChange({ grossMarginPercent })}
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="input-arpa" className="block text-xs font-medium text-slate-700 mb-1">
              ARPA ($/mo)
            </label>
            <input
              id="input-arpa"
              type="number"
              min={1}
              step={25}
              value={inputs.arpa}
              onChange={(e) => onChange({ arpa: Math.max(1, parseFloat(e.target.value || '1')) })}
              className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="input-cac" className="block text-xs font-medium text-slate-700 mb-1">
              Blended CAC ($)
            </label>
            <input
              id="input-cac"
              type="number"
              min={0}
              step={100}
              value={inputs.cac}
              onChange={(e) => onChange({ cac: Math.max(0, parseFloat(e.target.value || '0')) })}
              className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
            />
          </div>
        </div>
      </section>

      {/* Section 4: Forecast Horizon */}
      <section className="space-y-3 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <label htmlFor="input-start-month" className="text-xs font-medium text-slate-700">
            Start Month
          </label>
          <input
            id="input-start-month"
            type="month"
            value={inputs.startDateIso}
            onChange={(e) => {
              if (e.target.value) onChange({ startDateIso: e.target.value });
            }}
            className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 focus:outline-none focus:border-slate-900 font-mono-tabular"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-700">Horizon</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Projection horizon">
            {([18, 24, 36] as const).map((h) => (
              <button
                key={h}
                type="button"
                role="tab"
                aria-selected={inputs.horizonMonths === h}
                onClick={() => onChange({ horizonMonths: h })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputs.horizonMonths === h
                    ? 'bg-white text-slate-900 border-emerald-400 shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
                }`}
              >
                {h}M
              </button>
            ))}
          </div>
        </div>
      </section>
    </aside>
  );
};
