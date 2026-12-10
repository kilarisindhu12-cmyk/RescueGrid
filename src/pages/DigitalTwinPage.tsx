import { useEffect, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { EocMap } from '../components/EocMap';
import { formatShortTime, severityTextClass } from '../components/StatusText';
import type {
  DigitalTwinConfig,
  DisasterType,
  RescueGridState,
  SeverityLevel,
} from '../types/rescuegrid';

interface DigitalTwinPageProps {
  state: RescueGridState;
  isSimulating: boolean;
  onRunSimulation: (config: DigitalTwinConfig) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function DigitalTwinPage({
  state,
  isSimulating,
  onRunSimulation,
  onResetDemo,
}: DigitalTwinPageProps) {
  const [scenarioName, setScenarioName] = useState(state.incident.title);
  const [disasterType, setDisasterType] = useState<DisasterType>(state.incident.disasterType);
  const [severity, setSeverity] = useState<SeverityLevel>(state.incident.severity);
  const [affectedPopulation, setAffectedPopulation] = useState(
    state.incident.affectedPopulation,
  );
  const [affectedCommunitiesCount, setAffectedCommunitiesCount] = useState(
    state.incident.affectedCommunitiesCount,
  );
  const [blockedRoadsCount, setBlockedRoadsCount] = useState(state.incident.blockedRoadsCount);
  const [resourceMultiplier, setResourceMultiplier] = useState(1.0);
  const [replenishmentLeadTimeDays, setReplenishmentLeadTimeDays] = useState(
    state.incident.replenishmentLeadTimeDays,
  );
  const [customDemandMultiplier, setCustomDemandMultiplier] = useState(1.0);
  const [includeLiveWeather, setIncludeLiveWeather] = useState(true);

  useEffect(() => {
    setScenarioName(state.incident.title);
    setDisasterType(state.incident.disasterType);
    setSeverity(state.incident.severity);
    setAffectedPopulation(state.incident.affectedPopulation);
    setAffectedCommunitiesCount(state.incident.affectedCommunitiesCount);
    setBlockedRoadsCount(state.incident.blockedRoadsCount);
    setReplenishmentLeadTimeDays(state.incident.replenishmentLeadTimeDays);
  }, [state.incident]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRunSimulation({
      scenarioName: scenarioName.trim() || `${disasterType} Digital Twin Exercise`,
      region: state.incident.region,
      disasterType,
      severity,
      affectedPopulation,
      affectedCommunitiesCount,
      blockedRoadsCount,
      resourceMultiplier,
      replenishmentLeadTimeDays,
      customDemandMultiplier,
      includeLiveWeather,
    });
  };

  return (
    <div className="space-y-6">
      <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-sky-400">
            Simulated Digital Twin Environment · Non-Validated Exercise Model
          </div>
          <h1 className="text-xl font-semibold text-slate-100 mt-1">
            Disaster Digital Twin Simulator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure hazard parameters to generate synthetic affected zones, estimate demands,
            trigger all seven AI agents, and compute closure-aware delivery plans.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={isSimulating}
          className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Load Vijayawada Demo
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Simulation Configurator Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
            Scenario Configuration Parameters
          </h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="scenarioName">
              Exercise / Scenario Name
            </label>
            <input
              id="scenarioName"
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[var(--eoc-inset)] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="disasterType">
                Disaster Type
              </label>
              <select
                id="disasterType"
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                className="w-full px-3 py-2 text-sm bg-[var(--eoc-inset)] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="Flood">Flood</option>
                <option value="Cyclone">Cyclone</option>
                <option value="Earthquake">Earthquake</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="severity">
                Disaster Severity
              </label>
              <select
                id="severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-sm bg-[var(--eoc-inset)] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label className="font-medium text-slate-300" htmlFor="affectedPop">
                Affected Population
              </label>
              <span className="font-mono text-sky-400">
                {affectedPopulation.toLocaleString()} people
              </span>
            </div>
            <input
              id="affectedPop"
              type="range"
              min={1000}
              max={25000}
              step={500}
              value={affectedPopulation}
              onChange={(e) => setAffectedPopulation(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-300" htmlFor="commCount">
                  Affected Zones
                </label>
                <span className="font-mono text-sky-400">{affectedCommunitiesCount}</span>
              </div>
              <input
                id="commCount"
                type="range"
                min={2}
                max={6}
                step={1}
                value={affectedCommunitiesCount}
                onChange={(e) => setAffectedCommunitiesCount(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-300" htmlFor="blockedCount">
                  Blocked Roads
                </label>
                <span className="font-mono text-red-400">{blockedRoadsCount}</span>
              </div>
              <input
                id="blockedCount"
                type="range"
                min={0}
                max={4}
                step={1}
                value={blockedRoadsCount}
                onChange={(e) => setBlockedRoadsCount(Number(e.target.value))}
                className="w-full accent-red-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-300" htmlFor="resMult">
                  Available Stock Scale
                </label>
                <span className="font-mono text-teal-400">{resourceMultiplier.toFixed(2)}x</span>
              </div>
              <input
                id="resMult"
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={resourceMultiplier}
                onChange={(e) => setResourceMultiplier(Number(e.target.value))}
                className="w-full accent-teal-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="font-medium text-slate-300" htmlFor="leadTime">
                  Replenishment Lead
                </label>
                <span className="font-mono text-amber-400">{replenishmentLeadTimeDays} days</span>
              </div>
              <input
                id="leadTime"
                type="range"
                min={1}
                max={10}
                step={1}
                value={replenishmentLeadTimeDays}
                onChange={(e) => setReplenishmentLeadTimeDays(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label className="font-medium text-slate-300" htmlFor="demandMult">
                Supply Demand Intensity
              </label>
              <span className="font-mono text-slate-200">{customDemandMultiplier.toFixed(2)}x</span>
            </div>
            <input
              id="demandMult"
              type="range"
              min={0.6}
              max={1.8}
              step={0.1}
              value={customDemandMultiplier}
              onChange={(e) => setCustomDemandMultiplier(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={includeLiveWeather}
              onChange={(e) => setIncludeLiveWeather(e.target.checked)}
              className="rounded border-slate-700 bg-[#060B16] accent-sky-500"
            />
            Attempt optional OpenWeather lookup (uses simulated profile if API key unset)
          </label>

          <button
            type="submit"
            disabled={isSimulating}
            className="w-full py-2.5 px-4 text-sm font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-md transition-colors flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            {isSimulating ? 'Running 7-Agent Swarm Simulation...' : 'Start Digital Twin Simulation'}
          </button>
        </form>

        {/* Live Twin Visualization + Run History */}
        <div className="lg:col-span-7 space-y-5">
          <EocMap
            locations={state.locations}
            routes={state.routes}
            heightClass="h-[380px]"
          />

          <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2">
              Seven-Agent Pipeline Output Summary
            </h2>
            <div className="divide-y divide-slate-800/60">
              {state.proposals.map((prop) => (
                <div key={prop.id} className="py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-200">
                      Agent {prop.agentNumber}: {prop.agentName}
                    </div>
                    <div className="text-slate-400 mt-0.5">{prop.outputsSummary}</div>
                  </div>
                  <span className="font-mono text-[11px] text-teal-400 shrink-0">
                    {prop.confidenceLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Historical Simulation Runs */}
      <div className="border border-slate-800/80 bg-[#0D1526] rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2">
          Recorded Simulation Runs (SQLite)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Run ID</th>
                <th className="py-2 pr-4 font-medium">Scenario</th>
                <th className="py-2 pr-4 font-medium">Type / Severity</th>
                <th className="py-2 pr-4 font-medium text-right">Population</th>
                <th className="py-2 pr-4 font-medium text-right">Zones / Closures</th>
                <th className="py-2 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.simulationRuns.map((run) => (
                <tr key={run.runId} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-4 font-mono text-sky-400">{run.runId}</td>
                  <td className="py-2 pr-4 text-slate-200">{run.scenarioName}</td>
                  <td className={`py-2 pr-4 font-mono ${severityTextClass(run.severity)}`}>
                    {run.disasterType} · {run.severity}
                  </td>
                  <td className="py-2 pr-4 font-mono text-right text-slate-200">
                    {run.affectedPopulation.toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 font-mono text-right text-slate-300">
                    {run.communitiesCount} / {run.blockedRoadsCount}
                  </td>
                  <td className="py-2 font-mono text-slate-400">{formatShortTime(run.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
