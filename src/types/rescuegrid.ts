export type DisasterType = 'Flood' | 'Cyclone' | 'Earthquake';
export type SeverityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type LocationCategory =
  | 'affected_zone'
  | 'shelter'
  | 'warehouse'
  | 'distribution_center'
  | 'blocked_road';

export type OrderStatus =
  | 'Proposed'
  | 'Awaiting Approval'
  | 'Approved'
  | 'Preparing'
  | 'Dispatched'
  | 'In Transit'
  | 'Delivered'
  | 'Rejected'
  | 'Revision Requested';

export type ApprovalStatus =
  | 'Awaiting Approval'
  | 'Approved'
  | 'Rejected'
  | 'Revision Requested';

export interface Incident {
  id: string;
  title: string;
  region: string;
  disasterType: DisasterType;
  severity: SeverityLevel;
  affectedPopulation: number;
  affectedCommunitiesCount: number;
  blockedRoadsCount: number;
  replenishmentLeadTimeDays: number;
  situationSummary: string;
  weatherContext: string;
  dataSourceLabel: string;
  createdAt: string;
}

export interface LocationNode {
  id: string;
  incidentId: string;
  name: string;
  category: LocationCategory;
  lat: number;
  lng: number;
  population: number;
  vulnerabilityIndex: number;
  accessibilityScore: number;
  riskScore: number;
  riskLevel: SeverityLevel;
  priorityRank: number;
  roadStatus: string;
  verificationStatus: 'Simulated Report' | 'Unverified Field Report' | 'Verified Clear' | 'Verified Blocked';
  notes: string;
}

export interface ResourceItem {
  id: string;
  name: string;
  unit: string;
  availableQuantity: number;
  requiredQuantity: number;
  dailyConsumption: number;
  replenishmentLeadTimeDays: number;
  daysRemaining: number;
  shortageStatus: 'Critical Shortage' | 'Early Warning' | 'Nominal';
  allocatedQuantity: number;
}

export interface ResourceDemandItem {
  id: string;
  incidentId: string;
  locationId: string;
  locationName: string;
  resourceId: string;
  resourceName: string;
  requiredQuantity: number;
  proposedQuantity: number;
  negotiatedQuantity: number;
  urgencyWeight: number;
}

export interface AgentProposal {
  id: string;
  runId: string;
  agentNumber: number;
  agentName: string;
  roleTitle: string;
  summary: string;
  inputsSummary: string;
  outputsSummary: string;
  confidenceLabel: string;
  structuredPayload: Record<string, unknown>;
  createdAt: string;
}

export interface NegotiationConflict {
  id: string;
  topic: string;
  resourceName: string;
  zoneName: string;
  resourceAgentProposal: number;
  riskAgentRecommendation: string;
  predictionAgentWarning: string;
  revisedAllocation: number;
  availableCap: number;
  rationale: string;
}

export interface NegotiationRecord {
  id: string;
  runId: string;
  aiProvider: 'gemini-4-hydrogen' | 'openrouter-llm' | 'deterministic-fallback';
  aiNotice: string;
  conflictsDetected: NegotiationConflict[];
  overallRationale: string;
  constraintVerified: boolean;
  revisedAllocations: Array<{
    locationId: string;
    locationName: string;
    resourceId: string;
    resourceName: string;
    initialProposed: number;
    negotiatedFinal: number;
    availableInventoryCap: number;
  }>;
  createdAt: string;
}

export interface DeliveryRoute {
  id: string;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  distanceKm: number;
  durationMinutes: number;
  routeSource: 'OSRM Live Routing' | 'Fallback Demonstration Route';
  verificationStatus: 'Unverified Field Corridor' | 'Simulated Clear Corridor' | 'Rerouted Around Reported Closure';
  avoidedClosures: string[];
  geometry: Array<[number, number]>;
  alternativeGeometry?: Array<[number, number]>;
  alternativeDistanceKm?: number;
  alternativeDurationMinutes?: number;
  safetyDisclaimer: string;
}

export interface EmergencyPlan {
  planId: string;
  incidentId: string;
  runId: string;
  priorityLevel: SeverityLevel;
  targetCommunities: string[];
  proposedResources: Array<{
    resourceName: string;
    totalAllocated: number;
    availableQuantity: number;
    unit: string;
  }>;
  deliveryRoutes: DeliveryRoute[];
  agentRecommendations: string[];
  riskWarnings: string[];
  approvalStatus: ApprovalStatus;
  reviewerNote: string;
  updatedAt: string;
}

export interface ReliefOrder {
  orderId: string;
  planId: string;
  incidentId: string;
  destinationId: string;
  destinationName: string;
  warehouseId: string;
  warehouseName: string;
  allocatedSuppliesSummary: string;
  suppliesBreakdown: Array<{ resourceName: string; quantity: number; unit: string }>;
  estimatedDurationMinutes: number;
  distanceKm: number;
  status: OrderStatus;
  lastUpdate: string;
  simulatedNotice: string;
}

export interface DeliveryTrackingEvent {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  timestamp: string;
  isSimulated: boolean;
}

export interface SimulationRun {
  runId: string;
  incidentId: string;
  scenarioName: string;
  disasterType: DisasterType;
  severity: SeverityLevel;
  affectedPopulation: number;
  communitiesCount: number;
  blockedRoadsCount: number;
  status: string;
  createdAt: string;
}

export interface AgentLogEntry {
  id: string;
  runId: string;
  agentNumber: number;
  agentName: string;
  level: 'INFO' | 'WARNING' | 'CRITICAL' | 'NEGOTIATION';
  message: string;
  timestamp: string;
}

export interface PredictiveForecast {
  resourceId: string;
  resourceName: string;
  unit: string;
  availableQuantity: number;
  requiredQuantity: number;
  dailyConsumption: number;
  daysRemaining: number;
  replenishmentLeadTimeDays: number;
  estimatedShortageDate: string;
  replenishmentNeeded: number;
  shortageStatus: 'Critical Shortage' | 'Early Warning' | 'Nominal';
  projectionSeries: Array<{
    day: number;
    label: string;
    projectedStock: number;
    cumulativeDemand: number;
  }>;
  forecastMethodLabel: string;
}

export interface DigitalTwinConfig {
  scenarioName: string;
  region: string;
  disasterType: DisasterType;
  severity: SeverityLevel;
  affectedPopulation: number;
  affectedCommunitiesCount: number;
  blockedRoadsCount: number;
  resourceMultiplier: number;
  replenishmentLeadTimeDays: number;
  customDemandMultiplier: number;
  includeLiveWeather: boolean;
  operatorRevisionNote?: string;
}

export interface RescueGridState {
  incident: Incident;
  locations: LocationNode[];
  resources: ResourceItem[];
  demands: ResourceDemandItem[];
  proposals: AgentProposal[];
  negotiation: NegotiationRecord | null;
  routes: DeliveryRoute[];
  plan: EmergencyPlan | null;
  orders: ReliefOrder[];
  trackingEvents: DeliveryTrackingEvent[];
  simulationRuns: SimulationRun[];
  agentLogs: AgentLogEntry[];
  forecasts: PredictiveForecast[];
  integrations: {
    geminiConfigured: boolean;
    openRouterConfigured: boolean;
    openWeatherConfigured: boolean;
    nasaFirmsConfigured: boolean;
    supabaseConfigured: boolean;
    osrmEndpoint: string;
    nasaFirmsSummary?: string;
    osrmActiveRoutesCount?: number;
  };
}
