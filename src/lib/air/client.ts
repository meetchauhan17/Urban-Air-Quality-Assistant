import "server-only";
import {
  AirReading,
  HourlyForecastItem,
  roundCoordinate,
} from "@/lib/domain";
import { categoryForAqi, clampAqi } from "@/lib/engine/aqi";

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
}

export interface AirDataBundle {
  reading: AirReading;
  forecast: HourlyForecastItem[];
  cached?: boolean;
}

interface CacheEntry {
  data: AirDataBundle;
  expiresAt: number;
}

const AIR_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const UPSTREAM_TIMEOUT_MS = 8000; // 8 seconds
const airCache = new Map<string, CacheEntry>();

export function clearAirCacheForTest() {
  airCache.clear();
}

export class UpstreamUnavailableError extends Error {
  readonly code = "UPSTREAM_UNAVAILABLE";
  constructor() {
    super("Upstream air service unavailable");
    this.name = "UpstreamUnavailableError";
  }
}

async function fetchWithTimeout(url: string, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new UpstreamUnavailableError();
    }
    return (await res.json()) as unknown;
  } catch (err) {
    if (err instanceof UpstreamUnavailableError) throw err;
    throw new UpstreamUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    name?: string;
    admin1?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

export async function searchLocations(query: string): Promise<GeocodeResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query.trim()
  )}&count=5&language=en&format=json`;

  const json = (await fetchWithTimeout(url)) as OpenMeteoGeocodeResponse;
  const rows = Array.isArray(json?.results) ? json.results : [];

  return rows
    .filter(
      (r) =>
        typeof r.name === "string" &&
        typeof r.latitude === "number" &&
        typeof r.longitude === "number"
    )
    .slice(0, 5)
    .map((r) => {
      const parts = [r.name, r.admin1, r.country].filter(
        (p): p is string => typeof p === "string" && p.trim().length > 0
      );
      return {
        label: parts.join(", "),
        latitude: roundCoordinate(r.latitude!),
        longitude: roundCoordinate(r.longitude!),
      };
    });
}

interface OpenMeteoAirResponse {
  current?: {
    time?: string;
    us_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    ozone?: number | null;
  };
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
  };
}

export async function fetchAirQuality(
  rawLat: number,
  rawLon: number
): Promise<AirDataBundle> {
  const lat = roundCoordinate(rawLat);
  const lon = roundCoordinate(rawLon);
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;

  const now = Date.now();
  const hit = airCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return { ...hit.data, cached: true };
  }

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5&forecast_days=2&timezone=auto`;
  const json = (await fetchWithTimeout(url)) as OpenMeteoAirResponse;

  const current = json?.current;
  if (!current || typeof current.us_aqi !== "number") {
    throw new UpstreamUnavailableError();
  }

  const aqi = clampAqi(current.us_aqi);
  const cat = categoryForAqi(aqi);

  const reading: AirReading = {
    aqi,
    category: cat.id,
    pm25:
      typeof current.pm2_5 === "number" ? Math.round(current.pm2_5 * 10) / 10 : undefined,
    pm10:
      typeof current.pm10 === "number" ? Math.round(current.pm10 * 10) / 10 : undefined,
    no2:
      typeof current.nitrogen_dioxide === "number"
        ? Math.round(current.nitrogen_dioxide * 10) / 10
        : undefined,
    o3:
      typeof current.ozone === "number" ? Math.round(current.ozone * 10) / 10 : undefined,
    time:
      typeof current.time === "string"
        ? current.time
        : new Date().toISOString(),
    source: "live",
  };

  const times = Array.isArray(json?.hourly?.time) ? json.hourly!.time! : [];
  const aqis = Array.isArray(json?.hourly?.us_aqi) ? json.hourly!.us_aqi! : [];
  const pm25s = Array.isArray(json?.hourly?.pm2_5) ? json.hourly!.pm2_5! : [];

  // Start forecast from the current hour if present in hourly.time, otherwise index 0
  const currentTimePrefix = reading.time.slice(0, 13);
  const matchIdx = times.findIndex((t) => t.startsWith(currentTimePrefix));
  const startIdx = matchIdx >= 0 ? matchIdx : 0;

  const forecast: HourlyForecastItem[] = [];
  for (let i = startIdx; i < times.length && forecast.length < 36; i++) {
    const val = aqis[i];
    if (typeof val === "number" && Number.isFinite(val)) {
      forecast.push({
        time: times[i],
        aqi: clampAqi(val),
        pm25:
          typeof pm25s[i] === "number" && Number.isFinite(pm25s[i])
            ? Math.round(pm25s[i]! * 10) / 10
            : undefined,
      });
    }
  }

  const bundle: AirDataBundle = { reading, forecast };
  airCache.set(cacheKey, {
    data: bundle,
    expiresAt: now + AIR_CACHE_TTL_MS,
  });

  return bundle;
}
