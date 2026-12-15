import React, { useMemo, useState } from 'react';
import { formatCurrency, type MonthlyProjection, type RunwaySummary } from '../lib/financialModel';

interface BurnVsRevenueChartProps {
  months: MonthlyProjection[];
  runway: RunwaySummary;
}

const CHART_WIDTH = 520;
const CHART_HEIGHT = 252;
const PAD = { top: 38, right: 16, bottom: 32, left: 58 };

export const BurnVsRevenueChart: React.FC<BurnVsRevenueChartProps> = ({ months, runway }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const plotWidth = CHART_WIDTH - PAD.left - PAD.right;
  const plotHeight = CHART_HEIGHT - PAD.top - PAD.bottom;

  const { maxVal, yTicks } = useMemo(() => {
    let highest = 50_000;
    for (const m of months) {
      highest = Math.max(highest, m.totalExpenses, m.mrr, m.grossProfit);
    }
    const niceMax = highest * 1.12;
    const ticks: number[] = [];
    for (let i = 0; i < 5; i++) {
      ticks.push((niceMax * i) / 4);
    }
    return { maxVal: niceMax, yTicks: ticks };
  }, [months]);

  const barStep = months.length > 0 ? plotWidth / months.length : plotWidth;
  const barWidth = Math.max(4, Math.min(16, barStep * 0.64));

  const xCenterForIndex = (idx: number) => PAD.left + barStep * idx + barStep / 2;
  const yForValue = (val: number) => PAD.top + plotHeight - (val / (maxVal || 1)) * plotHeight;

  const grossProfitPath = useMemo(() => {
    return months
      .map((m, i) => `${i === 0 ? 'M' : 'L'} ${xCenterForIndex(i).toFixed(1)} ${yForValue(m.grossProfit).toFixed(1)}`)
      .join(' ');
  }, [months, maxVal, barStep]);

  const mrrPath = useMemo(() => {
    return months
      .map((m, i) => `${i === 0 ? 'M' : 'L'} ${xCenterForIndex(i).toFixed(1)} ${yForValue(m.mrr).toFixed(1)}`)
      .join(' ');
  }, [months, maxVal, barStep]);

  const breakEvenMarker = useMemo(() => {
    if (!runway.breakEvenInHorizon || runway.breakEvenMonthIndex === null) return null;
    const idx = runway.breakEvenMonthIndex - 1;
    if (idx < 0 || idx >= months.length) return null;
    const row = months[idx];
    return {
      idx,
      x: xCenterForIndex(idx),
      y: yForValue(row.grossProfit),
      label: row.label,
    };
  }, [runway, months, maxVal, barStep]);

  const xTickIndices = useMemo(() => {
    if (months.length <= 6) return months.map((_, i) => i);
    const step = months.length <= 18 ? 4 : months.length <= 24 ? 5 : 7;
    const idxs: number[] = [0];
    for (let i = step; i < months.length - 3; i += step) {
      idxs.push(i);
    }
    if (idxs[idxs.length - 1] !== months.length - 1) {
      idxs.push(months.length - 1);
    }
    return idxs;
  }, [months]);

  const activeRow = hoveredIdx !== null ? months[hoveredIdx] : null;
  const tooltipOnLeft = hoveredIdx !== null && hoveredIdx >= Math.floor(months.length / 2);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_WIDTH;
    const idx = Math.floor((relX - PAD.left) / barStep);
    if (idx >= 0 && idx < months.length) {
      setHoveredIdx(idx);
    }
  };

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between"
      data-testid="burn-revenue-chart"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Monthly Burn Rate vs. Revenue Ramp
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Base cost + planned hires vs. gross profit &amp; MRR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" aria-hidden="true" />
            <span>Base Cost</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
            <span>Hires</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-600 inline-block" aria-hidden="true" />
            <span>Gross Profit</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 border-t border-dashed border-slate-800 inline-block"
              aria-hidden="true"
            />
            <span>MRR</span>
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Monthly burn rate and revenue chart showing payroll, operating expenses, gross profit, and MRR"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal Gridlines & Y Labels */}
          {yTicks.map((tick, idx) => {
            const y = yForValue(tick);
            return (
              <g key={idx}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotWidth}
                  y1={y}
                  y2={y}
                  stroke={idx === 0 ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={idx === 0 ? 1.2 : 1}
                  strokeDasharray={idx === 0 ? undefined : '2 3'}
                />
                <text
                  x={PAD.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10.5px] font-mono-tabular"
                >
                  {formatCurrency(tick, true)}
                </text>
              </g>
            );
          })}

          {/* Stacked Expense Bars */}
          {months.map((m, i) => {
            const cx = xCenterForIndex(i);
            const x = cx - barWidth / 2;
            const baseCost = m.basePayroll + m.baseOpex;
            const baseY = yForValue(baseCost);
            const baseH = Math.max(0, PAD.top + plotHeight - baseY);
            const totalY = yForValue(m.totalExpenses);
            const hiresH = Math.max(0, baseY - totalY);
            const isHovered = hoveredIdx === i;

            return (
              <g key={m.monthIndex}>
                {isHovered && (
                  <rect
                    x={cx - barStep / 2}
                    y={PAD.top}
                    width={barStep}
                    height={plotHeight}
                    fill="#f1f5f9"
                  />
                )}
                <rect
                  x={x}
                  y={baseY}
                  width={barWidth}
                  height={baseH}
                  fill={isHovered ? '#94a3b8' : '#cbd5e1'}
                  rx={1.5}
                />
                {hiresH > 0 && (
                  <rect
                    x={x}
                    y={totalY}
                    width={barWidth}
                    height={hiresH}
                    fill={isHovered ? '#d97706' : '#f59e0b'}
                    rx={1.5}
                  />
                )}
              </g>
            );
          })}

          {/* MRR Dashed Line */}
          <path
            d={mrrPath}
            fill="none"
            stroke="#1e293b"
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />

          {/* Gross Profit Solid Line */}
          <path
            d={grossProfitPath}
            fill="none"
            stroke="#16a34a"
            strokeWidth={2.3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Break-Even Crossover Point */}
          {breakEvenMarker && (
            <g>
              <line
                x1={breakEvenMarker.x}
                x2={breakEvenMarker.x}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="#16a34a"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              <circle
                cx={breakEvenMarker.x}
                cy={breakEvenMarker.y}
                r={4.5}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
              <text
                x={Math.min(PAD.left + plotWidth - 4, Math.max(PAD.left + 4, breakEvenMarker.x))}
                y={PAD.top - 10}
                textAnchor={
                  breakEvenMarker.x > PAD.left + plotWidth - 75
                    ? 'end'
                    : breakEvenMarker.x < PAD.left + 75
                    ? 'start'
                    : 'middle'
                }
                className="fill-emerald-700 text-[10px] font-semibold"
              >
                Break-Even ({breakEvenMarker.label})
              </text>
            </g>
          )}

          {/* X Axis Labels */}
          {xTickIndices.map((idx) => (
            <text
              key={idx}
              x={xCenterForIndex(idx)}
              y={CHART_HEIGHT - 8}
              textAnchor={idx === 0 ? 'start' : idx === months.length - 1 ? 'end' : 'middle'}
              className="fill-slate-500 text-[10.5px] font-mono-tabular"
            >
              {months[idx]?.label}
            </text>
          ))}

          {/* Active Hover Dots */}
          {hoveredIdx !== null && activeRow && (
            <g>
              <circle
                cx={xCenterForIndex(hoveredIdx)}
                cy={yForValue(activeRow.grossProfit)}
                r={4.2}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
              <circle
                cx={xCenterForIndex(hoveredIdx)}
                cy={yForValue(activeRow.mrr)}
                r={3.2}
                fill="#1e293b"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          )}
        </svg>

        {/* Interactive Hover Tooltip positioned away from hovered side */}
        {hoveredIdx !== null && activeRow && (
          <div
            className={`pointer-events-none absolute top-9 bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-lg border border-slate-700 min-w-[210px] z-10 ${
              tooltipOnLeft ? 'left-14' : 'right-3'
            }`}
            role="status"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-700 pb-1 mb-1">
              <span className="font-semibold">
                Mo {activeRow.monthIndex} · {activeRow.fullLabel}
              </span>
              <span className="text-slate-300 font-mono-tabular">{activeRow.headcount} FTE</span>
            </div>
            <div className="space-y-0.5 font-mono-tabular">
              <div className="flex justify-between gap-4">
                <span className="text-slate-300">MRR</span>
                <span className="text-white">{formatCurrency(activeRow.mrr)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-300">Gross Profit</span>
                <span className="text-emerald-300">{formatCurrency(activeRow.grossProfit)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-300">Gross Burn</span>
                <span>{formatCurrency(activeRow.totalExpenses)}</span>
              </div>
              <div className="flex justify-between gap-4 pl-2 text-[11px] text-slate-400">
                <span>Planned Hires</span>
                <span>{formatCurrency(activeRow.plannedHiresPayroll)}</span>
              </div>
              <div className="flex justify-between gap-4 border-t border-slate-700 pt-1 mt-1">
                <span className="text-slate-200 font-sans">Net Burn</span>
                <span className={activeRow.netBurn <= 0 ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                  {activeRow.netBurn <= 0
                    ? `+${formatCurrency(Math.abs(activeRow.netBurn))} surplus`
                    : `-${formatCurrency(activeRow.netBurn)}/mo`}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
