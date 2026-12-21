import React from 'react';
import { formatCurrency, type UnitEconomicsSummary } from '../lib/financialModel';
import { useTx } from '../i18n';

interface UnitEconomicsStripProps {
  unitEconomics: UnitEconomicsSummary;
  cac: number;
  arpa: number;
  horizonMonths: number;
}

export const UnitEconomicsStrip: React.FC<UnitEconomicsStripProps> = ({
  unitEconomics,
  cac,
  arpa,
  horizonMonths,
}) => {
  const tx = useTx();
  const ltvCacText =
    !Number.isFinite(unitEconomics.ltvToCac)
      ? '∞'
      : `${unitEconomics.ltvToCac.toFixed(1)}x`;

  let ltvCacRating = tx('目標 >= 3.0x');
  let ltvCacColor = 'text-slate-600';
  if (!Number.isFinite(unitEconomics.ltvToCac) || unitEconomics.ltvToCac >= 3) {
    ltvCacRating = tx('良好（>= 3.0x）');
    ltvCacColor = 'text-emerald-700';
  } else if (unitEconomics.ltvToCac >= 1.5) {
    ltvCacRating = tx('中程度（1.5x–3x）');
    ltvCacColor = 'text-amber-700';
  } else {
    ltvCacRating = tx('低調（< 1.5x）');
    ltvCacColor = 'text-red-700';
  }

  const paybackText = !Number.isFinite(unitEconomics.cacPaybackMonths)
    ? '∞'
    : `${unitEconomics.cacPaybackMonths.toFixed(1)} ${tx('か月')}`;

  let paybackRating = tx('目標 <= 12か月');
  let paybackColor = 'text-slate-600';
  if (Number.isFinite(unitEconomics.cacPaybackMonths)) {
    if (unitEconomics.cacPaybackMonths <= 12) {
      paybackRating = tx('効率的（<= 12か月）');
      paybackColor = 'text-emerald-700';
    } else if (unitEconomics.cacPaybackMonths <= 18) {
      paybackRating = tx('やや高い（12–18か月）');
      paybackColor = 'text-amber-700';
    } else {
      paybackRating = tx('遅い（> 18か月）');
      paybackColor = 'text-red-700';
    }
  }

  let burnMultRating = tx('純バーンレート／純新規ARR');
  let burnMultColor = 'text-slate-600';
  if (unitEconomics.twelveMonthBurnMultiple !== null) {
    if (unitEconomics.twelveMonthBurnMultiple <= 1.5) {
      burnMultRating = tx('効率的（<= 1.5x）');
      burnMultColor = 'text-emerald-700';
    } else if (unitEconomics.twelveMonthBurnMultiple <= 2.5) {
      burnMultRating = tx('許容範囲（1.5x–2.5x）');
      burnMultColor = 'text-amber-700';
    } else {
      burnMultRating = tx('高バーン（> 2.5x）');
      burnMultColor = 'text-red-700';
    }
  }

  return (
    <section
      id="unit-economics"
      className="bg-white border border-slate-200 rounded-xl p-5"
      aria-labelledby="unit-economics-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 id="unit-economics-heading" className="text-base font-semibold text-slate-900">
            {tx('SaaSユニットエコノミクス')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {tx('粗利調整後LTV・回収速度・資本効率の指標')}
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono-tabular">
          ARPA {formatCurrency(arpa)}/mo · CAC {formatCurrency(cac)} · ~{Math.round(unitEconomics.currentCustomers)} {tx('稼働アカウント')}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-100 pt-4 gap-y-4">
        <div className="pr-4">
          <div className="text-xs text-slate-500">{tx('顧客LTV')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {formatCurrency(unitEconomics.ltv)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {tx('粗利')} {formatCurrency(unitEconomics.grossProfitPerCustomer)}/mo
          </div>
        </div>

        <div className="md:px-4">
          <div className="text-xs text-slate-500">{tx('LTV:CAC比率')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {ltvCacText}
          </div>
          <div className={`text-xs font-medium mt-1 ${ltvCacColor}`}>{ltvCacRating}</div>
        </div>

        <div className="md:px-4">
          <div className="text-xs text-slate-500">{tx('CAC回収期間')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {paybackText}
          </div>
          <div className={`text-xs font-medium mt-1 ${paybackColor}`}>{paybackRating}</div>
        </div>

        <div className="md:px-4">
          <div className="text-xs text-slate-500">{tx('MRR純増率')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {unitEconomics.netMonthlyGrowthPercent >= 0 ? '+' : ''}
            {unitEconomics.netMonthlyGrowthPercent.toFixed(1)}%/mo
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {unitEconomics.impliedAnnualGrowthPercent >= 0 ? '+' : ''}
            {Math.round(unitEconomics.impliedAnnualGrowthPercent)}% {tx('年換算')}
          </div>
        </div>

        <div className="md:px-4">
          <div className="text-xs text-slate-500">{tx('12か月バーンマルチプル')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {unitEconomics.burnMultipleLabel}
          </div>
          <div className={`text-xs font-medium mt-1 ${burnMultColor}`}>{burnMultRating}</div>
        </div>

        <div className="md:pl-4">
          <div className="text-xs text-slate-500">{horizonMonths}{tx('か月目ARR')}</div>
          <div className="text-xl font-semibold text-slate-900 mt-1 font-mono-tabular">
            {formatCurrency(unitEconomics.horizonEndArr, true)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {formatCurrency(unitEconomics.horizonEndMrr)} MRR
          </div>
        </div>
      </div>
    </section>
  );
};
