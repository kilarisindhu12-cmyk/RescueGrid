import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  DigitalTwinConfig,
  OrderStatus,
  RescueGridState,
} from './src/types/rescuegrid.ts';
import {
  addTrackingEvent,
  clearScenarioTables,
  getAgentLogs,
  getDemandsByIncident,
  getLatestIncident,
  getLatestPlan,
  getLocationsByIncident,
  getNegotiationByRun,
  getProposalsByRun,
  getReliefOrdersByPlan,
  getResources,
  getSimulationRuns,
  getTrackingEvents,
  initializeSchema,
  saveAgentLogs,
  saveDemands,
  saveEmergencyPlan,
  saveIncident,
  saveLocations,
  saveNegotiation,
  saveProposals,
  saveReliefOrders,
  saveResources,
  saveSimulationRun,
  updateAllOrdersForPlan,
  updateReliefOrderStatus,
  updateResourceQuantity,
} from './server/database.ts';
import { runSevenAgentSwarm } from './server/agents/agentOrchestrator.ts';
import { buildPredictiveForecasts } from './server/services/allocationService.ts';
import {
  getIntegrationStatusSnapshot,
  syncSnapshotToSupabase,
} from './server/services/externalApisService.ts';
import { generateNegotiationInsights } from './server/services/geminiService.ts';
import { DEFAULT_DEMO_CONFIG } from './server/simulation/scenarioEngine.ts';

initializeSchema();

function persistPipelineOutput(
  output: Awaited<ReturnType<typeof runSevenAgentSwarm>>,
): void {
  clearScenarioTables();
  saveIncident(output.incident);
  saveLocations(output.locations);
  saveResources(output.resources);
  saveDemands(output.demands);
  saveProposals(output.proposals);
  saveNegotiation(output.negotiation);
  saveEmergencyPlan(output.plan);
  saveReliefOrders(output.orders);
  for (const evt of output.trackingEvents) {
    addTrackingEvent(evt);
  }
  saveSimulationRun(output.run);
  saveAgentLogs(output.logs);
  void syncSnapshotToSupabase(output.incident, output.plan);
}

function buildCurrentState(): RescueGridState | null {
  const incident = getLatestIncident();
  if (!incident) return null;

  const locations = getLocationsByIncident(incident.id);
  const resources = getResources();
  const demands = getDemandsByIncident(incident.id);
  const plan = getLatestPlan();
  const simulationRuns = getSimulationRuns();
  const activeRunId = plan?.runId ?? simulationRuns[0]?.runId ?? '';
  const proposals = activeRunId ? getProposalsByRun(activeRunId) : [];
  const negotiation = activeRunId ? getNegotiationByRun(activeRunId) : null;
  const orders = plan ? getReliefOrdersByPlan(plan.planId) : [];
  const trackingEvents = getTrackingEvents();
  const agentLogs = activeRunId ? getAgentLogs(activeRunId) : [];
  const forecasts = buildPredictiveForecasts(resources);
  const routes = plan?.deliveryRoutes ?? [];
  const osrmActiveRoutesCount = routes.filter(
    (r) => r.routeSource === 'OSRM Live Routing',
  ).length;

  return {
    incident,
    locations,
    resources,
    demands,
    proposals,
    negotiation,
    routes,
    plan,
    orders,
    trackingEvents,
    simulationRuns,
    agentLogs,
    forecasts,
    integrations: {
      ...getIntegrationStatusSnapshot(),
      osrmActiveRoutesCount,
    },
  };
}

async function ensureSeeded(): Promise<void> {
  if (!getLatestIncident()) {
    const initial = await runSevenAgentSwarm(DEFAULT_DEMO_CONFIG);
    persistPipelineOutput(initial);
  }
}

const ORDER_PROGRESSION: OrderStatus[] = [
  'Approved',
  'Preparing',
  'Dispatched',
  'In Transit',
  'Delivered',
];

