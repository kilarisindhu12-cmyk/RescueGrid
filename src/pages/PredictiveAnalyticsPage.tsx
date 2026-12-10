import {
  CommunityRiskChart,
  DemandInventoryComparison,
  DepletionTrendChart,
} from '../components/AnalyticsCharts';
import { severityTextClass } from '../components/StatusText';
import type { RescueGridState } from '../types/rescuegrid';

interface PredictiveAnalyticsPageProps {
  state: RescueGridState;
}

export function PredictiveAnalyticsPage({ state }: PredictiveAnalyticsPageProps) {
  return (
    <div className="space-y-6">
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-1">
        <div className="text-xs text-amber-400">
          Scenario-Based Deterministic Estimates · Not Statistically Validated Historical Forecasts
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Predictive Shortage &amp; Risk Analytics
        </h1>
        <p className="text-xs text-slate-400">
          Models daily emergency burn rates, estimated depletion dates against replenishment lead
          times, community vulnerability scores, and projected procurement gaps.
        </p>
      </section>

      {/* Depletion Trend Chart */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-200">
            10-Day Resource Depletion Trajectory (% Remaining Stock)
          </h2>
          <span className="text-xs text-slate-400">
            Hover columns to inspect exact daily projected stock
          </span>
        </div>
        <DepletionTrendChart forecasts={state.forecasts} />
      </section>

      {/* Side-by-Side Analytics: Risk Comparison & Inventory Gap */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
            Community Risk Comparison
          </h2>
          <CommunityRiskChart locations={state.locations} />
        </div>

        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
            Demand vs Available Inventory
          </h2>
          <DemandInventoryComparison resources={state.resources} />
        </div>
      </section>

      {/* Estimated Shortage Dates & Replenishment Table */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
          Predicted Replenishment Requirements &amp; Estimated Exhaustion Dates
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Resource</th>
                <th className="py-2 pr-4 font-medium text-right">Available</th>
                <th className="py-2 pr-4 font-medium text-right">Daily Burn</th>
                <th className="py-2 pr-4 font-medium text-right">Days Remaining</th>
                <th className="py-2 pr-4 font-medium text-right">Lead Time</th>
                <th className="py-2 pr-4 font-medium">Est. Exhaustion Date</th>
                <th className="py-2 pr-4 font-medium text-right">Recommended Replenishment</th>
                <th className="py-2 font-medium">Forecast Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.forecasts.map((f) => (
                <tr key={f.resourceId} className="hover:bg-slate-900/40">
                  <td className="py-2.5 pr-4 font-medium text-slate-100">
                    {f.resourceName} <span className="text-slate-500 font-normal">({f.unit})</span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-slate-200">
                    {f.availableQuantity.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-slate-300">
                    {f.dailyConsumption}/d
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right font-semibold text-sky-300">
                    {f.daysRemaining}d
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-slate-400">
                    {f.replenishmentLeadTimeDays}d
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">
                    {f.estimatedShortageDate}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-teal-400">
                    +{f.replenishmentNeeded.toLocaleString()} {f.unit}
                  </td>
                  <td
                    className={`py-2.5 font-mono font-semibold whitespace-nowrap ${severityTextClass(
                      f.shortageStatus,
                    )}`}
                  >
                    {f.shortageStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
