import type { DeliveryRoute, LocationNode } from '../../src/types/rescuegrid.ts';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pointToSegmentDistanceKm(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return haversineKm(px, py, ax, ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return haversineKm(px, py, ax + t * dx, ay + t * dy);
}

interface OsrmResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: {
      coordinates: Array<[number, number]>;
    };
  }>;
}

async function fetchOsrmRoute(
  coords: Array<[number, number]>, // [lat, lng]
): Promise<{
  distanceKm: number;
  durationMinutes: number;
  geometry: Array<[number, number]>;
} | null> {
  try {
    const coordStr = coords.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const baseUrl =
      process.env.OSRM_BASE_URL?.trim()?.replace(/\/$/, '') ||
      'https://router.project-osrm.org';
    const url = `${baseUrl}/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RescueGrid-AI-Prototype/1.0',
      },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;
    const data = (await response.json()) as OsrmResponse;
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) return null;

    const primary = data.routes[0];
    const geometry: Array<[number, number]> = primary.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);

    return {
      distanceKm: Number((primary.distance / 1000).toFixed(2)),
      durationMinutes: Math.max(5, Math.round(primary.duration / 60)),
      geometry,
    };
  } catch {
    return null;
  }
}

export async function calculateLogisticsRoutes(
  locations: LocationNode[],
): Promise<DeliveryRoute[]> {
  const hubs = locations.filter(
    (l) => l.category === 'warehouse' || l.category === 'distribution_center',
  );
  const zones = locations
    .filter((l) => l.category === 'affected_zone')
    .sort((a, b) => a.priorityRank - b.priorityRank);
  const closures = locations.filter((l) => l.category === 'blocked_road');

  if (hubs.length === 0 || zones.length === 0) return [];

  const routes: DeliveryRoute[] = [];

  for (const zone of zones) {
    // Select nearest supply warehouse/distribution hub
    let bestHub = hubs[0];
    let bestDist = Infinity;
    for (const hub of hubs) {
      const d = haversineKm(hub.lat, hub.lng, zone.lat, zone.lng);
      if (d < bestDist) {
        bestDist = d;
        bestHub = hub;
      }
    }

    // Check if any reported blocked road lies near the direct corridor (< 1.8km from line segment)
    const intersectingClosures = closures.filter(
      (c) =>
        pointToSegmentDistanceKm(c.lat, c.lng, bestHub.lat, bestHub.lng, zone.lat, zone.lng) <
        1.8,
    );

    const directOsrm = await fetchOsrmRoute([
      [bestHub.lat, bestHub.lng],
      [zone.lat, zone.lng],
    ]);

    let detourOsrm: {
      distanceKm: number;
      durationMinutes: number;
      geometry: Array<[number, number]>;
    } | null = null;

    // If a closure intersects the direct route, compute a northern/southern detour waypoint
    if (intersectingClosures.length > 0) {
      const midLat = (bestHub.lat + zone.lat) / 2 + 0.022;
      const midLng = (bestHub.lng + zone.lng) / 2 + 0.022;
      detourOsrm = await fetchOsrmRoute([
        [bestHub.lat, bestHub.lng],
        [midLat, midLng],
        [zone.lat, zone.lng],
      ]);
    }

    const fallbackDist = Number(
      Math.max(1.8, bestDist * (intersectingClosures.length > 0 ? 1.55 : 1.32)).toFixed(2),
    );
    const fallbackDuration = Math.max(8, Math.round((fallbackDist / 28) * 60));

    const fallbackGeom: Array<[number, number]> =
      intersectingClosures.length > 0
        ? [
            [bestHub.lat, bestHub.lng],
            [(bestHub.lat + zone.lat) / 2 + 0.018, (bestHub.lng + zone.lng) / 2 + 0.018],
            [zone.lat, zone.lng],
          ]
        : [
            [bestHub.lat, bestHub.lng],
            [(bestHub.lat + zone.lat) / 2 + 0.004, (bestHub.lng + zone.lng) / 2 - 0.004],
            [zone.lat, zone.lng],
          ];

    const activeRoute = detourOsrm ?? directOsrm;
    const avoidedNames = intersectingClosures.map((c) => c.name);

    routes.push({
      id: `route-${bestHub.id}-${zone.id}`,
      originId: bestHub.id,
      originName: bestHub.name,
      destinationId: zone.id,
      destinationName: zone.name,
      distanceKm: activeRoute ? activeRoute.distanceKm : fallbackDist,
      durationMinutes: activeRoute ? activeRoute.durationMinutes : fallbackDuration,
      routeSource: activeRoute ? 'OSRM Live Routing' : 'Fallback Demonstration Route',
      verificationStatus:
        avoidedNames.length > 0
          ? 'Rerouted Around Reported Closure'
          : 'Unverified Field Corridor',
      avoidedClosures: avoidedNames,
      geometry: activeRoute ? activeRoute.geometry : fallbackGeom,
      alternativeGeometry:
        detourOsrm && directOsrm ? directOsrm.geometry : undefined,
      alternativeDistanceKm:
        detourOsrm && directOsrm ? directOsrm.distanceKm : undefined,
      alternativeDurationMinutes:
        detourOsrm && directOsrm ? directOsrm.durationMinutes : undefined,
      safetyDisclaimer:
        avoidedNames.length > 0
          ? `Avoids reported unverified closure (${avoidedNames.join(', ')}). Field reconnaissance required before convoy dispatch.`
          : 'Route geometry calculated via routing network; road passability is NOT field-verified.',
    });
  }

  return routes;
}
