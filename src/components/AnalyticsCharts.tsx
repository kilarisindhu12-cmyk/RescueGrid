import { useState } from 'react';
import type { LocationNode, PredictiveForecast, ResourceItem } from '../types/rescuegrid';
import { severityMarkerColor } from './StatusText';

interface DepletionChartProps {
  forecasts: PredictiveForecast[];
}

const SERIES_COLORS = ['#38BDF8', '#14B8A6', '#F59E0B', '#EF4444'];

export function DepletionTrendChart({ forecasts }: DepletionChartProps) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const topFour = forecasts.slice(0, 4);

  if (topFour.length === 0) {
    return (
      <div className="p-6 text-sm text-slate-400">
        No forecast series available. Run a simulation to generate depletion curves.
      </div>
    );
  }

  const width = 640;
  const height = 240;
  const padLeft = 48;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const days = 10;
  const leadTime = topFour[0]?.replenishmentLeadTimeDays ?? 3;
  const leadX = padLeft + (Math.min(days, leadTime) / days) * plotW;

  // Normalize each series as % of initial available stock so food packets (2000) & rescue boats (5) can be compared clearly on one chart
  const getPoint = (forecast: PredictiveForecast, day: number) => {
    const point = forecast.projectionSeries[day];
    const pct =
      forecast.availableQuantity > 0
        ? Math.max(0, Math.min(100, (point.projectedStock / forecast.availableQuantity) * 100))
        : 0;
    const x = padLeft + (day / days) * plotW;
    const y = padTop + plotH - (pct / 100) * plotH;
    return { x, y, pct, raw: point.projectedStock };
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          {topFour.map((f, idx) => (
            <span key={f.resourceId} className="flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-0.5"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              {f.resourceName}
            </span>
          ))}
        </div>
        <span className="text-xs font-mono text-amber-400">
          Lead-time threshold: Day {leadTime}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Scenario-based 10-day resource depletion projection chart"
        >
          {/* Y-axis grid */}
          {[0, 25, 50, 75, 100].map((pct) => {
            const y = padTop + plotH - (pct / 100) * plotH;
            return (
              <g key={pct}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* Replenishment lead time vertical marker */}
          <line
            x1={leadX}
            y1={padTop}
            x2={leadX}
            y2={padTop + plotH}
            stroke="#F59E0B"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />

          {/* X-axis labels */}
          {Array.from({ length: days + 1 }).map((_, day) => {
            const x = padLeft + (day / days) * plotW;
            return (
              <text
                key={day}
                x={x}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {day === 0 ? 'Now' : `D+${day}`}
              </text>
            );
          })}

          {/* Series paths */}
          {topFour.map((forecast, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length];
            const pts = Array.from({ length: days + 1 }).map((_, d) => getPoint(forecast, d));
            const dAttr = pts
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ');
            return (
              <g key={forecast.resourceId}>
                <path d={dAttr} fill="none" stroke={color} strokeWidth={2.2} />
                {pts.map((p, d) => (
                  <circle
                    key={d}
                    cx={p.x}
                    cy={p.y}
                    r={hoveredDay === d ? 4.5 : 2.5}
                    fill={color}
                  />
                ))}
              </g>
            );
          })}

          {/* Interactive hover columns */}
          {Array.from({ length: days + 1 }).map((_, day) => {
            const x = padLeft + (day / days) * plotW;
            const colW = plotW / days;
            return (
              <rect
                key={day}
                x={x - colW / 2}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
              />
            );
          })}
        </svg>

        {hoveredDay !== null && (
          <div className="mt-2 flex flex-wrap items-center gap-4 px-3 py-2 bg-[var(--eoc-inset)] border border-slate-700/70 rounded text-xs">
            <span className="font-mono font-semibold text-slate-200">
              {hoveredDay === 0 ? 'Current Stock' : `Day +${hoveredDay} Estimate`}:
            </span>
            {topFour.map((f, idx) => {
              const p = f.projectionSeries[hoveredDay];
              return (
                <span key={f.resourceId} className="font-mono text-slate-300">
                  <span style={{ color: SERIES_COLORS[idx % SERIES_COLORS.length] }}>
                    {f.resourceName}:
                  </span>{' '}
                  {p?.projectedStock.toLocaleString()} {f.unit}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function DemandInventoryComparison({ resources }: { resources: ResourceItem[] }) {
  return (
    <div className="space-y-3.5">
      {resources.map((res) => {
        const maxVal = Math.max(res.availableQuantity, res.requiredQuantity, 1);
        const availPct = Math.min(100, Math.round((res.availableQuantity / maxVal) * 100));
        const reqPct = Math.min(100, Math.round((res.requiredQuantity / maxVal) * 100));
        const deficit = Math.max(0, res.requiredQuantity - res.availableQuantity);

        return (
          <div key={res.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">{res.name}</span>
              <span className="font-mono text-slate-400">
                Avail <strong className="text-sky-300">{res.availableQuantity.toLocaleString()}</strong>{' '}
                / Req <strong className="text-slate-200">{res.requiredQuantity.toLocaleString()}</strong>{' '}
                {res.unit}
                {deficit > 0 && (
                  <span className="text-red-400"> · Deficit {deficit.toLocaleString()}</span>
                )}
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full bg-slate-900 rounded overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${availPct}%` }}
                />
              </div>
              <div className="h-1.5 w-full bg-slate-900 rounded overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    deficit > 0 ? 'bg-red-500/80' : 'bg-teal-500/80'
                  }`}
                  style={{ width: `${reqPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-5 pt-1 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2 bg-sky-500 inline-block rounded-xs" /> Available Stock
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2 bg-red-500/80 inline-block rounded-xs" /> Required Demand (Deficit)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2 bg-teal-500/80 inline-block rounded-xs" /> Required Demand (Covered)
        </span>
      </div>
    </div>
  );
}

export function CommunityRiskChart({ locations }: { locations: LocationNode[] }) {
  const zones = locations
    .filter((l) => l.category === 'affected_zone')
    .sort((a, b) => b.riskScore - a.riskScore);

  return (
    <div className="space-y-3">
      {zones.map((z) => {
        const color = severityMarkerColor(z.riskLevel);
        return (
          <div key={z.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200 truncate pr-3">
                #{z.priorityRank} {z.name}
              </span>
              <span className="font-mono whitespace-nowrap" style={{ color }}>
                {z.riskScore}/100 · {z.riskLevel} · {z.population.toLocaleString()} pop
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-900 rounded overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${z.riskScore}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
