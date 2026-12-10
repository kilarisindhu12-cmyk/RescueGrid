import type {
  DigitalTwinConfig,
  DisasterType,
  Incident,
  LocationNode,
  ResourceItem,
  SeverityLevel,
} from '../../src/types/rescuegrid.ts';
import { computeShortageMetrics } from '../services/allocationService.ts';

interface ZoneTemplate {
  name: string;
  lat: number;
  lng: number;
  popShare: number;
  vulnerability: number;
  accessibility: number;
  notes: string;
}

const VIJAYAWADA_ZONES: ZoneTemplate[] = [
  {
    name: 'Bhavanipuram Riverside Ward',
    lat: 16.5208,
    lng: 80.5948,
    popShare: 0.42,
    vulnerability: 0.91,
    accessibility: 0.34,
    notes: 'Low-lying Krishna embankment ward with dense residential clusters.',
  },
  {
    name: 'Krishnalanka Lowland Sector',
    lat: 16.4986,
    lng: 80.6295,
    popShare: 0.34,
    vulnerability: 0.84,
    accessibility: 0.48,
    notes: 'Retaining wall seepage zone adjacent to canal outflow.',
  },
  {
    name: 'Patamata Canal Zone',
    lat: 16.4945,
    lng: 80.6692,
    popShare: 0.24,
    vulnerability: 0.67,
    accessibility: 0.72,
    notes: 'Urban drainage bottleneck near Eluru-Bandar corridor.',
  },
  {
    name: 'Ajit Singh Nagar Basin',
    lat: 16.5398,
    lng: 80.6425,
    popShare: 0.2,
    vulnerability: 0.88,
    accessibility: 0.42,
    notes: 'Budameru rivulet overflow pocket with multi-story shelter demand.',
  },
  {
    name: 'Gunadala Foothill Settlement',
    lat: 16.5234,
    lng: 80.6685,
    popShare: 0.16,
    vulnerability: 0.61,
    accessibility: 0.65,
    notes: 'Slope runoff and power feeder disruption risk.',
  },
  {
    name: 'Ibrahimpatnam Ferry Ward',
    lat: 16.5844,
    lng: 80.5262,
    popShare: 0.18,
    vulnerability: 0.79,
    accessibility: 0.39,
    notes: 'Riverbank access constrained by highway waterlogging.',
  },
];

const BLOCKED_ROAD_TEMPLATES = [
  {
    name: 'Prakasam Barrage Causeway',
    lat: 16.5059,
    lng: 80.6054,
    notes: 'Reported submerged approach lanes (unverified field report).',
  },
  {
    name: 'Bandar Canal Arterial Bridge',
    lat: 16.5018,
    lng: 80.6455,
    notes: 'Reported debris obstruction and high water flow (unverified).',
  },
  {
    name: 'NH-16 Benz Circle Underpass',
    lat: 16.4979,
    lng: 80.6534,
    notes: 'Reported severe waterlogging blocking heavy trucks.',
  },
  {
    name: 'Budameru Diversion Crossing',
    lat: 16.5335,
    lng: 80.6258,
    notes: 'Reported culvert washout requiring northern detour.',
  },
];

export const DEFAULT_DEMO_CONFIG: DigitalTwinConfig = {
  scenarioName: 'Vijayawada Krishna River Flood Exercise',
  region: 'Vijayawada Region, Andhra Pradesh, India',
  disasterType: 'Flood',
  severity: 'Critical',
  affectedPopulation: 5000,
  affectedCommunitiesCount: 3,
  blockedRoadsCount: 2,
  resourceMultiplier: 1.0,
  replenishmentLeadTimeDays: 3,
  customDemandMultiplier: 1.0,
  includeLiveWeather: true,
};

export async function fetchOptionalWeatherSummary(
  lat: number,
  lng: number,
  disasterType: DisasterType,
  includeLiveWeather: boolean,
): Promise<{ weatherContext: string; dataSourceLabel: string }> {
  const {
    fetchNasaFirmsHotspots,
    fetchOpenWeatherTelemetry,
  } = await import('../services/externalApisService.ts');

  const [owResult, firmsResult] = await Promise.all([
    includeLiveWeather ? fetchOpenWeatherTelemetry(lat, lng) : Promise.resolve(null),
    includeLiveWeather ? fetchNasaFirmsHotspots(lat, lng) : Promise.resolve(null),
  ]);

  const simulatedProfiles: Record<DisasterType, string> = {
    Flood:
      'Simulated meteorological profile: Sustained monsoon trough rainfall (145 mm / 24h), Krishna basin discharge elevated, surface runoff saturating low-lying wards.',
    Cyclone:
      'Simulated meteorological profile: Severe cyclonic squall gusts (110 km/h), coastal pressure drop (978 hPa), heavy storm-surge rainfall bands.',
    Earthquake:
      'Simulated seismic profile: Shallow 6.2 Mw simulated tremor sequence with aftershock advisory and structural utility disruption across older wards.',
  };

  const parts: string[] = [];
  if (owResult) {
    parts.push(owResult.summary);
  } else {
    parts.push(simulatedProfiles[disasterType]);
  }
  if (firmsResult && firmsResult.source === 'NASA FIRMS Live') {
    parts.push(firmsResult.summary);
  }

  const activeSources: string[] = ['Simulated Digital Twin'];
  if (owResult) activeSources.push('Live OpenWeather');
  if (firmsResult?.source === 'NASA FIRMS Live') activeSources.push('Live NASA FIRMS');

  return {
    weatherContext: parts.join(' '),
    dataSourceLabel:
      activeSources.length > 1
        ? activeSources.join(' + ')
        : 'Simulated Digital Twin Exercise (Fictional Demonstration Data)',
  };
}

