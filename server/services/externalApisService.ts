import type { EmergencyPlan, Incident } from '../../src/types/rescuegrid.ts';

export interface IntegrationStatusSnapshot {
  geminiConfigured: boolean;
  openRouterConfigured: boolean;
  openWeatherConfigured: boolean;
  nasaFirmsConfigured: boolean;
  supabaseConfigured: boolean;
  osrmEndpoint: string;
}

export interface WeatherTelemetryResult {
  source: 'OpenWeather Live' | 'Simulated Profile';
  summary: string;
  tempC?: number;
  humidityPct?: number;
  windMs?: number;
}

export interface NasaFirmsTelemetryResult {
  source: 'NASA FIRMS Live' | 'Simulated Profile';
  hotspotCount: number;
  summary: string;
}

export function getIntegrationStatusSnapshot(): IntegrationStatusSnapshot {
  const isSet = (v?: string, placeholder?: string) =>
    Boolean(v && v.trim() && v.trim() !== placeholder);

  return {
    geminiConfigured: isSet(process.env.GEMINI_API_KEY, 'MY_GEMINI_API_KEY'),
    openRouterConfigured: isSet(process.env.OPENROUTER_API_KEY),
    openWeatherConfigured: isSet(process.env.OPENWEATHER_API_KEY),
    nasaFirmsConfigured: isSet(process.env.NASA_FIRMS_API_KEY),
    supabaseConfigured:
      isSet(process.env.SUPABASE_URL) && isSet(process.env.SUPABASE_ANON_KEY),
    osrmEndpoint:
      process.env.OSRM_BASE_URL?.trim() || 'https://router.project-osrm.org',
  };
}

export async function fetchOpenWeatherTelemetry(
  lat: number,
  lng: number,
): Promise<WeatherTelemetryResult | null> {
  const apiKey = process.env.OPENWEATHER_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${encodeURIComponent(apiKey)}&units=metric`,
      { signal: controller.signal },
    );
    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      weather?: Array<{ description?: string }>;
      main?: { temp?: number; humidity?: number };
      wind?: { speed?: number };
    };
    const desc = data.weather?.[0]?.description ?? 'conditions reported';
    const tempC = data.main?.temp;
    const humidityPct = data.main?.humidity;
    const windMs = data.wind?.speed;

    return {
      source: 'OpenWeather Live',
      tempC,
      humidityPct,
      windMs,
      summary: `OpenWeather observation: ${desc}, ${tempC ?? '--'}°C, humidity ${humidityPct ?? '--'}%, wind ${windMs ?? '--'} m/s.`,
    };
  } catch {
    return null;
  }
}

export async function fetchNasaFirmsHotspots(
  lat: number,
  lng: number,
): Promise<NasaFirmsTelemetryResult> {
  const apiKey = process.env.NASA_FIRMS_API_KEY?.trim();
  if (!apiKey) {
    return {
      source: 'Simulated Profile',
      hotspotCount: 0,
      summary: 'NASA FIRMS key not set; thermal anomaly check running in simulated mode.',
    };
  }

  try {
    const west = (lng - 0.6).toFixed(2);
    const south = (lat - 0.6).toFixed(2);
    const east = (lng + 0.6).toFixed(2);
    const north = (lat + 0.6).toFixed(2);
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(apiKey)}/VIIRS_SNPP_NRT/${west},${south},${east},${north}/1`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) {
      return {
        source: 'Simulated Profile',
        hotspotCount: 0,
        summary: `NASA FIRMS returned HTTP ${res.status}; using simulated thermal baseline.`,
      };
    }

    const csv = await res.text();
    const lines = csv
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const count = Math.max(0, lines.length - 1);

    return {
      source: 'NASA FIRMS Live',
      hotspotCount: count,
      summary: `NASA FIRMS VIIRS scan (${west},${south} to ${east},${north}): ${count} active thermal anomalies detected in past 24h.`,
    };
  } catch {
    return {
      source: 'Simulated Profile',
      hotspotCount: 0,
      summary: 'NASA FIRMS endpoint unreachable; using simulated thermal baseline.',
    };
  }
}

export async function callOpenRouterNegotiation(
  prompt: string,
  systemInstruction: string,
): Promise<{
  overallRationale: string;
  conflictRationales: Array<{
    conflictId: string;
    rationale: string;
    priorityBoostFactor: number;
  }>;
} | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL?.trim() || 'http://localhost:3000',
        'X-Title': 'RescueGrid AI EOC',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
      }),
    });
    clearTimeout(timeout);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content) as {
      overallRationale?: string;
      conflictRationales?: Array<{
        conflictId: string;
        rationale: string;
        priorityBoostFactor: number;
      }>;
    };

    if (!parsed.overallRationale) return null;
    return {
      overallRationale: parsed.overallRationale,
      conflictRationales: Array.isArray(parsed.conflictRationales)
        ? parsed.conflictRationales
        : [],
    };
  } catch {
    return null;
  }
}

export async function syncSnapshotToSupabase(
  incident: Incident,
  plan: EmergencyPlan,
): Promise<{ synced: boolean; detail: string }> {
  const url = process.env.SUPABASE_URL?.trim()?.replace(/\/$/, '');
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    return { synced: false, detail: 'Supabase not configured; persisted locally in SQLite.' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${url}/rest/v1/rescuegrid_plans`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        plan_id: plan.planId,
        incident_id: incident.id,
        title: incident.title,
        severity: incident.severity,
        approval_status: plan.approvalStatus,
        updated_at: plan.updatedAt,
      }),
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return {
        synced: false,
        detail: `Supabase table check returned HTTP ${res.status}; primary SQLite state saved.`,
      };
    }
    return { synced: true, detail: 'Mirrored emergency plan snapshot to Supabase REST API.' };
  } catch {
    return { synced: false, detail: 'Supabase unreachable; persisted locally in SQLite.' };
  }
}
