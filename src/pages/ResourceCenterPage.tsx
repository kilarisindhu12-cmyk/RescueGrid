import { useState } from 'react';
import { Save } from 'lucide-react';
import { DemandInventoryComparison } from '../components/AnalyticsCharts';
import { severityTextClass } from '../components/StatusText';
import type { RescueGridState, ResourceItem } from '../types/rescuegrid';

interface ResourceCenterPageProps {
  state: RescueGridState;
  isBusy: boolean;
  onUpdateResource: (
    resourceId: string,
    availableQuantity: number,
    replenishmentLeadTimeDays: number,
  ) => Promise<void>;
}

export function ResourceCenterPage({
  state,
  isBusy,
  onUpdateResource,
}: ResourceCenterPageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState<number>(0);
  const [editLead, setEditLead] = useState<number>(3);

  const startEdit = (res: ResourceItem) => {
    setEditingId(res.id);
    setEditQty(res.availableQuantity);
    setEditLead(res.replenishmentLeadTimeDays);
  };

  const commitEdit = async (resourceId: string) => {
    await onUpdateResource(resourceId, editQty, editLead);
    setEditingId(null);
  };

  const criticalCount = state.resources.filter(
    (r) => r.shortageStatus === 'Critical Shortage',
  ).length;
  const warningCount = state.resources.filter(
    (r) => r.shortageStatus === 'Early Warning',
  ).length;

  return (
    <div className="space-y-6">
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-xs text-sky-400">
            Central Emergency Inventory · Days Remaining = Available Stock / Daily Consumption
          </div>
          <h1 className="text-xl font-semibold text-slate-100">
            Emergency Resource &amp; Shortage Center
          </h1>
          <p className="text-xs text-slate-400">
            Monitor food, drinking water, medical kits, rescue boats, and shelter supplies. Adjust
            available stock or replenishment lead time to observe early shortage warning triggers.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs font-mono">
          <div>
            <div className="text-slate-400">Critical Shortage</div>
            <div className="text-lg font-semibold text-red-400">{criticalCount} items</div>
          </div>
          <div>
            <div className="text-slate-400">Early Warning</div>
            <div className="text-lg font-semibold text-amber-400">{warningCount} items</div>
          </div>
        </div>
      </section>

      {/* Inventory Table with Live Editing */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-200">
            Tracked Relief Inventory (7 Core Categories)
          </h2>
          <span className="text-xs text-slate-400">
            Warning triggered when Days Remaining &lt; Replenishment Lead Time
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Resource Name</th>
                <th className="py-2.5 pr-4 font-medium text-right">Available</th>
                <th className="py-2.5 pr-4 font-medium text-right">Required</th>
                <th className="py-2.5 pr-4 font-medium text-right">Allocated</th>
                <th className="py-2.5 pr-4 font-medium text-right">Daily Burn</th>
                <th className="py-2.5 pr-4 font-medium text-right">Lead Time</th>
                <th className="py-2.5 pr-4 font-medium text-right">Days Remaining</th>
                <th className="py-2.5 pr-4 font-medium">Shortage Status</th>
                <th className="py-2.5 font-medium text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.resources.map((res) => {
                const isEditing = editingId === res.id;
                return (
                  <tr key={res.id} className="hover:bg-slate-900/40">
                    <td className="py-3 pr-4 font-medium text-slate-100">
                      {res.name}{' '}
                      <span className="text-slate-500 font-normal">({res.unit})</span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-right text-sky-300">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editQty}
                          onChange={(e) => setEditQty(Math.max(0, Number(e.target.value)))}
                          className="w-24 px-2 py-1 text-right bg-[var(--eoc-inset)] border border-sky-500 rounded text-slate-100"
                        />
                      ) : (
                        res.availableQuantity.toLocaleString()
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-right text-slate-300">
                      {res.requiredQuantity.toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-mono text-right text-teal-400">
                      {res.allocatedQuantity.toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-mono text-right text-slate-300">
                      {res.dailyConsumption}/d
                    </td>
                    <td className="py-3 pr-4 font-mono text-right text-slate-300">
                      {isEditing ? (
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={editLead}
                          onChange={(e) => setEditLead(Math.max(1, Number(e.target.value)))}
                          className="w-16 px-2 py-1 text-right bg-[var(--eoc-inset)] border border-sky-500 rounded text-slate-100"
                        />
                      ) : (
                        `${res.replenishmentLeadTimeDays}d`
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-right font-semibold text-slate-100">
                      {res.daysRemaining}d
                    </td>
                    <td
                      className={`py-3 pr-4 font-mono font-semibold whitespace-nowrap ${severityTextClass(
                        res.shortageStatus,
                      )}`}
                    >
                      {res.shortageStatus}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => commitEdit(res.id)}
                            className="px-2.5 py-1 text-xs bg-sky-600 hover:bg-sky-500 text-white rounded flex items-center gap-1"
                          >
                            <Save className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(res)}
                          className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded transition-colors"
                        >
                          Edit Stock
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Demand vs Available Visualization */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
          Available Stock vs Estimated Scenario Requirement
        </h2>
        <DemandInventoryComparison resources={state.resources} />
      </section>
    </div>
  );
}
