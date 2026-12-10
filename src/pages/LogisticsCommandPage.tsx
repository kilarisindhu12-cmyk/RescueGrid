import { useState } from 'react';
import { EocMap } from '../components/EocMap';
import { severityTextClass } from '../components/StatusText';
import type { LocationNode, RescueGridState } from '../types/rescuegrid';

interface LogisticsCommandPageProps {
  state: RescueGridState;
}

export function LogisticsCommandPage({ state }: LogisticsCommandPageProps) {
  const [selectedLoc, setSelectedLoc] = useState<LocationNode | null>(null);

  const warehouses = state.locations.filter(
    (l) => l.category === 'warehouse' || l.category === 'distribution_center',
  );
  const shelters = state.locations.filter((l) => l.category === 'shelter');
  const blockedRoads = state.locations.filter((l) => l.category === 'blocked_road');

  return (
    <div className="space-y-6">
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-xs text-teal-400">
            OpenStreetMap + OSRM Route Calculation · Unverified Field Conditions Distinguished
          </div>
          <h1 className="text-xl font-semibold text-slate-100">
            Logistics &amp; Route Optimization Command
          </h1>
          <p className="text-xs text-slate-400">
            Displays supply depots, emergency shelters, affected wards, reported road closures, and
            detour-aware delivery corridors. Routes require field verification before real dispatch.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs font-mono">
          <div>
            <div className="text-slate-400">Supply Hubs</div>
            <div className="text-base font-semibold text-sky-300">{warehouses.length} Active</div>
          </div>
          <div>
            <div className="text-slate-400">Shelters</div>
            <div className="text-base font-semibold text-teal-400">{shelters.length} Active</div>
          </div>
          <div>
            <div className="text-slate-400">Reported Closures</div>
            <div className="text-base font-semibold text-red-400">
              {blockedRoads.length} Unverified
            </div>
          </div>
        </div>
      </section>

      <EocMap
        locations={state.locations}
        routes={state.routes}
        heightClass="h-[460px]"
        selectedZoneId={selectedLoc?.id ?? null}
        onSelectLocation={setSelectedLoc}
      />

      {selectedLoc && (
        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-sky-400 font-mono">Selected Map Node: </span>
            <strong className="text-slate-100">{selectedLoc.name}</strong>
            <span className="text-slate-400"> · {selectedLoc.verificationStatus} · {selectedLoc.notes}</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedLoc(null)}
            className="text-slate-400 hover:text-slate-200"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Proposed Delivery Routes Table */}
      <section className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2.5">
          Calculated Delivery Corridors (Agent 6)
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4 font-medium">Origin Depot</th>
                <th className="py-2 pr-4 font-medium">Target Community</th>
                <th className="py-2 pr-4 font-medium text-right">Distance</th>
                <th className="py-2 pr-4 font-medium text-right">Est. Duration</th>
                <th className="py-2 pr-4 font-medium">Routing Engine</th>
                <th className="py-2 pr-4 font-medium">Corridor Status</th>
                <th className="py-2 font-medium">Verification Notice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {state.routes.map((route) => (
                <tr key={route.id} className="hover:bg-slate-900/40">
                  <td className="py-2.5 pr-4 text-slate-200">{route.originName}</td>
                  <td className="py-2.5 pr-4 font-medium text-sky-300">
                    {route.destinationName}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-slate-200">
                    {route.distanceKm} km
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-right text-slate-200">
                    {route.durationMinutes} min
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-teal-400">{route.routeSource}</td>
                  <td
                    className={`py-2.5 pr-4 font-medium ${
                      route.verificationStatus === 'Rerouted Around Reported Closure'
                        ? 'text-amber-400'
                        : 'text-slate-300'
                    }`}
                  >
                    {route.verificationStatus}
                  </td>
                  <td className="py-2.5 text-slate-400 max-w-xs">{route.safetyDisclaimer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Road Closures & Facilities Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2">
            Reported Road Closures (Unverified)
          </h2>
          {blockedRoads.length === 0 ? (
            <p className="text-xs text-slate-400">No blocked roads configured in this scenario.</p>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {blockedRoads.map((road) => (
                <div key={road.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-red-400">{road.name}</span>
                    <span className="font-mono text-amber-400">{road.verificationStatus}</span>
                  </div>
                  <div className="text-slate-400">{road.notes}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-slate-800/80 bg-[var(--eoc-panel)] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-200 border-b border-slate-800/80 pb-2">
            Warehouses &amp; Emergency Shelters
          </h2>
          <div className="divide-y divide-slate-800/60">
            {[...warehouses, ...shelters].map((fac) => (
              <div key={fac.id} className="py-2.5 text-xs flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-200">{fac.name}</div>
                  <div className="text-slate-400">{fac.notes}</div>
                </div>
                <span className={`font-mono shrink-0 ${severityTextClass(fac.riskLevel)}`}>
                  {fac.category === 'shelter' ? `${fac.population} occupants` : fac.roadStatus}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
