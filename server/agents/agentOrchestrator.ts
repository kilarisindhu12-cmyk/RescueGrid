import type {
  AgentLogEntry,
  AgentProposal,
  DeliveryRoute,
  DeliveryTrackingEvent,
  DigitalTwinConfig,
  EmergencyPlan,
  Incident,
  LocationNode,
  NegotiationConflict,
  NegotiationRecord,
  ReliefOrder,
  ResourceDemandItem,
  ResourceItem,
  SeverityLevel,
  SimulationRun,
} from '../../src/types/rescuegrid.ts';
import {
  buildPredictiveForecasts,
  validateAndCapAllocations,
} from '../services/allocationService.ts';
import { generateNegotiationInsights } from '../services/geminiService.ts';
import { calculateLogisticsRoutes } from '../services/mapService.ts';
import {
  generateScenarioSnapshot,
  getSeverityFactor,
} from '../simulation/scenarioEngine.ts';

export interface SimulationPipelineOutput {
  run: SimulationRun;
  incident: Incident;
  locations: LocationNode[];
  resources: ResourceItem[];
  demands: ResourceDemandItem[];
  proposals: AgentProposal[];
  negotiation: NegotiationRecord;
  routes: DeliveryRoute[];
  plan: EmergencyPlan;
  orders: ReliefOrder[];
  trackingEvents: DeliveryTrackingEvent[];
  logs: AgentLogEntry[];
}

function classifyRisk(score: number): SeverityLevel {
  if (score >= 82) return 'Critical';
  if (score >= 65) return 'High';
  if (score >= 42) return 'Medium';
  return 'Low';
}