export function getSeverityFactor(severity: SeverityLevel): number {
  switch (severity) {
    case 'Critical':
      return 1.35;
    case 'High':
      return 1.15;
    case 'Medium':
      return 0.9;
    case 'Low':
      return 0.65;
  }
}

export async function generateScenarioSnapshot(
  config: DigitalTwinConfig,
  incidentId: string,
): Promise<{
  incident: Incident;
  locations: LocationNode[];
  resources: ResourceItem[];
}> {
  const weather = await fetchOptionalWeatherSummary(
    16.5062,
    80.648,
    config.disasterType,
    config.includeLiveWeather,
  );

  const zoneCount = Math.max(2, Math.min(6, Math.round(config.affectedCommunitiesCount)));
  const blockedCount = Math.max(0, Math.min(4, Math.round(config.blockedRoadsCount)));

  const selectedTemplates = VIJAYAWADA_ZONES.slice(0, zoneCount);
  const totalShare = selectedTemplates.reduce((s, z) => s + z.popShare, 0);

  const affectedZones: LocationNode[] = selectedTemplates.map((tpl, idx) => {
    const pop = Math.max(150, Math.round((config.affectedPopulation * tpl.popShare) / totalShare));
    return {
      id: `zone-${idx + 1}`,
      incidentId,
      name: tpl.name,
      category: 'affected_zone',
      lat: tpl.lat,
      lng: tpl.lng,
      population: pop,
      vulnerabilityIndex: tpl.vulnerability,
      accessibilityScore: tpl.accessibility,
      riskScore: 0,
      riskLevel: 'Medium',
      priorityRank: idx + 1,
      roadStatus: idx === 0 && blockedCount > 0 ? 'Partial Access Constrained' : 'Passable (Unverified)',
      verificationStatus: 'Simulated Report',
      notes: tpl.notes,
    };
  });

  const staticInfrastructure: LocationNode[] = [
    {
      id: 'wh-1',
      incidentId,
      name: 'Gannavaram Regional Relief Warehouse',
      category: 'warehouse',
      lat: 16.5356,
      lng: 80.7852,
      population: 0,
      vulnerabilityIndex: 0.15,
      accessibilityScore: 0.95,
      riskScore: 15,
      riskLevel: 'Low',
      priorityRank: 99,
      roadStatus: 'Operational Staging Hub',
      verificationStatus: 'Simulated Report',
      notes: 'Primary bulk inventory depot near airport corridor.',
    },
    {
      id: 'dc-1',
      incidentId,
      name: 'Mangalagiri Forward Distribution Center',
      category: 'distribution_center',
      lat: 16.4352,
      lng: 80.5681,
      population: 0,
      vulnerabilityIndex: 0.22,
      accessibilityScore: 0.88,
      riskScore: 20,
      riskLevel: 'Low',
      priorityRank: 99,
      roadStatus: 'Operational Forward Hub',
      verificationStatus: 'Simulated Report',
      notes: 'Southern highway staging depot for rapid boat & medical dispatch.',
    },
    {
      id: 'sh-1',
      incidentId,
      name: 'Indira Gandhi Municipal Stadium Shelter',
      category: 'shelter',
      lat: 16.5048,
      lng: 80.6401,
      population: 650,
      vulnerabilityIndex: 0.3,
      accessibilityScore: 0.82,
      riskScore: 28,
      riskLevel: 'Low',
      priorityRank: 98,
      roadStatus: 'Active Emergency Shelter',
      verificationStatus: 'Simulated Report',
      notes: 'Elevated municipal relief camp (capacity 1,200).',
    },
    {
      id: 'sh-2',
      incidentId,
      name: 'Siddhartha College Relief Camp',
      category: 'shelter',
      lat: 16.5015,
      lng: 80.6652,
      population: 420,
      vulnerabilityIndex: 0.25,
      accessibilityScore: 0.86,
      riskScore: 24,
      riskLevel: 'Low',
      priorityRank: 98,
      roadStatus: 'Active Emergency Shelter',
      verificationStatus: 'Simulated Report',
      notes: 'Medical triage and temporary shelter facility.',
    },
  ];

  const blockedNodes: LocationNode[] = BLOCKED_ROAD_TEMPLATES.slice(0, blockedCount).map(
    (b, idx) => ({
      id: `road-blocked-${idx + 1}`,
      incidentId,
      name: b.name,
      category: 'blocked_road',
      lat: b.lat,
      lng: b.lng,
      population: 0,
      vulnerabilityIndex: 1.0,
      accessibilityScore: 0.0,
      riskScore: 95,
      riskLevel: 'Critical',
      priorityRank: 90,
      roadStatus: 'Reported Blocked (Unverified)',
      verificationStatus: 'Unverified Field Report',
      notes: b.notes,
    }),
  );

  // Build initial 7 emergency resource categories matching Section 5 & Section 15
  const mult = Math.max(0.25, config.resourceMultiplier);
  const demandMult = Math.max(0.5, config.customDemandMultiplier) * getSeverityFactor(config.severity);
  const popScale = config.affectedPopulation / 5000;
  const lead = Math.max(1, Math.round(config.replenishmentLeadTimeDays));

  const baseResources = [
    {
      id: 'res-food',
      name: 'Food Packets',
      unit: 'packets',
      baseStock: 2000,
      baseReqPer5k: 2600,
      baseDailyPer5k: 1150,
    },
    {
      id: 'res-water',
      name: 'Drinking Water',
      unit: 'bottles',
      baseStock: 2500,
      baseReqPer5k: 3400,
      baseDailyPer5k: 1600,
    },
    {
      id: 'res-medkits',
      name: 'Medical Kits',
      unit: 'kits',
      baseStock: 300,
      baseReqPer5k: 420,
      baseDailyPer5k: 140,
    },
    {
      id: 'res-medicines',
      name: 'Emergency Medicines',
      unit: 'packs',
      baseStock: 450,
      baseReqPer5k: 520,
      baseDailyPer5k: 165,
    },
    {
      id: 'res-boats',
      name: 'Rescue Boats',
      unit: 'vessels',
      baseStock: 5,
      baseReqPer5k: config.disasterType === 'Flood' ? 9 : 4,
      baseDailyPer5k: config.disasterType === 'Flood' ? 2.2 : 1.0,
    },
    {
      id: 'res-firstaid',
      name: 'First-Aid Equipment',
      unit: 'sets',
      baseStock: 400,
      baseReqPer5k: 460,
      baseDailyPer5k: 120,
    },
    {
      id: 'res-shelter',
      name: 'Temporary Shelter Supplies',
      unit: 'kits',
      baseStock: 350,
      baseReqPer5k: 480,
      baseDailyPer5k: 110,
    },
  ];

  const resources: ResourceItem[] = baseResources.map((item) => {
    const availableQuantity = Math.max(1, Math.round(item.baseStock * mult));
    const requiredQuantity = Math.max(1, Math.round(item.baseReqPer5k * popScale * demandMult));
    const dailyConsumption = Number(
      Math.max(0.5, item.baseDailyPer5k * popScale * demandMult).toFixed(1),
    );
    const { daysRemaining, shortageStatus } = computeShortageMetrics(
      availableQuantity,
      dailyConsumption,
      lead,
    );
    return {
      id: item.id,
      name: item.name,
      unit: item.unit,
      availableQuantity,
      requiredQuantity,
      dailyConsumption,
      replenishmentLeadTimeDays: lead,
      daysRemaining,
      shortageStatus,
      allocatedQuantity: 0,
    };
  });

  const incident: Incident = {
    id: incidentId,
    title: config.scenarioName,
    region: config.region,
    disasterType: config.disasterType,
    severity: config.severity,
    affectedPopulation: config.affectedPopulation,
    affectedCommunitiesCount: zoneCount,
    blockedRoadsCount: blockedCount,
    replenishmentLeadTimeDays: lead,
    situationSummary: `Simulated ${config.severity.toLowerCase()}-severity ${config.disasterType.toLowerCase()} scenario impacting ${config.affectedPopulation.toLocaleString()} residents across ${zoneCount} communities in ${config.region}, with ${blockedCount} reported road closures. Demonstration digital twin output—not a live disaster alert.`,
    weatherContext: weather.weatherContext,
    dataSourceLabel: weather.dataSourceLabel,
    createdAt: new Date().toISOString(),
  };

  return {
    incident,
    locations: [...affectedZones, ...staticInfrastructure, ...blockedNodes],
    resources,
  };
}
