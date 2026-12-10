import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AgentLogEntry,
  AgentProposal,
  DeliveryRoute,
  DeliveryTrackingEvent,
  EmergencyPlan,
  Incident,
  LocationNode,
  NegotiationRecord,
  ReliefOrder,
  ResourceDemandItem,
  ResourceItem,
  SimulationRun,
} from '../src/types/rescuegrid.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'rescuegrid.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initializeSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      region TEXT NOT NULL,
      disaster_type TEXT NOT NULL,
      severity TEXT NOT NULL,
      affected_population INTEGER NOT NULL,
      affected_communities_count INTEGER NOT NULL,
      blocked_roads_count INTEGER NOT NULL,
      replenishment_lead_time_days INTEGER NOT NULL,
      situation_summary TEXT NOT NULL,
      weather_context TEXT NOT NULL,
      data_source_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      population INTEGER NOT NULL,
      vulnerability_index REAL NOT NULL,
      accessibility_score REAL NOT NULL,
      risk_score REAL NOT NULL,
      risk_level TEXT NOT NULL,
      priority_rank INTEGER NOT NULL,
      road_status TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      notes TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      available_quantity INTEGER NOT NULL,
      required_quantity INTEGER NOT NULL,
      daily_consumption REAL NOT NULL,
      replenishment_lead_time_days INTEGER NOT NULL,
      days_remaining REAL NOT NULL,
      shortage_status TEXT NOT NULL,
      allocated_quantity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resource_demand (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      location_name TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      resource_name TEXT NOT NULL,
      required_quantity INTEGER NOT NULL,
      proposed_quantity INTEGER NOT NULL,
      negotiated_quantity INTEGER NOT NULL,
      urgency_weight REAL NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_proposals (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      agent_number INTEGER NOT NULL,
      agent_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      summary TEXT NOT NULL,
      inputs_summary TEXT NOT NULL,
      outputs_summary TEXT NOT NULL,
      confidence_label TEXT NOT NULL,
      structured_payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS negotiations (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      ai_provider TEXT NOT NULL,
      ai_notice TEXT NOT NULL,
      conflicts_detected TEXT NOT NULL,
      overall_rationale TEXT NOT NULL,
      constraint_verified INTEGER NOT NULL,
      revised_allocations TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emergency_plans (
      plan_id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL,
      run_id TEXT NOT NULL,
      priority_level TEXT NOT NULL,
      target_communities TEXT NOT NULL,
      proposed_resources TEXT NOT NULL,
      delivery_routes TEXT NOT NULL,
      agent_recommendations TEXT NOT NULL,
      risk_warnings TEXT NOT NULL,
      approval_status TEXT NOT NULL,
      reviewer_note TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS relief_orders (
      order_id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      incident_id TEXT NOT NULL,
      destination_id TEXT NOT NULL,
      destination_name TEXT NOT NULL,
      warehouse_id TEXT NOT NULL,
      warehouse_name TEXT NOT NULL,
      allocated_supplies_summary TEXT NOT NULL,
      supplies_breakdown TEXT NOT NULL,
      estimated_duration_minutes REAL NOT NULL,
      distance_km REAL NOT NULL,
      status TEXT NOT NULL,
      last_update TEXT NOT NULL,
      simulated_notice TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS delivery_tracking (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      is_simulated INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES relief_orders(order_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS simulation_runs (
      run_id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL,
      scenario_name TEXT NOT NULL,
      disaster_type TEXT NOT NULL,
      severity TEXT NOT NULL,
      affected_population INTEGER NOT NULL,
      communities_count INTEGER NOT NULL,
      blocked_roads_count INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_logs (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      agent_number INTEGER NOT NULL,
      agent_name TEXT NOT NULL,
      level TEXT NOT NULL,
      message TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
  `);
}

export function clearScenarioTables(): void {
  db.exec(`
    DELETE FROM delivery_tracking;
    DELETE FROM relief_orders;
    DELETE FROM emergency_plans;
    DELETE FROM negotiations;
    DELETE FROM agent_proposals;
    DELETE FROM resource_demand;
    DELETE FROM locations;
    DELETE FROM incidents;
    DELETE FROM agent_logs;
  `);
}

export function saveIncident(incident: Incident): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO incidents (
      id, title, region, disaster_type, severity, affected_population,
      affected_communities_count, blocked_roads_count, replenishment_lead_time_days,
      situation_summary, weather_context, data_source_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    incident.id,
    incident.title,
    incident.region,
    incident.disasterType,
    incident.severity,
    incident.affectedPopulation,
    incident.affectedCommunitiesCount,
    incident.blockedRoadsCount,
    incident.replenishmentLeadTimeDays,
    incident.situationSummary,
    incident.weatherContext,
    incident.dataSourceLabel,
    incident.createdAt,
  );
}

export function getLatestIncident(): Incident | null {
  const row = db
    .prepare('SELECT * FROM incidents ORDER BY created_at DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    region: String(row.region),
    disasterType: row.disaster_type as Incident['disasterType'],
    severity: row.severity as Incident['severity'],
    affectedPopulation: Number(row.affected_population),
    affectedCommunitiesCount: Number(row.affected_communities_count),
    blockedRoadsCount: Number(row.blocked_roads_count),
    replenishmentLeadTimeDays: Number(row.replenishment_lead_time_days),
    situationSummary: String(row.situation_summary),
    weatherContext: String(row.weather_context),
    dataSourceLabel: String(row.data_source_label),
    createdAt: String(row.created_at),
  };
}

export function saveLocations(locations: LocationNode[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO locations (
      id, incident_id, name, category, lat, lng, population, vulnerability_index,
      accessibility_score, risk_score, risk_level, priority_rank, road_status,
      verification_status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const loc of locations) {
    stmt.run(
      loc.id,
      loc.incidentId,
      loc.name,
      loc.category,
      loc.lat,
      loc.lng,
      loc.population,
      loc.vulnerabilityIndex,
      loc.accessibilityScore,
      loc.riskScore,
      loc.riskLevel,
      loc.priorityRank,
      loc.roadStatus,
      loc.verificationStatus,
      loc.notes,
    );
  }
}

export function getLocationsByIncident(incidentId: string): LocationNode[] {
  const rows = db
    .prepare('SELECT * FROM locations WHERE incident_id = ? ORDER BY priority_rank ASC, name ASC')
    .all(incidentId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    incidentId: String(row.incident_id),
    name: String(row.name),
    category: row.category as LocationNode['category'],
    lat: Number(row.lat),
    lng: Number(row.lng),
    population: Number(row.population),
    vulnerabilityIndex: Number(row.vulnerability_index),
    accessibilityScore: Number(row.accessibility_score),
    riskScore: Number(row.risk_score),
    riskLevel: row.risk_level as LocationNode['riskLevel'],
    priorityRank: Number(row.priority_rank),
    roadStatus: String(row.road_status),
    verificationStatus: row.verification_status as LocationNode['verificationStatus'],
    notes: String(row.notes),
  }));
}

export function saveResources(resources: ResourceItem[]): void {
  db.exec('DELETE FROM resources;');
  const stmt = db.prepare(`
    INSERT INTO resources (
      id, name, unit, available_quantity, required_quantity, daily_consumption,
      replenishment_lead_time_days, days_remaining, shortage_status, allocated_quantity
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of resources) {
    stmt.run(
      r.id,
      r.name,
      r.unit,
      r.availableQuantity,
      r.requiredQuantity,
      r.dailyConsumption,
      r.replenishmentLeadTimeDays,
      r.daysRemaining,
      r.shortageStatus,
      r.allocatedQuantity,
    );
  }
}

export function getResources(): ResourceItem[] {
  const rows = db
    .prepare('SELECT * FROM resources ORDER BY name ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    unit: String(row.unit),
    availableQuantity: Number(row.available_quantity),
    requiredQuantity: Number(row.required_quantity),
    dailyConsumption: Number(row.daily_consumption),
    replenishmentLeadTimeDays: Number(row.replenishment_lead_time_days),
    daysRemaining: Number(row.days_remaining),
    shortageStatus: row.shortage_status as ResourceItem['shortageStatus'],
    allocatedQuantity: Number(row.allocated_quantity),
  }));
}

export function updateResourceQuantity(
  resourceId: string,
  availableQuantity: number,
  replenishmentLeadTimeDays: number,
): ResourceItem | null {
  const existing = db
    .prepare('SELECT * FROM resources WHERE id = ?')
    .get(resourceId) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const dailyConsumption = Math.max(0.1, Number(existing.daily_consumption));
  const daysRemaining = Number((availableQuantity / dailyConsumption).toFixed(2));
  const shortageStatus: ResourceItem['shortageStatus'] =
    daysRemaining < 1.5
      ? 'Critical Shortage'
      : daysRemaining < replenishmentLeadTimeDays
        ? 'Early Warning'
        : 'Nominal';

  db.prepare(`
    UPDATE resources
    SET available_quantity = ?, replenishment_lead_time_days = ?, days_remaining = ?, shortage_status = ?
    WHERE id = ?
  `).run(availableQuantity, replenishmentLeadTimeDays, daysRemaining, shortageStatus, resourceId);

  return getResources().find((r) => r.id === resourceId) ?? null;
}

export function saveDemands(demands: ResourceDemandItem[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO resource_demand (
      id, incident_id, location_id, location_name, resource_id, resource_name,
      required_quantity, proposed_quantity, negotiated_quantity, urgency_weight
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of demands) {
    stmt.run(
      d.id,
      d.incidentId,
      d.locationId,
      d.locationName,
      d.resourceId,
      d.resourceName,
      d.requiredQuantity,
      d.proposedQuantity,
      d.negotiatedQuantity,
      d.urgencyWeight,
    );
  }
}

export function getDemandsByIncident(incidentId: string): ResourceDemandItem[] {
  const rows = db
    .prepare('SELECT * FROM resource_demand WHERE incident_id = ?')
    .all(incidentId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    incidentId: String(row.incident_id),
    locationId: String(row.location_id),
    locationName: String(row.location_name),
    resourceId: String(row.resource_id),
    resourceName: String(row.resource_name),
    requiredQuantity: Number(row.required_quantity),
    proposedQuantity: Number(row.proposed_quantity),
    negotiatedQuantity: Number(row.negotiated_quantity),
    urgencyWeight: Number(row.urgency_weight),
  }));
}

export function saveProposals(proposals: AgentProposal[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO agent_proposals (
      id, run_id, agent_number, agent_name, role_title, summary,
      inputs_summary, outputs_summary, confidence_label, structured_payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of proposals) {
    stmt.run(
      p.id,
      p.runId,
      p.agentNumber,
      p.agentName,
      p.roleTitle,
      p.summary,
      p.inputsSummary,
      p.outputsSummary,
      p.confidenceLabel,
      JSON.stringify(p.structuredPayload),
      p.createdAt,
    );
  }
}

export function getProposalsByRun(runId: string): AgentProposal[] {
  const rows = db
    .prepare('SELECT * FROM agent_proposals WHERE run_id = ? ORDER BY agent_number ASC')
    .all(runId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    runId: String(row.run_id),
    agentNumber: Number(row.agent_number),
    agentName: String(row.agent_name),
    roleTitle: String(row.role_title),
    summary: String(row.summary),
    inputsSummary: String(row.inputs_summary),
    outputsSummary: String(row.outputs_summary),
    confidenceLabel: String(row.confidence_label),
    structuredPayload: JSON.parse(String(row.structured_payload)),
    createdAt: String(row.created_at),
  }));
}

export function saveNegotiation(neg: NegotiationRecord): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO negotiations (
      id, run_id, ai_provider, ai_notice, conflicts_detected, overall_rationale,
      constraint_verified, revised_allocations, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    neg.id,
    neg.runId,
    neg.aiProvider,
    neg.aiNotice,
    JSON.stringify(neg.conflictsDetected),
    neg.overallRationale,
    neg.constraintVerified ? 1 : 0,
    JSON.stringify(neg.revisedAllocations),
    neg.createdAt,
  );
}

export function getNegotiationByRun(runId: string): NegotiationRecord | null {
  const row = db
    .prepare('SELECT * FROM negotiations WHERE run_id = ? LIMIT 1')
    .get(runId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    runId: String(row.run_id),
    aiProvider: row.ai_provider as NegotiationRecord['aiProvider'],
    aiNotice: String(row.ai_notice),
    conflictsDetected: JSON.parse(String(row.conflicts_detected)),
    overallRationale: String(row.overall_rationale),
    constraintVerified: Number(row.constraint_verified) === 1,
    revisedAllocations: JSON.parse(String(row.revised_allocations)),
    createdAt: String(row.created_at),
  };
}

export function saveEmergencyPlan(plan: EmergencyPlan): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO emergency_plans (
      plan_id, incident_id, run_id, priority_level, target_communities,
      proposed_resources, delivery_routes, agent_recommendations, risk_warnings,
      approval_status, reviewer_note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    plan.planId,
    plan.incidentId,
    plan.runId,
    plan.priorityLevel,
    JSON.stringify(plan.targetCommunities),
    JSON.stringify(plan.proposedResources),
    JSON.stringify(plan.deliveryRoutes),
    JSON.stringify(plan.agentRecommendations),
    JSON.stringify(plan.riskWarnings),
    plan.approvalStatus,
    plan.reviewerNote,
    plan.updatedAt,
  );
}

export function getLatestPlan(): EmergencyPlan | null {
  const row = db
    .prepare('SELECT * FROM emergency_plans ORDER BY updated_at DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    planId: String(row.plan_id),
    incidentId: String(row.incident_id),
    runId: String(row.run_id),
    priorityLevel: row.priority_level as EmergencyPlan['priorityLevel'],
    targetCommunities: JSON.parse(String(row.target_communities)),
    proposedResources: JSON.parse(String(row.proposed_resources)),
    deliveryRoutes: JSON.parse(String(row.delivery_routes)) as DeliveryRoute[],
    agentRecommendations: JSON.parse(String(row.agent_recommendations)),
    riskWarnings: JSON.parse(String(row.risk_warnings)),
    approvalStatus: row.approval_status as EmergencyPlan['approvalStatus'],
    reviewerNote: String(row.reviewer_note),
    updatedAt: String(row.updated_at),
  };
}

export function saveReliefOrders(orders: ReliefOrder[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO relief_orders (
      order_id, plan_id, incident_id, destination_id, destination_name,
      warehouse_id, warehouse_name, allocated_supplies_summary, supplies_breakdown,
      estimated_duration_minutes, distance_km, status, last_update, simulated_notice
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const o of orders) {
    stmt.run(
      o.orderId,
      o.planId,
      o.incidentId,
      o.destinationId,
      o.destinationName,
      o.warehouseId,
      o.warehouseName,
      o.allocatedSuppliesSummary,
      JSON.stringify(o.suppliesBreakdown),
      o.estimatedDurationMinutes,
      o.distanceKm,
      o.status,
      o.lastUpdate,
      o.simulatedNotice,
    );
  }
}

export function getReliefOrdersByPlan(planId: string): ReliefOrder[] {
  const rows = db
    .prepare('SELECT * FROM relief_orders WHERE plan_id = ? ORDER BY order_id ASC')
    .all(planId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    orderId: String(row.order_id),
    planId: String(row.plan_id),
    incidentId: String(row.incident_id),
    destinationId: String(row.destination_id),
    destinationName: String(row.destination_name),
    warehouseId: String(row.warehouse_id),
    warehouseName: String(row.warehouse_name),
    allocatedSuppliesSummary: String(row.allocated_supplies_summary),
    suppliesBreakdown: JSON.parse(String(row.supplies_breakdown)),
    estimatedDurationMinutes: Number(row.estimated_duration_minutes),
    distanceKm: Number(row.distance_km),
    status: row.status as ReliefOrder['status'],
    lastUpdate: String(row.last_update),
    simulatedNotice: String(row.simulated_notice),
  }));
}

export function updateReliefOrderStatus(orderId: string, status: ReliefOrder['status']): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE relief_orders SET status = ?, last_update = ? WHERE order_id = ?').run(
    status,
    now,
    orderId,
  );
}