async function startServer() {
  await ensureSeeded();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'RescueGrid AI' });
  });

  app.get('/api/state', async (_req, res) => {
    try {
      await ensureSeeded();
      const state = buildCurrentState();
      if (!state) {
        return res.status(500).json({ error: 'Unable to load simulation state.' });
      }
      return res.json(state);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to load state.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/simulate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<DigitalTwinConfig>;
      const allowedTypes = new Set(['Flood', 'Cyclone', 'Earthquake']);
      const allowedSeverities = new Set(['Low', 'Medium', 'High', 'Critical']);

      const config: DigitalTwinConfig = {
        scenarioName:
          typeof body.scenarioName === 'string' && body.scenarioName.trim()
            ? body.scenarioName.trim().slice(0, 120)
            : `${body.disasterType ?? 'Flood'} Response Simulation`,
        region:
          typeof body.region === 'string' && body.region.trim()
            ? body.region.trim().slice(0, 120)
            : DEFAULT_DEMO_CONFIG.region,
        disasterType: allowedTypes.has(body.disasterType ?? '')
          ? (body.disasterType as DigitalTwinConfig['disasterType'])
          : 'Flood',
        severity: allowedSeverities.has(body.severity ?? '')
          ? (body.severity as DigitalTwinConfig['severity'])
          : 'Critical',
        affectedPopulation: Math.max(
          200,
          Math.min(250000, Number(body.affectedPopulation) || 5000),
        ),
        affectedCommunitiesCount: Math.max(
          2,
          Math.min(6, Number(body.affectedCommunitiesCount) || 3),
        ),
        blockedRoadsCount: Math.max(
          0,
          Math.min(4, Number(body.blockedRoadsCount ?? 2)),
        ),
        resourceMultiplier: Math.max(
          0.25,
          Math.min(3.0, Number(body.resourceMultiplier) || 1.0),
        ),
        replenishmentLeadTimeDays: Math.max(
          1,
          Math.min(14, Number(body.replenishmentLeadTimeDays) || 3),
        ),
        customDemandMultiplier: Math.max(
          0.5,
          Math.min(2.5, Number(body.customDemandMultiplier) || 1.0),
        ),
        includeLiveWeather: Boolean(body.includeLiveWeather ?? true),
        operatorRevisionNote:
          typeof body.operatorRevisionNote === 'string'
            ? body.operatorRevisionNote.trim().slice(0, 300)
            : undefined,
      };

      const output = await runSevenAgentSwarm(config);
      persistPipelineOutput(output);
      const state = buildCurrentState();
      return res.json(state);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Simulation failed.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/simulate/reset-demo', async (_req, res) => {
    try {
      const output = await runSevenAgentSwarm(DEFAULT_DEMO_CONFIG);
      persistPipelineOutput(output);
      return res.json(buildCurrentState());
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to reset demonstration.';
      return res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/resources/:id', (req, res) => {
    try {
      const resourceId = String(req.params.id);
      const body = (req.body ?? {}) as {
        availableQuantity?: number;
        replenishmentLeadTimeDays?: number;
      };
      const qty = Math.max(0, Math.min(1000000, Math.round(Number(body.availableQuantity ?? 0))));
      const lead = Math.max(
        1,
        Math.min(30, Math.round(Number(body.replenishmentLeadTimeDays ?? 3))),
      );

      const updated = updateResourceQuantity(resourceId, qty, lead);
      if (!updated) {
        return res.status(404).json({ error: 'Resource item not found.' });
      }
      return res.json(buildCurrentState());
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update inventory.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/negotiate/rerun', async (req, res) => {
    try {
      const state = buildCurrentState();
      if (!state || !state.negotiation) {
        return res.status(404).json({ error: 'No active negotiation session found.' });
      }
      const note =
        typeof req.body?.operatorNote === 'string'
          ? req.body.operatorNote.trim().slice(0, 300)
          : undefined;

      const geminiResult = await generateNegotiationInsights({
        incidentTitle: state.incident.title,
        disasterType: state.incident.disasterType,
        severity: state.incident.severity,
        affectedPopulation: state.incident.affectedPopulation,
        conflicts: state.negotiation.conflictsDetected,
        operatorRevisionNote: note,
      });

      const updatedNeg = {
        ...state.negotiation,
        aiProvider: geminiResult.provider,
        aiNotice: geminiResult.notice,
        overallRationale: geminiResult.overallRationale,
        conflictsDetected: state.negotiation.conflictsDetected.map((c) => {
          const match = geminiResult.conflictRationales.find((r) => r.conflictId === c.id);
          return match?.rationale ? { ...c, rationale: match.rationale } : c;
        }),
        createdAt: new Date().toISOString(),
      };
      saveNegotiation(updatedNeg);

      saveAgentLogs([
        ...state.agentLogs,
        {
          id: `log-${state.negotiation.runId}-${Date.now()}`,
          runId: state.negotiation.runId,
          agentNumber: 5,
          agentName: 'AI Negotiation Agent',
          level: 'NEGOTIATION',
          message: `Re-evaluated negotiation rationale (${geminiResult.provider})${note ? ` incorporating operator directive: "${note}"` : ''}.`,
          timestamp: new Date().toISOString(),
        },
      ]);

      return res.json(buildCurrentState());
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Negotiation re-run failed.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/plan/decision', async (req, res) => {
    try {
      const state = buildCurrentState();
      if (!state || !state.plan) {
        return res.status(404).json({ error: 'No emergency plan found.' });
      }

      const action = req.body?.action as 'approve' | 'reject' | 'revise';
      const reviewerNote =
        typeof req.body?.reviewerNote === 'string'
          ? req.body.reviewerNote.trim().slice(0, 400)
          : '';
      const now = new Date().toISOString();

      if (action === 'approve') {
        const updatedPlan = {
          ...state.plan,
          approvalStatus: 'Approved' as const,
          reviewerNote:
            reviewerNote || 'Approved by EOC Incident Commander for simulated relief workflow.',
          updatedAt: now,
        };
        saveEmergencyPlan(updatedPlan);
        updateAllOrdersForPlan(updatedPlan.planId, 'Approved');

        for (const order of state.orders) {
          addTrackingEvent({
            id: `trk-app-${order.orderId}-${Date.now()}`,
            orderId: order.orderId,
            status: 'Approved',
            note: `Human commander approved Plan ${updatedPlan.planId}. Order queued for simulated warehouse preparation.`,
            timestamp: now,
            isSimulated: true,
          });
        }
      } else if (action === 'reject') {
        const updatedPlan = {
          ...state.plan,
          approvalStatus: 'Rejected' as const,
          reviewerNote:
            reviewerNote || 'Rejected by EOC Incident Commander. Dispatch halted.',
          updatedAt: now,
        };
        saveEmergencyPlan(updatedPlan);
        updateAllOrdersForPlan(updatedPlan.planId, 'Rejected');

        for (const order of state.orders) {
          addTrackingEvent({
            id: `trk-rej-${order.orderId}-${Date.now()}`,
            orderId: order.orderId,
            status: 'Rejected',
            note: `Plan ${updatedPlan.planId} rejected by human reviewer. ${reviewerNote || ''}`.trim(),
            timestamp: now,
            isSimulated: true,
          });
        }
      } else if (action === 'revise') {
        // Re-run the swarm with the operator revision note so agents revise proposals
        const revisedConfig: DigitalTwinConfig = {
          scenarioName: state.incident.title,
          region: state.incident.region,
          disasterType: state.incident.disasterType,
          severity: state.incident.severity,
          affectedPopulation: state.incident.affectedPopulation,
          affectedCommunitiesCount: state.incident.affectedCommunitiesCount,
          blockedRoadsCount: state.incident.blockedRoadsCount,
          resourceMultiplier: 1.0,
          replenishmentLeadTimeDays: state.incident.replenishmentLeadTimeDays,
          customDemandMultiplier: 1.0,
          includeLiveWeather: true,
          operatorRevisionNote:
            reviewerNote || 'Operator requested re-evaluation of zone priorities and buffer.',
        };
        const output = await runSevenAgentSwarm(revisedConfig);
        output.plan.approvalStatus = 'Awaiting Approval';
        output.plan.reviewerNote = `Revised per commander note: ${revisedConfig.operatorRevisionNote}`;
        persistPipelineOutput(output);
      } else {
        return res.status(400).json({ error: 'Invalid approval action.' });
      }

      return res.json(buildCurrentState());
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to process plan decision.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/orders/:orderId/advance', (req, res) => {
    try {
      const orderId = String(req.params.orderId);
      const state = buildCurrentState();
      if (!state || !state.plan) {
        return res.status(404).json({ error: 'No active plan found.' });
      }

      if (state.plan.approvalStatus !== 'Approved') {
        return res.status(400).json({
          error:
            'Human approval is required before relief orders can advance into preparation or simulated transit.',
        });
      }

      const order = state.orders.find((o) => o.orderId === orderId);
      if (!order) {
        return res.status(404).json({ error: 'Relief order not found.' });
      }

      const currentIndex = ORDER_PROGRESSION.indexOf(order.status);
      if (currentIndex === -1 || currentIndex >= ORDER_PROGRESSION.length - 1) {
        return res.status(400).json({
          error: `Order ${orderId} is already in terminal state (${order.status}).`,
        });
      }

      const nextStatus = ORDER_PROGRESSION[currentIndex + 1];
      updateReliefOrderStatus(orderId, nextStatus);

      const statusNotes: Record<string, string> = {
        Preparing: `Simulated staging initiated at ${order.warehouseName}.`,
        Dispatched: `Simulated relief convoy departed ${order.warehouseName} toward ${order.destinationName}.`,
        'In Transit': `Simulated convoy en route via planned corridor (${order.distanceKm} km, est. ${order.estimatedDurationMinutes} min).`,
        Delivered: `Simulated relief supplies logged as delivered to ${order.destinationName}.`,
      };

      addTrackingEvent({
        id: `trk-adv-${orderId}-${Date.now()}`,
        orderId,
        status: nextStatus,
        note: statusNotes[nextStatus] ?? `Simulated status updated to ${nextStatus}.`,
        timestamp: new Date().toISOString(),
        isSimulated: true,
      });

      return res.json(buildCurrentState());
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to advance relief order.';
      return res.status(500).json({ error: msg });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RescueGrid AI EOC Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RescueGrid AI server:', err);
  process.exit(1);
});
