import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { formatCurrency, type MonthlyProjection } from '../lib/financialModel';

interface ProjectionTableProps {
  months: MonthlyProjection[];
  onExportCsv: () => void;
}

type TableFilter = 'all' | 'quarterly' | 'milestones';

export const ProjectionTable: React.FC<ProjectionTableProps> = ({ months, onExportCsv }) => {
  const [filter, setFilter] = useState<TableFilter>('all');

  const filteredMonths = useMemo(() => {
    if (filter === 'quarterly') {
      return months.filter(
        (m) =>
          m.monthIndex === 1 ||
          m.monthIndex % 3 === 0 ||
          m.isBreakEvenMonth ||
          m.isCashOutMonth
      );
    }
    if (filter === 'milestones') {
      return months.filter(
        (m) =>
          m.monthIndex === 1 ||
          m.monthIndex === months.length ||
          m.newHiresCount > 0 ||
          m.isBreakEvenMonth ||
          m.isCashOutMonth
      );
    }
    return months;
  }, [months, filter]);

  return (
    <section
      id="monthly-ledger"
      className="bg-white border border-slate-200 rounded-xl p-5"
      aria-labelledby="ledger-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 id="ledger-heading" className="text-base font-semibold text-slate-900">
            Monthly Cash Flow &amp; Burn Ledger
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Month-by-month MRR bridge, payroll ramp, net burn, and ending cash balance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Ledger row filter">
            {(
              [
                ['all', 'All Months'],
                ['quarterly', 'Quarterly'],
                ['milestones', 'Milestones'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 border-emerald-400 shadow-xs'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]" data-testid="projection-ledger-table">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-2.5 pr-3">Month</th>
              <th className="py-2.5 px-3">Date &amp; Milestones</th>
              <th className="py-2.5 px-3 text-right">FTE</th>
              <th className="py-2.5 px-3 text-right">MRR</th>
              <th className="py-2.5 px-3 text-right">Net New MRR</th>
              <th className="py-2.5 px-3 text-right">Gross Profit</th>
              <th className="py-2.5 px-3 text-right">Total Payroll</th>
              <th className="py-2.5 px-3 text-right">Opex</th>
              <th className="py-2.5 px-3 text-right">Net Burn</th>
              <th className="py-2.5 pl-3 text-right">Ending Cash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredMonths.map((row) => {
              const netNewMrr = row.newMrr - row.churnedMrr;
              const rowBg = row.isCashOutMonth
                ? 'bg-red-50/70 hover:border-emerald-500'
                : row.isBreakEvenMonth
                ? 'bg-emerald-50/70 hover:border-emerald-500'
                : 'hover:border-emerald-500';

              return (
                <tr key={row.monthIndex} className={`transition-colors ${rowBg}`}>
                  <td className="py-2.5 pr-3 font-mono-tabular font-medium text-slate-900">
                    Mo {row.monthIndex}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900 font-mono-tabular">
                        {row.fullLabel}
                      </span>
                      {row.isCashOutMonth && (
                        <span className="text-[11px] font-semibold text-red-700">
                          · Zero-Cash Date
                        </span>
                      )}
                      {row.isBreakEvenMonth && (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          · Break-Even
                        </span>
                      )}
                      {row.newHiresRoles.length > 0 && (
                        <span className="text-[11px] text-slate-600">
                          · +{row.newHiresCount} {row.newHiresRoles.join(', ')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                    {row.headcount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular font-medium text-slate-900">
                    {formatCurrency(row.mrr)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-tabular ${
                      netNewMrr >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {netNewMrr >= 0 ? '+' : ''}
                    {formatCurrency(netNewMrr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                    {formatCurrency(row.grossProfit)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                    {formatCurrency(row.totalPayroll)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                    {formatCurrency(row.baseOpex)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-tabular font-medium ${
                      row.netBurn <= 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {row.netBurn <= 0
                      ? `+${formatCurrency(Math.abs(row.netBurn))}`
                      : `-${formatCurrency(row.netBurn)}`}
                  </td>
                  <td
                    className={`py-2.5 pl-3 text-right font-mono-tabular font-semibold ${
                      row.endingCash <= 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCurrency(row.endingCash)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
