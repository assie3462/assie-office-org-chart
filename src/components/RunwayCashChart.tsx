import React, { useMemo, useState } from 'react';
import { formatCurrency, type MonthlyProjection, type RunwaySummary } from '../lib/financialModel';

interface RunwayCashChartProps {
  months: MonthlyProjection[];
  runway: RunwaySummary;
  baselineMonths?: MonthlyProjection[] | null;
  baselineLabel?: string;
}

const CHART_WIDTH = 520;
const CHART_HEIGHT = 252;
const PAD = { top: 38, right: 16, bottom: 32, left: 58 };

export const RunwayCashChart: React.FC<RunwayCashChartProps> = ({
  months,
  runway,
  baselineMonths,
  baselineLabel = 'Seed Baseline',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const plotWidth = CHART_WIDTH - PAD.left - PAD.right;
  const plotHeight = CHART_HEIGHT - PAD.top - PAD.bottom;

  const { minVal, maxVal, yTicks } = useMemo(() => {
    const values: number[] = [0];
    for (const m of months) values.push(m.endingCash);
    if (baselineMonths) {
      for (const m of baselineMonths) values.push(m.endingCash);
    }
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values, 100_000);
    const span = Math.max(100_000, rawMax - rawMin);
    const niceMax = rawMax + span * 0.1;
    const niceMin = rawMin < 0 ? rawMin - span * 0.08 : 0;

    const tickCount = 5;
    const ticks: number[] = [];
    for (let i = 0; i < tickCount; i++) {
      ticks.push(niceMin + ((niceMax - niceMin) * i) / (tickCount - 1));
    }
    return { minVal: niceMin, maxVal: niceMax, yTicks: ticks };
  }, [months, baselineMonths]);

  const xForIndex = (idx: number) => {
    if (months.length <= 1) return PAD.left;
    return PAD.left + (idx / (months.length - 1)) * plotWidth;
  };

  const yForValue = (val: number) => {
    const ratio = (val - minVal) / (maxVal - minVal || 1);
    return PAD.top + plotHeight - ratio * plotHeight;
  };

  const zeroY = yForValue(0);

  const cashPath = useMemo(() => {
    if (months.length === 0) return '';
    return months
      .map((m, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(m.endingCash).toFixed(1)}`)
      .join(' ');
  }, [months, minVal, maxVal]);

  const cashAreaPath = useMemo(() => {
    if (months.length === 0) return '';
    const firstX = xForIndex(0).toFixed(1);
    const lastX = xForIndex(months.length - 1).toFixed(1);
    const clampedZeroY = Math.min(PAD.top + plotHeight, Math.max(PAD.top, zeroY)).toFixed(1);
    return `${cashPath} L ${lastX} ${clampedZeroY} L ${firstX} ${clampedZeroY} Z`;
  }, [cashPath, months, zeroY]);

  const baselinePath = useMemo(() => {
    if (!baselineMonths || baselineMonths.length === 0) return '';
    return baselineMonths
      .slice(0, months.length)
      .map((m, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(m.endingCash).toFixed(1)}`)
      .join(' ');
  }, [baselineMonths, months.length, minVal, maxVal]);

  const zeroCashPoint = useMemo(() => {
    if (!runway.zeroCashInHorizon || runway.zeroCashMonthIndex === null) return null;
    const idx = runway.zeroCashMonthIndex - 1;
    if (idx < 0 || idx >= months.length) return null;
    return {
      idx,
      x: xForIndex(idx),
      label: months[idx].label,
    };
  }, [runway, months]);

  const breakEvenPoint = useMemo(() => {
    if (!runway.breakEvenInHorizon || runway.breakEvenMonthIndex === null) return null;
    const idx = runway.breakEvenMonthIndex - 1;
    if (idx < 0 || idx >= months.length) return null;
    return {
      idx,
      x: xForIndex(idx),
      y: yForValue(months[idx].endingCash),
      label: months[idx].label,
    };
  }, [runway, months, minVal, maxVal]);

  const markersOverlap =
    zeroCashPoint !== null &&
    breakEvenPoint !== null &&
    Math.abs(zeroCashPoint.x - breakEvenPoint.x) < 135;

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
  const activeBaselineRow =
    hoveredIdx !== null && baselineMonths ? baselineMonths[hoveredIdx] : null;

  const tooltipOnLeft = hoveredIdx !== null && hoveredIdx >= Math.floor(months.length / 2);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_WIDTH;
    const clamped = Math.max(PAD.left, Math.min(PAD.left + plotWidth, relX));
    const idx = Math.round(((clamped - PAD.left) / plotWidth) * (months.length - 1));
    setHoveredIdx(Math.max(0, Math.min(months.length - 1, idx)));
  };

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between"
      data-testid="runway-cash-chart"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Cash Balance &amp; Runway Trajectory
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ending cash vs. $0 floor
            {runway.zeroCashInHorizon
              ? ` · Zero-cash ${runway.zeroCashDateLabel}`
              : runway.breakEvenMonthIndex
              ? ` · Break-even ${runway.breakEvenDateLabel}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-900 inline-block" aria-hidden="true" />
            <span>Cash</span>
          </span>
          {baselineMonths && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block"
                aria-hidden="true"
              />
              <span>{baselineLabel}</span>
            </span>
          )}
          {zeroCashPoint && (
            <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-red-600 inline-block" aria-hidden="true" />
              <span>Zero-Cash</span>
            </span>
          )}
          {breakEvenPoint && (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" aria-hidden="true" />
              <span>Break-Even</span>
            </span>
          )}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label={`Cash balance chart showing ${runway.runwayDisplay} runway and ${runway.zeroCashDateLabel} zero-cash date`}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="cashAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {yTicks.map((tick, idx) => {
            const y = yForValue(tick);
            const isZero = Math.abs(tick) < 1;
            return (
              <g key={idx}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotWidth}
                  y1={y}
                  y2={y}
                  stroke={isZero ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={isZero ? 1.2 : 1}
                  strokeDasharray={isZero ? undefined : '2 3'}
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

          {/* Deficit shading below $0 */}
          {minVal < 0 && (
            <rect
              x={PAD.left}
              y={zeroY}
              width={plotWidth}
              height={Math.max(0, PAD.top + plotHeight - zeroY)}
              fill="#dc2626"
              fillOpacity={0.05}
            />
          )}

          {/* Zero Line Emphasis */}
          <line
            x1={PAD.left}
            x2={PAD.left + plotWidth}
            y1={zeroY}
            y2={zeroY}
            stroke="#64748b"
            strokeWidth={1.25}
          />

          {/* Cash Area & Main Curve */}
          <path d={cashAreaPath} fill="url(#cashAreaGrad)" />

          {baselineMonths && baselinePath && (
            <path
              d={baselinePath}
              fill="none"
              stroke="#94a3b8"
              strokeWidth={1.6}
              strokeDasharray="5 4"
            />
          )}

          <path
            d={cashPath}
            fill="none"
            stroke="#0f172a"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Planned hire milestone dots on curve */}
          {months.map((m, i) =>
            m.newHiresCount > 0 ? (
              <circle
                key={`hire-dot-${m.monthIndex}`}
                cx={xForIndex(i)}
                cy={yForValue(m.endingCash)}
                r={3}
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth={1.6}
              />
            ) : null
          )}

          {/* Break-Even Marker */}
          {breakEvenPoint && (
            <g>
              <line
                x1={breakEvenPoint.x}
                x2={breakEvenPoint.x}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="#16a34a"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              <circle
                cx={breakEvenPoint.x}
                cy={breakEvenPoint.y}
                r={4.5}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
              <text
                x={Math.min(PAD.left + plotWidth - 4, Math.max(PAD.left + 4, breakEvenPoint.x))}
                y={markersOverlap ? PAD.top - 7 : PAD.top - 10}
                textAnchor={
                  breakEvenPoint.x > PAD.left + plotWidth - 75
                    ? 'end'
                    : breakEvenPoint.x < PAD.left + 75
                    ? 'start'
                    : 'middle'
                }
                className="fill-emerald-700 text-[10px] font-semibold"
              >
                Break-Even ({breakEvenPoint.label})
              </text>
            </g>
          )}

          {/* Zero-Cash Marker */}
          {zeroCashPoint && (
            <g>
              <line
                x1={zeroCashPoint.x}
                x2={zeroCashPoint.x}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="#dc2626"
                strokeWidth={1.4}
                strokeDasharray="4 3"
              />
              <circle
                cx={zeroCashPoint.x}
                cy={zeroY}
                r={4.5}
                fill="#dc2626"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
              <text
                x={
                  markersOverlap
                    ? Math.max(PAD.left + 4, zeroCashPoint.x - 4)
                    : Math.min(PAD.left + plotWidth - 4, Math.max(PAD.left + 4, zeroCashPoint.x))
                }
                y={markersOverlap ? PAD.top - 22 : PAD.top - 10}
                textAnchor={
                  markersOverlap
                    ? 'end'
                    : zeroCashPoint.x > PAD.left + plotWidth - 75
                    ? 'end'
                    : zeroCashPoint.x < PAD.left + 75
                    ? 'start'
                    : 'middle'
                }
                className="fill-red-700 text-[10px] font-semibold"
              >
                Zero Cash ({zeroCashPoint.label})
              </text>
            </g>
          )}

          {/* X Axis Labels */}
          {xTickIndices.map((idx) => (
            <text
              key={idx}
              x={xForIndex(idx)}
              y={CHART_HEIGHT - 8}
              textAnchor={idx === 0 ? 'start' : idx === months.length - 1 ? 'end' : 'middle'}
              className="fill-slate-500 text-[10.5px] font-mono-tabular"
            >
              {months[idx]?.label}
            </text>
          ))}

          {/* Hover Crosshair */}
          {hoveredIdx !== null && activeRow && (
            <g>
              <line
                x1={xForIndex(hoveredIdx)}
                x2={xForIndex(hoveredIdx)}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="#334155"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={xForIndex(hoveredIdx)}
                cy={yForValue(activeRow.endingCash)}
                r={4.5}
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
            </g>
          )}
        </svg>

        {/* Interactive Hover Tooltip positioned away from hovered side */}
        {hoveredIdx !== null && activeRow && (
          <div
            className={`pointer-events-none absolute top-9 bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-lg border border-slate-700 min-w-[205px] z-10 ${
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
                <span className="text-slate-300">Ending Cash</span>
                <span className={activeRow.endingCash <= 0 ? 'text-red-300 font-semibold' : 'text-white font-semibold'}>
                  {formatCurrency(activeRow.endingCash)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-300">Net Burn</span>
                <span className={activeRow.netBurn <= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                  {activeRow.netBurn <= 0
                    ? `+${formatCurrency(Math.abs(activeRow.netBurn))}`
                    : `-${formatCurrency(activeRow.netBurn)}`}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-300">MRR</span>
                <span>{formatCurrency(activeRow.mrr)}</span>
              </div>
              {activeBaselineRow && (
                <div className="flex justify-between gap-4 border-t border-slate-700 pt-1 mt-1 text-slate-300">
                  <span>{baselineLabel}</span>
                  <span>{formatCurrency(activeBaselineRow.endingCash)}</span>
                </div>
              )}
              {activeRow.newHiresRoles.length > 0 && (
                <div className="border-t border-slate-700 pt-1 mt-1 text-[11px] text-slate-200 font-sans">
                  + Hired: {activeRow.newHiresRoles.join(', ')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
