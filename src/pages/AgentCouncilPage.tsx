import { useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { RescueGridState } from '../types/rescuegrid';

interface AgentCouncilPageProps {
  state: RescueGridState;
  isBusy: boolean;
  onRerunNegotiation: (operatorNote: string) => Promise<void>;
}

export function AgentCouncilPage({
  state,
  isBusy,
  onRerunNegotiation,
}: AgentCouncilPageProps) {
  const [operatorNote, setOperatorNote] = useState('');
  const negotiation = state.negotiation;

  const handleRerun = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRerunNegotiation(operatorNote);
  };

  return (
    <div className="space-y-6">
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-1">
            <div className="text-xs text-teal-400">
              Multi-Agent Reasoning · Deterministic Constraint Validation
            </div>
            <h1 className="text-xl font-semibold text-slate-100">
              AI Agent Council &amp; Resource Negotiation
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Inspect proposals from all seven specialized agents, review detected resource conflicts
              between urgency and lead-time warnings, and examine the constraint-verified final
              allocations. Inventory totals are deterministically locked so AI reasoning never
              exceeds verified stock.
            </p>
          </div>

          <div className="text-right text-xs font-mono space-y-1">
            <div className="text-slate-300">
              Engine:{' '}
              <span className="text-sky-400">
                {negotiation?.aiProvider === 'gemini-4-hydrogen'
                  ? 'Gemini API + Deterministic Caps'
                  : negotiation?.aiProvider === 'openrouter-llm'
                    ? 'OpenRouter API + Deterministic Caps'
                    : 'Deterministic Negotiation'}
              </span>
            </div>
            <div className="text-emerald-400 flex items-center justify-end gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Inventory Cap Check: {negotiation?.constraintVerified ? 'Verified' : 'Checked'}
            </div>
          </div>
        </div>
      </section>

      {/* Seven Specialized Agents Grid */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">
          Seven Specialized Agent Proposals
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.proposals.map((agent) => (
            <div
              key={agent.id}
              className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-sky-400">Agent 0{agent.agentNumber}</span>
                  <span className="text-slate-400">{agent.confidenceLabel}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-100">{agent.agentName}</h3>
                <div className="text-xs text-teal-400">{agent.roleTitle}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{agent.summary}</p>
              </div>

              <div className="pt-2.5 border-t border-slate-800/70 space-y-1 text-[11px]">
                <div className="text-slate-400">
                  <span className="text-slate-500">Inputs:</span> {agent.inputsSummary}
                </div>
                <div className="text-slate-300">
                  <span className="text-slate-500">Outputs:</span> {agent.outputsSummary}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Negotiation Chamber */}
      {negotiation && (
        <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="space-y-1 max-w-3xl">
              <h2 className="text-base font-semibold text-slate-100">
                Agent 5 Negotiation Synthesis &amp; Conflict Resolution
              </h2>
              <p className="text-xs text-slate-400">{negotiation.aiNotice}</p>
              <p className="text-sm text-slate-200 pt-1 leading-relaxed">
                {negotiation.overallRationale}
              </p>
            </div>

            <form onSubmit={handleRerun} className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="text"
                value={operatorNote}
                onChange={(e) => setOperatorNote(e.target.value)}
                placeholder="Optional negotiation directive..."
                className="px-3 py-2 text-xs bg-[var(--eoc-inset)] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 w-64"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="px-3.5 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                Re-Evaluate Reasoning
              </button>
            </form>
          </div>

          {/* Detected Conflicts */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Detected Inter-Agent Conflicts ({negotiation.conflictsDetected.length})
            </h3>

            {negotiation.conflictsDetected.length === 0 ? (
              <p className="text-xs text-emerald-400">
                No severe resource conflicts detected under current stock parameters.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {negotiation.conflictsDetected.map((conflict) => (
                  <div key={conflict.id} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-medium text-slate-100 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        {conflict.topic}
                      </div>
                      <div className="text-xs font-mono text-teal-400">
                        Initial: {conflict.resourceAgentProposal.toLocaleString()} → Final:{' '}
                        <strong>{conflict.revisedAllocation.toLocaleString()}</strong> (Total Cap{' '}
                        {conflict.availableCap.toLocaleString()})
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 bg-[var(--eoc-inset)] border border-slate-800/80 rounded">
                        <div className="text-sky-400 font-medium mb-1">
                          Resource Agent Proposal
                        </div>
                        <div className="text-slate-300">
                          Proposed {conflict.resourceAgentProposal.toLocaleString()} units for{' '}
                          {conflict.zoneName} based on population share.
                        </div>
                      </div>

                      <div className="p-3 bg-[var(--eoc-inset)] border border-slate-800/80 rounded">
                        <div className="text-amber-400 font-medium mb-1">
                          Risk Agent Escalation
                        </div>
                        <div className="text-slate-300">{conflict.riskAgentRecommendation}</div>
                      </div>

                      <div className="p-3 bg-[var(--eoc-inset)] border border-slate-800/80 rounded">
                        <div className="text-red-400 font-medium mb-1">
                          Prediction Agent Warning
                        </div>
                        <div className="text-slate-300">{conflict.predictionAgentWarning}</div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-200 bg-slate-900/50 border border-slate-800/70 rounded px-3 py-2">
                      <span className="text-teal-400 font-medium">Negotiation Compromise: </span>
                      {conflict.rationale}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Final Negotiated Allocations Table */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Final Negotiated Resource Matrix (Verified Within Available Stock)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-4 font-medium">Community Zone</th>
                    <th className="py-2 pr-4 font-medium">Resource</th>
                    <th className="py-2 pr-4 font-medium text-right">Initial Proposal</th>
                    <th className="py-2 pr-4 font-medium text-right">Final Negotiated</th>
                    <th className="py-2 pr-4 font-medium text-right">Variance</th>
                    <th className="py-2 font-medium text-right">Total Stock Cap</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {negotiation.revisedAllocations.slice(0, 15).map((row, idx) => {
                    const delta = row.negotiatedFinal - row.initialProposed;
                    return (
                      <tr
                        key={`${row.locationId}-${row.resourceId}-${idx}`}
                        className="hover:bg-slate-900/40"
                      >
                        <td className="py-2 pr-4 text-slate-200">{row.locationName}</td>
                        <td className="py-2 pr-4 text-slate-300">{row.resourceName}</td>
                        <td className="py-2 pr-4 font-mono text-right text-slate-400">
                          {row.initialProposed.toLocaleString()}
                        </td>
                        <td className="py-2 pr-4 font-mono text-right font-semibold text-sky-300">
                          {row.negotiatedFinal.toLocaleString()}
                        </td>
                        <td
                          className={`py-2 pr-4 font-mono text-right ${
                            delta > 0
                              ? 'text-teal-400'
                              : delta < 0
                                ? 'text-amber-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </td>
                        <td className="py-2 font-mono text-right text-slate-400">
                          {row.availableInventoryCap.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
