import "server-only";
import { AirReading, HourlyForecastItem } from "@/lib/domain";
import { categoryForAqi, clampAqi } from "@/lib/engine/aqi";
import { clearGeocoderCacheForTest } from "@/lib/air/geocoder";
import {
  AIR_CACHE_TTL_MS,
  CacheEntry,
  coordCacheKey,
  fetchWithTimeout,
  STALE_FALLBACK_TTL_MS,
  UpstreamUnavailableError,
} from "@/lib/air/http";
import { clearWeatherCacheForTest } from "@/lib/air/weather";

export type { GeocodeResult } from "@/lib/air/http";
export { UpstreamUnavailableError } from "@/lib/air/http";
export { searchLocations, reverseGeocode } from "@/lib/air/geocoder";
export { fetchWeatherConditions } from "@/lib/air/weather";

export interface AirDataBundle {
  reading: AirReading;
  forecast: HourlyForecastItem[];
  cached?: boolean;
  stale?: boolean;
}

interface OpenMeteoAirResponse {
  current?: {
    time?: string;
    us_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    ozone?: number | null;
    sulphur_dioxide?: number | null;
    carbon_monoxide?: number | null;
    dust?: number | null;
    uv_index?: number | null;
  };
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
  };
}

const airCache = new Map<string, CacheEntry<AirDataBundle>>();
const staleAirCache = new Map<string, CacheEntry<AirDataBundle>>();

export function clearAirCacheForTest() {
  airCache.clear();
  staleAirCache.clear();
  clearWeatherCacheForTest();
  clearGeocoderCacheForTest();
}

function roundOneDecimal(val: unknown): number | undefined {
  return typeof val === "number" && Number.isFinite(val) && val >= 0
    ? Math.round(val * 10) / 10
    : undefined;
}

/**
 * Fetches live air quality and 36-hour hourly forecast from Open-Meteo (CAMS)
 * with 20-minute caching and 2-hour stale resilience fallback.
 */
export async function fetchAirQuality(
  rawLat: number,
  rawLon: number,
): Promise<AirDataBundle> {
  const { lat, lon, cacheKey } = coordCacheKey(rawLat, rawLon);
  const now = Date.now();
  const hit = airCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return { ...hit.data, cached: true };
  }

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,dust,uv_index&hourly=us_aqi,pm2_5&forecast_days=2&timezone=auto`;

  let json: OpenMeteoAirResponse;
  try {
    json = (await fetchWithTimeout(url, {
      retries: 1,
    })) as OpenMeteoAirResponse;
  } catch (err) {
    const stale = staleAirCache.get(cacheKey);
    if (stale && stale.expiresAt > now) {
      return { ...stale.data, cached: true, stale: true };
    }
    throw err;
  }

  const current = json?.current;
  if (!current || typeof current.us_aqi !== "number") {
    throw new UpstreamUnavailableError();
  }

  const aqi = clampAqi(current.us_aqi);
  const cat = categoryForAqi(aqi);

  const reading: AirReading = {
    aqi,
    category: cat.id,
    pm25: roundOneDecimal(current.pm2_5),
    pm10: roundOneDecimal(current.pm10),
    no2: roundOneDecimal(current.nitrogen_dioxide),
    o3: roundOneDecimal(current.ozone),
    so2: roundOneDecimal(current.sulphur_dioxide),
    co: roundOneDecimal(current.carbon_monoxide),
    dust: roundOneDecimal(current.dust),
    uvIndex: roundOneDecimal(current.uv_index),
    time:
      typeof current.time === "string"
        ? current.time
        : new Date().toISOString(),
    source: "live",
  };

  const times = Array.isArray(json?.hourly?.time) ? json.hourly!.time! : [];
  const aqis = Array.isArray(json?.hourly?.us_aqi) ? json.hourly!.us_aqi! : [];
  const pm25s = Array.isArray(json?.hourly?.pm2_5) ? json.hourly!.pm2_5! : [];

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
        pm25: roundOneDecimal(pm25s[i]),
      });
    }
  }

  const bundle: AirDataBundle = { reading, forecast };
  airCache.set(cacheKey, {
    data: bundle,
    expiresAt: now + AIR_CACHE_TTL_MS,
  });
  staleAirCache.set(cacheKey, {
    data: bundle,
    expiresAt: now + STALE_FALLBACK_TTL_MS,
  });

  return bundle;
}