export function updateAllOrdersForPlan(planId: string, status: ReliefOrder['status']): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE relief_orders SET status = ?, last_update = ? WHERE plan_id = ?').run(
    status,
    now,
    planId,
  );
}

export function addTrackingEvent(event: DeliveryTrackingEvent): void {
  db.prepare(`
    INSERT INTO delivery_tracking (id, order_id, status, note, timestamp, is_simulated)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    event.id,
    event.orderId,
    event.status,
    event.note,
    event.timestamp,
    event.isSimulated ? 1 : 0,
  );
}

export function getTrackingEvents(): DeliveryTrackingEvent[] {
  const rows = db
    .prepare('SELECT * FROM delivery_tracking ORDER BY timestamp DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    orderId: String(row.order_id),
    status: row.status as DeliveryTrackingEvent['status'],
    note: String(row.note),
    timestamp: String(row.timestamp),
    isSimulated: Number(row.is_simulated) === 1,
  }));
}

export function saveSimulationRun(run: SimulationRun): void {
  db.prepare(`
    INSERT OR REPLACE INTO simulation_runs (
      run_id, incident_id, scenario_name, disaster_type, severity,
      affected_population, communities_count, blocked_roads_count, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    run.runId,
    run.incidentId,
    run.scenarioName,
    run.disasterType,
    run.severity,
    run.affectedPopulation,
    run.communitiesCount,
    run.blockedRoadsCount,
    run.status,
    run.createdAt,
  );
}

export function getSimulationRuns(): SimulationRun[] {
  const rows = db
    .prepare('SELECT * FROM simulation_runs ORDER BY created_at DESC LIMIT 15')
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    runId: String(row.run_id),
    incidentId: String(row.incident_id),
    scenarioName: String(row.scenario_name),
    disasterType: row.disaster_type as SimulationRun['disasterType'],
    severity: row.severity as SimulationRun['severity'],
    affectedPopulation: Number(row.affected_population),
    communitiesCount: Number(row.communities_count),
    blockedRoadsCount: Number(row.blocked_roads_count),
    status: String(row.status),
    createdAt: String(row.created_at),
  }));
}

export function saveAgentLogs(logs: AgentLogEntry[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO agent_logs (id, run_id, agent_number, agent_name, level, message, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const log of logs) {
    stmt.run(
      log.id,
      log.runId,
      log.agentNumber,
      log.agentName,
      log.level,
      log.message,
      log.timestamp,
    );
  }
}

export function getAgentLogs(runId: string): AgentLogEntry[] {
  const rows = db
    .prepare('SELECT * FROM agent_logs WHERE run_id = ? ORDER BY agent_number ASC, timestamp ASC')
    .all(runId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    runId: String(row.run_id),
    agentNumber: Number(row.agent_number),
    agentName: String(row.agent_name),
    level: row.level as AgentLogEntry['level'],
    message: String(row.message),
    timestamp: String(row.timestamp),
  }));
}
