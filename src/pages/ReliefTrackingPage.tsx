import { useState } from 'react';
import { Check, RotateCcw, Truck, X } from 'lucide-react';
import { formatShortTime, orderStepIndex, severityTextClass } from '../components/StatusText';
import type { RescueGridState } from '../types/rescuegrid';

interface ReliefTrackingPageProps {
  state: RescueGridState;
  isBusy: boolean;
  onPlanDecision: (
    action: 'approve' | 'reject' | 'revise',
    reviewerNote: string,
  ) => Promise<void>;
  onAdvanceOrder: (orderId: string) => Promise<void>;
}

const TRACK_STAGES = [
  'Proposed',
  'Awaiting Approval',
  'Approved',
  'Preparing',
  'Dispatched',
  'In Transit',
  'Delivered',
];

export function ReliefTrackingPage({
  state,
  isBusy,
  onPlanDecision,
  onAdvanceOrder,
}: ReliefTrackingPageProps) {
  const [reviewerNote, setReviewerNote] = useState('');
  const plan = state.plan;
  const isApproved = plan?.approvalStatus === 'Approved';

  return (
    <div className="space-y-6">
      {/* Human-in-the-Loop Approval Panel */}
      {plan && (
        <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-mono text-sky-400">{plan.planId}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">Incident {plan.incidentId}</span>
                <span aria-hidden="true">·</span>
                <span className={severityTextClass(plan.priorityLevel)}>
                  {plan.priorityLevel} Priority
                </span>
                <span aria-hidden="true">·</span>
                <span>Decision-Support Prototype (Does Not Dispatch Real Services)</span>
              </div>
              <h1 className="text-xl font-semibold text-slate-100">
                Human-in-the-Loop Emergency Plan Approval
              </h1>
              <p className="text-xs text-slate-400">
                Only human-approved plans advance into the simulated relief-order fulfillment
                workflow.
              </p>
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-400">Current Approval State</div>
              <div
                className={`text-lg font-mono font-semibold ${severityTextClass(
                  plan.approvalStatus,
                )}`}
              >
                {plan.approvalStatus}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 bg-[var(--eoc-inset)] border border-slate-800/80 rounded space-y-2">
              <div className="font-semibold text-slate-200">Target Communities</div>
              <ul className="space-y-1 text-slate-300">
                {plan.targetCommunities.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 bg-[var(--eoc-inset)] border border-slate-800/80 rounded space-y-2">
              <div className="font-semibold text-slate-200">Agent Recommendations</div>
              <ul className="space-y-1.5 text-slate-300">
                {plan.agentRecommendations.map((rec, i) => (
                  <li key={i}>• {rec}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 bg-[var(--eoc-inset)] border border-slate-800/80 rounded space-y-2">
              <div className="font-semibold text-amber-400">Risk &amp; Shortage Warnings</div>
              <ul className="space-y-1.5 text-slate-300">
                {plan.riskWarnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="text-xs text-slate-300">
            <span className="text-slate-400">Latest Commander Note: </span>
            {plan.reviewerNote}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <input
              type="text"
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="Commander authorization / revision note..."
              className="flex-1 min-w-[240px] px-3 py-2 text-xs bg-[var(--eoc-inset)] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onPlanDecision('approve', reviewerNote)}
              className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              Approve Plan
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onPlanDecision('revise', reviewerNote)}
              className="px-4 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Request Revision
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onPlanDecision('reject', reviewerNote)}
              className="px-4 py-2 text-xs font-medium bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Reject Plan
            </button>
          </div>
        </section>
      )}

      {/* Relief Order Fulfillment Tracking */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">
              Relief Operations Order Pipeline (Simulated Tracking)
            </h2>
            <p className="text-xs text-slate-400">
              Workflow: Proposed → Awaiting Approval → Approved → Preparing → Dispatched → In
              Transit → Delivered
            </p>
          </div>
          {!isApproved && (
            <span className="text-xs font-mono text-amber-400">
              Approve Plan above to unlock simulated dispatch
            </span>
          )}
        </div>

        <div className="divide-y divide-slate-800/70">
          {state.orders.map((order) => {
            const stepIdx = orderStepIndex(order.status);
            const canAdvance = isApproved && order.status !== 'Delivered' && order.status !== 'Rejected';

            return (
              <div key={order.orderId} className="py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-sky-400">
                        {order.orderId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-100">
                        {order.destinationName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-mono font-semibold ${severityTextClass(order.status)}`}>
                        {order.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      Supplies: {order.allocatedSuppliesSummary}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Warehouse: {order.warehouseName} · {order.distanceKm} km · Est.{' '}
                      {order.estimatedDurationMinutes} min · Updated {formatShortTime(order.lastUpdate)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAdvance || isBusy}
                    onClick={() => onAdvanceOrder(order.orderId)}
                    className="px-3.5 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    {order.status === 'Delivered'
                      ? 'Delivered (Simulated)'
                      : 'Advance Simulated Status'}
                  </button>
                </div>

                {/* Progress Step Bar */}
                <div className="grid grid-cols-7 gap-1 pt-1">
                  {TRACK_STAGES.map((stage, idx) => {
                    const active = stepIdx >= idx && order.status !== 'Rejected';
                    return (
                      <div key={stage} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-xs transition-colors ${
                            order.status === 'Rejected'
                              ? 'bg-red-900/50'
                              : active
                                ? 'bg-teal-400'
                                : 'bg-slate-800'
                          }`}
                        />
                        <div
                          className={`text-[10px] truncate ${
                            active ? 'text-slate-200 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {stage}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delivery Tracking Audit Log */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2">
          Simulated Delivery &amp; Approval Audit Trail
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Timestamp</th>
                <th className="py-2 pr-4 font-medium">Order ID</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">Mode</th>
                <th className="py-2 font-medium">Event Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.trackingEvents.slice(0, 20).map((evt) => (
                <tr key={evt.id} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-4 font-mono text-slate-400 whitespace-nowrap">
                    {formatShortTime(evt.timestamp)}
                  </td>
                  <td className="py-2 pr-4 font-mono text-sky-400 whitespace-nowrap">
                    {evt.orderId}
                  </td>
                  <td className={`py-2 pr-4 font-mono whitespace-nowrap ${severityTextClass(evt.status)}`}>
                    {evt.status}
                  </td>
                  <td className="py-2 pr-4 text-slate-400 whitespace-nowrap">
                    {evt.isSimulated ? 'Simulated Prototype' : 'Verified'}
                  </td>
                  <td className="py-2 text-slate-300">{evt.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
