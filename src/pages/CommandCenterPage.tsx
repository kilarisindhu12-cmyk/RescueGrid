import { ArrowRight, ShieldAlert } from 'lucide-react';
import { EocMap } from '../components/EocMap';
import { formatShortTime, severityTextClass } from '../components/StatusText';
import type { RescueGridState } from '../types/rescuegrid';

export type NavPage =
  | 'command'
  | 'twin'
  | 'council'
  | 'resources'
  | 'logistics'
  | 'analytics'
  | 'tracking';

interface CommandCenterPageProps {
  state: RescueGridState;
  onNavigate: (page: NavPage) => void;
}

export function CommandCenterPage({ state, onNavigate }: CommandCenterPageProps) {
  const zones = state.locations
    .filter((l) => l.category === 'affected_zone')
    .sort((a, b) => a.priorityRank - b.priorityRank);
  const shortageItems = state.resources.filter((r) => r.shortageStatus !== 'Nominal');
  const criticalZones = zones.filter((z) => z.riskLevel === 'Critical');

  return (
    <div className="space-y-6">
      {/* Situation Header */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className={severityTextClass(state.incident.severity)}>
                {state.incident.severity} Severity
              </span>
              <span aria-hidden="true">·</span>
              <span>{state.incident.disasterType}</span>
              <span aria-hidden="true">·</span>
              <span>{state.incident.region}</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-400">{state.incident.dataSourceLabel}</span>
            </div>
            <h1 className="text-xl font-semibold text-slate-100">{state.incident.title}</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {state.incident.situationSummary}
            </p>
            <p className="text-xs text-slate-400">{state.incident.weatherContext}</p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('twin')}
              className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Configure Twin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tracking')}
              className="px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              Review Plan Approval
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4">
          <div className="text-xs text-slate-400">Affected Population (Simulated)</div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-slate-100">
            {state.incident.affectedPopulation.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Across {zones.length} mapped communities
          </div>
        </div>

        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4">
          <div className="text-xs text-slate-400">Critical &amp; High Risk Zones</div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-red-400">
            {criticalZones.length} Critical
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Top priority: {zones[0]?.name ?? 'N/A'} ({zones[0]?.riskScore ?? 0}/100)
          </div>
        </div>

        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4">
          <div className="text-xs text-slate-400">Predicted Resource Shortages</div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-amber-400">
            {shortageItems.length} / {state.resources.length} Lines
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Lead time threshold: {state.incident.replenishmentLeadTimeDays} days
          </div>
        </div>

        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4">
          <div className="text-xs text-slate-400">Response Plan Gate</div>
          <div
            className={`mt-1.5 text-2xl font-mono font-semibold ${severityTextClass(
              state.plan?.approvalStatus ?? 'Awaiting Approval',
            )}`}
          >
            {state.plan?.approvalStatus ?? 'Pending'}
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono">
            {state.plan?.planId ?? 'N/A'} · {state.orders.length} relief orders
          </div>
        </div>
      </section>

      {/* Main Tactical Split: Map + Priority & Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Tactical Operations Map (Simulated Zone Overlay)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('logistics')}
              className="text-xs text-sky-400 hover:text-sky-300 transition-colors"
            >
              Open Logistics Command
            </button>
          </div>
          <EocMap
            locations={state.locations}
            routes={state.routes}
            heightClass="h-[430px]"
          />
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Early Shortage Warnings */}
          <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-2.5">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                Early Shortage &amp; Access Warnings
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Manage Stock
              </button>
            </div>

            {shortageItems.length === 0 ? (
              <p className="text-xs text-emerald-400">
                All tracked resource stocks exceed replenishment lead time.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {shortageItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-medium text-slate-200">{item.name}</div>
                      <div className="text-slate-400 font-mono">
                        Avail {item.availableQuantity.toLocaleString()} {item.unit} · Burn{' '}
                        {item.dailyConsumption}/day
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono font-semibold ${severityTextClass(item.shortageStatus)}`}>
                        {item.daysRemaining}d remaining
                      </div>
                      <div className="text-[11px] text-slate-400">{item.shortageStatus}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Community Priority Ranking */}
          <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-2.5">
              <h2 className="text-sm font-semibold text-slate-200">
                Ranked Community Priorities
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('council')}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Agent Council
              </button>
            </div>

            <div className="divide-y divide-slate-800/70">
              {zones.map((z) => (
                <div
                  key={z.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-200">
                      #{z.priorityRank} {z.name}
                    </div>
                    <div className="text-slate-400">
                      Pop {z.population.toLocaleString()} · {z.roadStatus}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className={`font-semibold ${severityTextClass(z.riskLevel)}`}>
                      {z.riskScore}/100 {z.riskLevel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Agent Execution Log */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800/70 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-200">
            Swarm Execution &amp; Decision Log
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Run {state.simulationRuns[0]?.runId ?? 'ACTIVE'} · 7 Agents Executed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Time</th>
                <th className="py-2 pr-4 font-medium">Agent</th>
                <th className="py-2 pr-4 font-medium">Severity</th>
                <th className="py-2 font-medium">Decision Record</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.agentLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-4 font-mono text-slate-400 whitespace-nowrap">
                    {formatShortTime(log.timestamp)}
                  </td>
                  <td className="py-2 pr-4 font-medium text-slate-200 whitespace-nowrap">
                    A{log.agentNumber} · {log.agentName}
                  </td>
                  <td
                    className={`py-2 pr-4 font-mono whitespace-nowrap ${
                      log.level === 'CRITICAL'
                        ? 'text-red-400'
                        : log.level === 'WARNING'
                          ? 'text-amber-400'
                          : log.level === 'NEGOTIATION'
                            ? 'text-teal-400'
                            : 'text-sky-400'
                    }`}
                  >
                    {log.level}
                  </td>
                  <td className="py-2 text-slate-300">{log.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Connected API & Data Sources */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-200">
            Integrated APIs &amp; Data Sources
          </h2>
          <span className="text-xs text-slate-400">
            Keys managed server-side via environment secrets · Safe fallback active when unset
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              name: 'Google Gemini API',
              purpose: 'Agent 5 Negotiation Reasoning',
              active: state.integrations.geminiConfigured,
              fallbackText: 'Fallback (Deterministic)',
            },
            {
              name: 'OpenRouter API',
              purpose: 'Secondary LLM Council Route',
              active: state.integrations.openRouterConfigured,
              fallbackText: 'Ready (Configure Key)',
            },
            {
              name: 'OpenWeatherMap API',
              purpose: 'Live Meteorological Context',
              active: state.integrations.openWeatherConfigured,
              fallbackText: 'Simulated Weather',
            },
            {
              name: 'NASA FIRMS API',
              purpose: 'VIIRS Thermal Anomaly Scan',
              active: state.integrations.nasaFirmsConfigured,
              fallbackText: 'Simulated Baseline',
            },
            {
              name: 'OSRM Routing Engine',
              purpose: 'Road Distance & Detour Polylines',
              active: (state.integrations.osrmActiveRoutesCount ?? 0) > 0,
              fallbackText: 'Fallback Demo Routes',
            },
            {
              name: 'OpenStreetMap Tiles',
              purpose: 'Tactical Geospatial Basemap',
              active: true,
              fallbackText: 'Active',
            },
            {
              name: 'Supabase REST Sync',
              purpose: 'Optional Cloud Plan Mirror',
              active: state.integrations.supabaseConfigured,
              fallbackText: 'SQLite Local Primary',
            },
            {
              name: 'Local SQLite Engine',
              purpose: '10-Table Operational Store',
              active: true,
              fallbackText: 'Active',
            },
          ].map((item) => (
            <div
              key={item.name}
              className="p-3 bg-[var(--eoc-inset)] border border-slate-800/80 rounded-md space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-200">{item.name}</span>
                <span
                  className={`font-mono text-[11px] ${
                    item.active ? 'text-teal-400' : 'text-slate-400'
                  }`}
                >
                  {item.active ? 'Connected' : item.fallbackText}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">{item.purpose}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
