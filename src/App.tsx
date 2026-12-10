import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  CheckSquare,
  Globe2,
  Menu,
  RotateCcw,
  Route,
  X,
} from 'lucide-react';
import { AgentCouncilPage } from './pages/AgentCouncilPage';
import { CommandCenterPage, type NavPage } from './pages/CommandCenterPage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { LogisticsCommandPage } from './pages/LogisticsCommandPage';
import { PredictiveAnalyticsPage } from './pages/PredictiveAnalyticsPage';
import { ReliefTrackingPage } from './pages/ReliefTrackingPage';
import { ResourceCenterPage } from './pages/ResourceCenterPage';
import type { DigitalTwinConfig, RescueGridState } from './types/rescuegrid';

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: typeof Activity;
}> = [
  { id: 'command', label: 'Command Center', icon: Activity },
  { id: 'twin', label: 'Digital Twin', icon: Globe2 },
  { id: 'council', label: 'Agent Council', icon: Bot },
  { id: 'resources', label: 'Resource Center', icon: Boxes },
  { id: 'logistics', label: 'Logistics Command', icon: Route },
  { id: 'analytics', label: 'Predictive Analytics', icon: BarChart3 },
  { id: 'tracking', label: 'Relief Tracking', icon: CheckSquare },
];

type EocTheme = 'abyssal' | 'maritime' | 'graphite';

const THEME_OPTIONS: Array<{ id: EocTheme; label: string; swatch: string }> = [
  { id: 'abyssal', label: 'Abyssal Teal', swatch: '#0A1720' },
  { id: 'maritime', label: 'Steel Maritime', swatch: '#0F172A' },
  { id: 'graphite', label: 'Graphite Slate', swatch: '#161920' },
];

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('command');
  const [eocTheme, setEocTheme] = useState<EocTheme>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('rescuegrid_theme') : null;
    return saved === 'maritime' || saved === 'graphite' || saved === 'abyssal' ? saved : 'abyssal';
  });
  const [state, setState] = useState<RescueGridState | null>(null);
  const [loading, setLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-eoc-theme', eocTheme);
    window.localStorage.setItem('rescuegrid_theme', eocTheme);
  }, [eocTheme]);

  const loadState = useCallback(async () => {
    try {
      setErrorMessage(null);
      const res = await fetch('/api/state');
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to load RescueGrid AI state.');
      }
      const data = (await res.json()) as RescueGridState;
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleRunSimulation = async (config: DigitalTwinConfig) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Simulation failed.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/simulate/reset-demo', { method: 'POST' });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to reset demo.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reset demo.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateResource = async (
    resourceId: string,
    availableQuantity: number,
    replenishmentLeadTimeDays: number,
  ) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/resources/${encodeURIComponent(resourceId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availableQuantity, replenishmentLeadTimeDays }),
      });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Inventory update failed.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Inventory update failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRerunNegotiation = async (operatorNote: string) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/negotiate/rerun', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operatorNote }),
      });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Negotiation re-run failed.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Negotiation re-run failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handlePlanDecision = async (
    action: 'approve' | 'reject' | 'revise',
    reviewerNote: string,
  ) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/plan/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reviewerNote }),
      });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to update plan status.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update plan status.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAdvanceOrder = async (orderId: string) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/advance`, {
        method: 'POST',
      });
      const data = (await res.json()) as RescueGridState & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to advance order.');
      setState(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to advance order.');
    } finally {
      setIsBusy(false);
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Command Center';

  return (
    <div className="min-h-screen bg-[var(--eoc-canvas)] text-slate-100 flex transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-slate-700/60 bg-[var(--eoc-sidebar)]">
        <div className="px-5 py-4 border-b border-slate-700/60">
          <div className="text-base font-display font-bold tracking-tight text-slate-100">
            RescueGrid AI
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
            Predict Before Shortage. Coordinate Before Crisis.
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary EOC Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600/20 text-sky-300 border border-sky-500/35'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-700/60 space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-300">Background Palette</div>
            <div className="grid grid-cols-1 gap-1">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEocTheme(t.id)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 text-[11px] rounded transition-colors text-left ${
                    eocTheme === t.id
                      ? 'bg-sky-600/20 text-sky-300 border border-sky-500/35'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-xs border border-slate-500/60 shrink-0"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-700/50 text-[11px] text-slate-400 space-y-1">
            <div className="font-medium text-slate-300">Prototype Boundary</div>
            <div>Simulated digital twin exercise. Requires human approval prior to operations.</div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[var(--eoc-sidebar)] border-r border-slate-700/60 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display font-bold text-slate-100">RescueGrid AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActivePage(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-md ${
                      active
                        ? 'bg-sky-600/15 text-sky-300'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="h-14 border-b border-slate-700/60 bg-[var(--eoc-sidebar)] px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-200 truncate whitespace-nowrap">
              {activeNavLabel}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400 whitespace-nowrap shrink-0">
            <span>{state?.incident.region ?? 'Vijayawada Region'}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-slate-300">{state?.incident.id ?? 'Loading'}</span>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleResetDemo}
            className="px-3.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 border border-slate-700 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Vijayawada Demo
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto">
          {errorMessage && (
            <div className="mb-5 p-3.5 bg-red-950/50 border border-red-700/60 rounded-md text-xs text-red-200 flex items-center justify-between gap-3">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-red-300 hover:text-white shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading || !state ? (
            <div className="space-y-4">
              <div className="h-28 bg-[var(--eoc-panel)] border border-slate-700/60 rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-[var(--eoc-panel)] border border-slate-700/60 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activePage === 'command' && (
                <CommandCenterPage state={state} onNavigate={setActivePage} />
              )}
              {activePage === 'twin' && (
                <DigitalTwinPage
                  state={state}
                  isSimulating={isBusy}
                  onRunSimulation={handleRunSimulation}
                  onResetDemo={handleResetDemo}
                />
              )}
              {activePage === 'council' && (
                <AgentCouncilPage
                  state={state}
                  isBusy={isBusy}
                  onRerunNegotiation={handleRerunNegotiation}
                />
              )}
              {activePage === 'resources' && (
                <ResourceCenterPage
                  state={state}
                  isBusy={isBusy}
                  onUpdateResource={handleUpdateResource}
                />
              )}
              {activePage === 'logistics' && <LogisticsCommandPage state={state} />}
              {activePage === 'analytics' && <PredictiveAnalyticsPage state={state} />}
              {activePage === 'tracking' && (
                <ReliefTrackingPage
                  state={state}
                  isBusy={isBusy}
                  onPlanDecision={handlePlanDecision}
                  onAdvanceOrder={handleAdvanceOrder}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
