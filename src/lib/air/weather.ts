import "server-only";
import { WeatherConditions } from "@/lib/domain";
import {
  AIR_CACHE_TTL_MS,
  CacheEntry,
  coordCacheKey,
  fetchWithTimeout,
  UpstreamUnavailableError,
} from "@/lib/air/http";

interface OpenMeteoWeatherResponse {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    precipitation?: number | null;
  };
}

const weatherCache = new Map<string, CacheEntry<WeatherConditions>>();

export function clearWeatherCacheForTest() {
  weatherCache.clear();
}

function compassDirection(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function describeDispersion(windKmh: number, precipMm: number): string {
  if (precipMm >= 0.2) {
    return "Rain is helping settle coarse dust and particulates.";
  }
  if (windKmh < 6) {
    return "Calm winds (< 6 km/h) can trap urban smog close to street level.";
  }
  if (windKmh < 15) {
    return "Light breeze — slow dispersion of local traffic and smoke fumes.";
  }
  return "Breezy conditions — wind is helping disperse street-level pollution.";
}

/**
 * Fetches live temperature, humidity, wind, and precipitation from Open-Meteo
 * Weather Forecast API to explain local smog trapping vs dispersion.
 */
export async function fetchWeatherConditions(
  rawLat: number,
  rawLon: number,
): Promise<WeatherConditions> {
  const { lat, lon, cacheKey } = coordCacheKey(rawLat, rawLon);
  const now = Date.now();
  const hit = weatherCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation&timezone=auto`;
  const json = (await fetchWithTimeout(url, {
    retries: 1,
  })) as OpenMeteoWeatherResponse;
  const c = json?.current;
  if (!c || typeof c.wind_speed_10m !== "number") {
    throw new UpstreamUnavailableError();
  }

  const temperatureC =
    typeof c.temperature_2m === "number"
      ? Math.round(c.temperature_2m * 10) / 10
      : 0;
  const humidityPct =
    typeof c.relative_humidity_2m === "number"
      ? Math.round(c.relative_humidity_2m)
      : 0;
  const windSpeedKmh = Math.round(c.wind_speed_10m * 10) / 10;
  const windDirectionLabel =
    typeof c.wind_direction_10m === "number"
      ? compassDirection(c.wind_direction_10m)
      : "N";
  const precipitationMm =
    typeof c.precipitation === "number" && c.precipitation >= 0
      ? Math.round(c.precipitation * 10) / 10
      : 0;

  const weather: WeatherConditions = {
    temperatureC,
    humidityPct,
    windSpeedKmh,
    windDirectionLabel,
    precipitationMm,
    dispersionSummary: describeDispersion(windSpeedKmh, precipitationMm),
    time: typeof c.time === "string" ? c.time : new Date().toISOString(),
  };

  weatherCache.set(cacheKey, {
    data: weather,
    expiresAt: now + AIR_CACHE_TTL_MS,
  });

  return weather;
}