export async function runSevenAgentSwarm(
  config: DigitalTwinConfig,
): Promise<SimulationPipelineOutput> {
  const now = new Date();
  const ts = now.toISOString();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const incidentId = `INC-${suffix}`;
  const runId = `RUN-${suffix}`;
  const planId = `PLAN-${suffix}`;

  const logs: AgentLogEntry[] = [];
  const addLog = (
    agentNumber: number,
    agentName: string,
    level: AgentLogEntry['level'],
    message: string,
  ) => {
    logs.push({
      id: `log-${runId}-${logs.length + 1}`,
      runId,
      agentNumber,
      agentName,
      level,
      message,
      timestamp: new Date(now.getTime() + logs.length * 150).toISOString(),
    });
  };

  // Generate Digital Twin Snapshot
  const snapshot = await generateScenarioSnapshot(config, incidentId);
  const { incident, locations, resources } = snapshot;

  // ---------------------------------------------------------------------------
  // AGENT 1: Disaster Intelligence Agent
  // ---------------------------------------------------------------------------
  const zones = locations.filter((l) => l.category === 'affected_zone');
  const blockedRoads = locations.filter((l) => l.category === 'blocked_road');

  addLog(
    1,
    'Disaster Intelligence Agent',
    incident.severity === 'Critical' ? 'CRITICAL' : 'INFO',
    `Analyzed simulated ${incident.disasterType} (${incident.severity}) across ${zones.length} zones (${incident.affectedPopulation.toLocaleString()} people).`,
  );

  const agent1Proposal: AgentProposal = {
    id: `prop-${runId}-1`,
    runId,
    agentNumber: 1,
    agentName: 'Disaster Intelligence Agent',
    roleTitle: 'Situation & Hazard Assessment',
    summary: incident.situationSummary,
    inputsSummary: `Type: ${incident.disasterType} · Severity: ${incident.severity} · Population: ${incident.affectedPopulation.toLocaleString()}`,
    outputsSummary: `${zones.length} affected zones mapped · ${blockedRoads.length} reported road closures flagged`,
    confidenceLabel: 'Simulated Exercise Input',
    structuredPayload: {
      disasterType: incident.disasterType,
      severity: incident.severity,
      weatherContext: incident.weatherContext,
      affectedZoneNames: zones.map((z) => z.name),
      blockedRoadNames: blockedRoads.map((b) => b.name),
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 2: Risk Assessment Agent
  // ---------------------------------------------------------------------------
  const sevFactor = getSeverityFactor(incident.severity);
  const maxPop = Math.max(...zones.map((z) => z.population), 1);

  for (const zone of zones) {
    const popNorm = zone.population / maxPop;
    const isolationPenalty = 1 - zone.accessibilityScore;
    const rawScore =
      (zone.vulnerabilityIndex * 40 +
        popNorm * 25 +
        isolationPenalty * 22 +
        Math.min(1, sevFactor / 1.35) * 18) *
      (0.88 + 0.12 * sevFactor);
    zone.riskScore = Math.min(99, Math.max(22, Math.round(rawScore)));
    zone.riskLevel = classifyRisk(zone.riskScore);
  }

  zones.sort((a, b) => b.riskScore - a.riskScore);
  zones.forEach((z, idx) => {
    z.priorityRank = idx + 1;
  });

  const criticalZones = zones.filter((z) => z.riskLevel === 'Critical');
  addLog(
    2,
    'Risk Assessment Agent',
    criticalZones.length > 0 ? 'WARNING' : 'INFO',
    `Ranked ${zones.length} communities. Top priority: ${zones[0]?.name} (Risk Score ${zones[0]?.riskScore}/100, ${zones[0]?.riskLevel}).`,
  );

  const agent2Proposal: AgentProposal = {
    id: `prop-${runId}-2`,
    runId,
    agentNumber: 2,
    agentName: 'Risk Assessment Agent',
    roleTitle: 'Community Vulnerability & Priority Scoring',
    summary: `Ranked ${zones.length} communities by combined vulnerability, population density, and access isolation. ${criticalZones.length} zone(s) classified Critical.`,
    inputsSummary: `Zone vulnerability indices, accessibility scores, ${incident.severity} severity multiplier`,
    outputsSummary: zones
      .map((z) => `#${z.priorityRank} ${z.name} (${z.riskScore}/100 ${z.riskLevel})`)
      .join(' · '),
    confidenceLabel: 'Deterministic Risk Model',
    structuredPayload: {
      rankedZones: zones.map((z) => ({
        id: z.id,
        name: z.name,
        riskScore: z.riskScore,
        riskLevel: z.riskLevel,
        priorityRank: z.priorityRank,
      })),
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 3: Resource Allocation Agent
  // ---------------------------------------------------------------------------
  const totalZonePop = Math.max(1, zones.reduce((s, z) => s + z.population, 0));
  const rawDemands: ResourceDemandItem[] = [];

  for (const zone of zones) {
    const popFraction = zone.population / totalZonePop;
    const urgencyWeight = Number((0.75 + (zone.riskScore / 100) * 0.65).toFixed(2));

    for (const res of resources) {
      const zoneReq = Math.max(
        res.id === 'res-boats' ? 1 : 5,
        Math.round(res.requiredQuantity * popFraction * (0.9 + zone.vulnerabilityIndex * 0.2)),
      );
      // Initial baseline proposal distributes purely proportionally to population before risk escalation
      const initialProp = Math.max(0, Math.round(res.availableQuantity * popFraction));

      rawDemands.push({
        id: `dem-${runId}-${zone.id}-${res.id}`,
        incidentId,
        locationId: zone.id,
        locationName: zone.name,
        resourceId: res.id,
        resourceName: res.name,
        requiredQuantity: zoneReq,
        proposedQuantity: initialProp,
        negotiatedQuantity: Math.round(initialProp * urgencyWeight),
        urgencyWeight,
      });
    }
  }

  // Strictly validate initial proposed quantities never exceed available inventory
  const cappedProposedDemands = validateAndCapAllocations(resources, rawDemands, 'proposed');

  addLog(
    3,
    'Resource Allocation Agent',
    'INFO',
    `Computed baseline proportional distribution across ${resources.length} resource lines. Hard inventory cap verified.`,
  );

  const agent3Proposal: AgentProposal = {
    id: `prop-${runId}-3`,
    runId,
    agentNumber: 3,
    agentName: 'Resource Allocation Agent',
    roleTitle: 'Baseline Inventory Distribution',
    summary: `Calculated zone-level requirements and proportional stock allocations while strictly clamping every resource line to available inventory.`,
    inputsSummary: `${resources.length} inventory categories · ${zones.length} target zones`,
    outputsSummary: `Total Food Packets proposed: ${cappedProposedDemands.filter((d) => d.resourceId === 'res-food').reduce((s, d) => s + d.proposedQuantity, 0).toLocaleString()} / ${resources.find((r) => r.id === 'res-food')?.availableQuantity.toLocaleString()} available`,
    confidenceLabel: 'Hard-Constrained Allocator',
    structuredPayload: {
      totalProposedByResource: resources.map((r) => ({
        name: r.name,
        available: r.availableQuantity,
        required: r.requiredQuantity,
        proposed: cappedProposedDemands
          .filter((d) => d.resourceId === r.id)
          .reduce((s, d) => s + d.proposedQuantity, 0),
      })),
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 4: Predictive Shortage Agent
  // ---------------------------------------------------------------------------
  const forecasts = buildPredictiveForecasts(resources);
  const shortageWarnings = forecasts.filter((f) => f.shortageStatus !== 'Nominal');

  addLog(
    4,
    'Predictive Shortage Agent',
    shortageWarnings.length > 0 ? 'WARNING' : 'INFO',
    `Flagged ${shortageWarnings.length} resource(s) where Days Remaining < Replenishment Lead Time (${incident.replenishmentLeadTimeDays}d).`,
  );

  const agent4Proposal: AgentProposal = {
    id: `prop-${runId}-4`,
    runId,
    agentNumber: 4,
    agentName: 'Predictive Shortage Agent',
    roleTitle: 'Depletion & Lead-Time Forecasting',
    summary: `Evaluated Days Remaining (Available / Daily Consumption) against ${incident.replenishmentLeadTimeDays}-day replenishment lead time. ${shortageWarnings.length} early shortage warnings triggered.`,
    inputsSummary: `Daily consumption rates, stock levels, ${incident.replenishmentLeadTimeDays}d replenishment window`,
    outputsSummary:
      shortageWarnings.length > 0
        ? shortageWarnings
            .map((w) => `${w.resourceName}: ${w.daysRemaining}d left (${w.shortageStatus})`)
            .join(' · ')
        : 'All tracked inventory exceeds lead-time threshold',
    confidenceLabel: 'Scenario-Based Estimate',
    structuredPayload: {
      shortageWarnings: shortageWarnings.map((w) => ({
        resourceName: w.resourceName,
        daysRemaining: w.daysRemaining,
        leadTimeDays: w.replenishmentLeadTimeDays,
        shortageStatus: w.shortageStatus,
        replenishmentNeeded: w.replenishmentNeeded,
      })),
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 5: AI Negotiation Agent (Deterministic Conflict Detection + Gemini Reasoning)
  // ---------------------------------------------------------------------------
  // Step 5a: Deterministically rebalance negotiated quantities with urgency weighting + cap enforcement
  const negotiatedDemands = validateAndCapAllocations(
    resources,
    cappedProposedDemands.map((d) => ({
      ...d,
      negotiatedQuantity: Math.round(d.proposedQuantity * d.urgencyWeight),
    })),
    'negotiated',
  );

  // Sync resource allocated quantities
  for (const res of resources) {
    res.allocatedQuantity = negotiatedDemands
      .filter((d) => d.resourceId === res.id)
      .reduce((s, d) => s + d.negotiatedQuantity, 0);
  }

  // Detect meaningful conflicts between Agent 3 (proportional) and Agent 2/4 (urgency + shortage)
  const topZone = zones[0];
  const lowestRiskZone = zones[zones.length - 1];
  const candidateResources = ['res-food', 'res-water', 'res-medkits', 'res-boats'];
  const conflicts: NegotiationConflict[] = [];

  for (const resId of candidateResources) {
    const res = resources.find((r) => r.id === resId);
    const dTop = negotiatedDemands.find(
      (d) => d.locationId === topZone?.id && d.resourceId === resId,
    );
    const forecast = forecasts.find((f) => f.resourceId === resId);
    if (!res || !dTop || !forecast) continue;

    const delta = dTop.negotiatedQuantity - dTop.proposedQuantity;
    if (delta !== 0 || forecast.shortageStatus !== 'Nominal') {
      conflicts.push({
        id: `conf-${res.id}`,
        topic: `${res.name} Allocation Priority (${topZone.name})`,
        resourceName: res.name,
        zoneName: topZone.name,
        resourceAgentProposal: dTop.proposedQuantity,
        riskAgentRecommendation: `Increase share for ${topZone.name} (Risk ${topZone.riskScore}/100, ${topZone.riskLevel}) over lower-risk ${lowestRiskZone?.name ?? 'secondary zones'}.`,
        predictionAgentWarning: `${res.name} has ${forecast.daysRemaining} days remaining vs ${forecast.replenishmentLeadTimeDays}d lead time (${forecast.shortageStatus}).`,
        revisedAllocation: dTop.negotiatedQuantity,
        availableCap: res.availableQuantity,
        rationale: `Shifted ${Math.abs(delta)} ${res.unit} toward ${topZone.name} based on urgency weight (${dTop.urgencyWeight}x) while strictly clamping total distributed ${res.name} to ${res.allocatedQuantity} <= ${res.availableQuantity} available.`,
      });
    }
  }

  // Step 5b: Call Gemini API for natural-language reasoning (never modifies inventory caps)
  const geminiResult = await generateNegotiationInsights({
    incidentTitle: incident.title,
    disasterType: incident.disasterType,
    severity: incident.severity,
    affectedPopulation: incident.affectedPopulation,
    conflicts,
    operatorRevisionNote: config.operatorRevisionNote,
  });

  for (const conflict of conflicts) {
    const match = geminiResult.conflictRationales.find((r) => r.conflictId === conflict.id);
    if (match?.rationale) {
      conflict.rationale = match.rationale;
    }
  }

  const negotiation: NegotiationRecord = {
    id: `neg-${runId}`,
    runId,
    aiProvider: geminiResult.provider,
    aiNotice: geminiResult.notice,
    conflictsDetected: conflicts,
    overallRationale: geminiResult.overallRationale,
    constraintVerified: resources.every((r) => r.allocatedQuantity <= r.availableQuantity),
    revisedAllocations: negotiatedDemands.map((d) => ({
      locationId: d.locationId,
      locationName: d.locationName,
      resourceId: d.resourceId,
      resourceName: d.resourceName,
      initialProposed: d.proposedQuantity,
      negotiatedFinal: d.negotiatedQuantity,
      availableInventoryCap:
        resources.find((r) => r.id === d.resourceId)?.availableQuantity ?? 0,
    })),
    createdAt: ts,
  };

  addLog(
    5,
    'AI Negotiation Agent',
    'NEGOTIATION',
    `Resolved ${conflicts.length} inter-agent allocation conflict(s) (${geminiResult.provider}). Constraint check: ${negotiation.constraintVerified ? 'PASS (<= stock)' : 'FAIL'}.`,
  );

  const agent5Proposal: AgentProposal = {
    id: `prop-${runId}-5`,
    runId,
    agentNumber: 5,
    agentName: 'AI Negotiation Agent',
    roleTitle: 'Conflict Resolution & Constraint Validation',
    summary: negotiation.overallRationale,
    inputsSummary: `${conflicts.length} conflicting proposals · Hard stock limits · Lead-time warnings`,
    outputsSummary: `Re-balanced allocations for ${zones.length} zones (${negotiation.aiProvider}) · All caps verified`,
    confidenceLabel:
      negotiation.aiProvider === 'gemini-4-hydrogen'
        ? 'Gemini Reasoning + Deterministic Caps'
        : 'Deterministic Negotiation',
    structuredPayload: {
      conflictsCount: conflicts.length,
      constraintVerified: negotiation.constraintVerified,
      aiProvider: negotiation.aiProvider,
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 6: Logistics Optimization Agent
  // ---------------------------------------------------------------------------
  const routes = await calculateLogisticsRoutes(locations);
  const reroutedCount = routes.filter(
    (r) => r.verificationStatus === 'Rerouted Around Reported Closure',
  ).length;

  addLog(
    6,
    'Logistics Optimization Agent',
    reroutedCount > 0 ? 'WARNING' : 'INFO',
    `Calculated ${routes.length} delivery corridors (${reroutedCount} rerouted around reported closures). Passability flagged as unverified until field scout confirmation.`,
  );

  const agent6Proposal: AgentProposal = {
    id: `prop-${runId}-6`,
    runId,
    agentNumber: 6,
    agentName: 'Logistics Optimization Agent',
    roleTitle: 'Route Optimization & Closure Avoidance',
    summary: `Computed ${routes.length} warehouse-to-community delivery routes. ${reroutedCount} route(s) diverted around reported blocked roads. No corridor is labeled verified-safe without field confirmation.`,
    inputsSummary: `${routes.length} target corridors · ${blockedRoads.length} reported road closures`,
    outputsSummary: routes
      .map((r) => `${r.destinationName}: ${r.distanceKm} km / ${r.durationMinutes} min (${r.routeSource})`)
      .join(' · '),
    confidenceLabel: routes.some((r) => r.routeSource === 'OSRM Live Routing')
      ? 'OSRM Road Network'
      : 'Demonstration Fallback Network',
    structuredPayload: {
      routes: routes.map((r) => ({
        origin: r.originName,
        destination: r.destinationName,
        distanceKm: r.distanceKm,
        durationMinutes: r.durationMinutes,
        verificationStatus: r.verificationStatus,
      })),
    },
    createdAt: ts,
  };

  // ---------------------------------------------------------------------------
  // AGENT 7: Emergency Coordination Agent
  // ---------------------------------------------------------------------------
  const plan: EmergencyPlan = {
    planId,
    incidentId,
    runId,
    priorityLevel: zones[0]?.riskLevel ?? incident.severity,
    targetCommunities: zones.map((z) => `${z.name} (#${z.priorityRank} · ${z.riskLevel})`),
    proposedResources: resources.map((r) => ({
      resourceName: r.name,
      totalAllocated: r.allocatedQuantity,
      availableQuantity: r.availableQuantity,
      unit: r.unit,
    })),
    deliveryRoutes: routes,
    agentRecommendations: [
      `Prioritize ${zones[0]?.name} (Risk Score ${zones[0]?.riskScore}/100) for initial convoy & rescue boat deployment.`,
      ...shortageWarnings
        .slice(0, 3)
        .map(
          (w) =>
            `Trigger procurement for ${w.resourceName}: only ${w.daysRemaining} days of stock remaining vs ${w.replenishmentLeadTimeDays}-day lead time.`,
        ),
      `Require field reconnaissance confirmation on ${blockedRoads.length} reported blocked road(s) prior to convoy departure.`,
    ],
    riskWarnings: [
      ...shortageWarnings.map(
        (w) => `${w.shortageStatus}: ${w.resourceName} (${w.daysRemaining}d remaining)`,
      ),
      'Decision-support prototype: Simulated scenario data; requires authorized human commander sign-off.',
    ],
    approvalStatus: 'Awaiting Approval',
    reviewerNote: config.operatorRevisionNote
      ? `Revision applied: ${config.operatorRevisionNote}`
      : 'Pending EOC Incident Commander review.',
    updatedAt: ts,
  };

  const orders: ReliefOrder[] = zones.map((zone, idx) => {
    const route = routes.find((r) => r.destinationId === zone.id) ?? routes[0];
    const zoneSupplies = negotiatedDemands
      .filter((d) => d.locationId === zone.id && d.negotiatedQuantity > 0)
      .map((d) => {
        const res = resources.find((r) => r.id === d.resourceId);
        return {
          resourceName: d.resourceName,
          quantity: d.negotiatedQuantity,
          unit: res?.unit ?? 'units',
        };
      });

    const summaryStr = zoneSupplies
      .slice(0, 4)
      .map((s) => `${s.quantity.toLocaleString()} ${s.resourceName}`)
      .join(', ');

    return {
      orderId: `ORD-${suffix}-${idx + 1}`,
      planId,
      incidentId,
      destinationId: zone.id,
      destinationName: zone.name,
      warehouseId: route?.originId ?? 'wh-1',
      warehouseName: route?.originName ?? 'Gannavaram Regional Relief Warehouse',
      allocatedSuppliesSummary: summaryStr,
      suppliesBreakdown: zoneSupplies,
      estimatedDurationMinutes: route?.durationMinutes ?? 28,
      distanceKm: route?.distanceKm ?? 11.4,
      status: 'Awaiting Approval',
      lastUpdate: ts,
      simulatedNotice: 'Simulated relief order pending human approval (no real-world dispatch).',
    };
  });

  const trackingEvents: DeliveryTrackingEvent[] = orders.map((o, idx) => ({
    id: `trk-${runId}-${idx + 1}`,
    orderId: o.orderId,
    status: 'Awaiting Approval',
    note: `Proposed by Emergency Coordination Agent for ${o.destinationName}; awaiting human commander approval.`,
    timestamp: ts,
    isSimulated: true,
  }));

  addLog(
    7,
    'Emergency Coordination Agent',
    'INFO',
    `Generated unified Response Plan ${planId} with ${orders.length} draft relief orders. Submitted for Human-in-the-Loop approval.`,
  );

  const agent7Proposal: AgentProposal = {
    id: `prop-${runId}-7`,
    runId,
    agentNumber: 7,
    agentName: 'Emergency Coordination Agent',
    roleTitle: 'Unified Plan Synthesis & Human Approval Gate',
    summary: `Synthesized outputs from Agents 1–6 into Emergency Plan ${planId} (${orders.length} proposed relief orders). Held at Human-in-the-Loop gate prior to dispatch.`,
    inputsSummary: `Ranked zones, negotiated allocations, shortage warnings, OSRM routes`,
    outputsSummary: `${planId} · Status: Awaiting Approval · ${orders.length} orders queued`,
    confidenceLabel: 'Human Approval Required',
    structuredPayload: {
      planId,
      ordersCount: orders.length,
      approvalStatus: plan.approvalStatus,
    },
    createdAt: ts,
  };

  const run: SimulationRun = {
    runId,
    incidentId,
    scenarioName: incident.title,
    disasterType: incident.disasterType,
    severity: incident.severity,
    affectedPopulation: incident.affectedPopulation,
    communitiesCount: zones.length,
    blockedRoadsCount: blockedRoads.length,
    status: 'Completed (Awaiting Human Approval)',
    createdAt: ts,
  };

  return {
    run,
    incident,
    locations,
    resources,
    demands: negotiatedDemands,
    proposals: [
      agent1Proposal,
      agent2Proposal,
      agent3Proposal,
      agent4Proposal,
      agent5Proposal,
      agent6Proposal,
      agent7Proposal,
    ],
    negotiation,
    routes,
    plan,
    orders,
    trackingEvents,
    logs,
  };
}
