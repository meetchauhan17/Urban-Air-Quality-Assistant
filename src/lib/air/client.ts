import "server-only";
import {
  AirReading,
  HourlyForecastItem,
  WeatherConditions,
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
  stale?: boolean;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const AIR_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const STALE_FALLBACK_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const UPSTREAM_TIMEOUT_MS = 8000;
const NOMINATIM_HEADERS = {
  Accept: "application/json",
  "User-Agent": "UrbanAirQualityAssistant/1.0 (civic-environmental-guidance)",
};

const airCache = new Map<string, CacheEntry<AirDataBundle>>();
const staleAirCache = new Map<string, CacheEntry<AirDataBundle>>();
const weatherCache = new Map<string, CacheEntry<WeatherConditions>>();
const reverseCache = new Map<string, CacheEntry<GeocodeResult>>();

export function clearAirCacheForTest() {
  airCache.clear();
  staleAirCache.clear();
  weatherCache.clear();
  reverseCache.clear();
}

export class UpstreamUnavailableError extends Error {
  readonly code = "UPSTREAM_UNAVAILABLE";
  constructor() {
    super("Upstream air service unavailable");
    this.name = "UpstreamUnavailableError";
  }
}

async function fetchWithTimeout(
  url: string,
  options: { timeoutMs?: number; headers?: Record<string, string>; retries?: number } = {}
) {
  const timeoutMs = options.timeoutMs ?? UPSTREAM_TIMEOUT_MS;
  const maxRetries = options.retries ?? 0;
  const headers = options.headers ?? { Accept: "application/json" };

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers,
        cache: "no-store",
      });
      if (!res.ok) {
        throw new UpstreamUnavailableError();
      }
      return (await res.json()) as unknown;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 80));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof UpstreamUnavailableError) throw lastError;
  throw new UpstreamUnavailableError();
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

interface NominatimPlace {
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  address?: {
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    state?: string;
    country?: string;
  };
}

function formatNominatimLabel(
  place: NominatimPlace,
  preferPlaceName = true
): string {
  const a = place.address;
  if (a) {
    const locality = preferPlaceName
      ? place.name ||
        a.city ||
        a.town ||
        a.village ||
        a.suburb ||
        a.neighbourhood ||
        a.state_district
      : a.city ||
        a.town ||
        a.village ||
        a.state_district ||
        place.name ||
        a.suburb ||
        a.neighbourhood;
    const parts = [locality, a.state, a.country].filter(
      (p): p is string => typeof p === "string" && p.trim().length > 0
    );
    const deduped: string[] = [];
    for (const part of parts) {
      if (!deduped.includes(part)) deduped.push(part);
    }
    if (deduped.length > 0) return deduped.join(", ").slice(0, 120);
  }
  return (place.display_name ?? "Selected location")
    .split(",")
    .slice(0, 3)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, 120);
}

/**
 * Forward location search using Open-Meteo Geocoding with OpenStreetMap Nominatim
 * fallback for localities, neighbourhoods, and postal codes.
 */
export async function searchLocations(query: string): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=5&language=en&format=json`;

  let results: GeocodeResult[] = [];
  let omFailed = false;

  try {
    const json = (await fetchWithTimeout(omUrl)) as OpenMeteoGeocodeResponse;
    const rows = Array.isArray(json?.results) ? json.results : [];
    results = rows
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
  } catch {
    omFailed = true;
  }

  if (results.length > 0) {
    return results;
  }

  // Fallback to free OpenStreetMap Nominatim for towns, sectors, and PIN codes
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    trimmed
  )}&limit=5&addressdetails=1`;

  try {
    const nomJson = (await fetchWithTimeout(nomUrl, {
      headers: NOMINATIM_HEADERS,
    })) as NominatimPlace[];
    if (Array.isArray(nomJson)) {
      const mapped = nomJson
        .map((p) => {
          const lat = Number(p.lat);
          const lon = Number(p.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          return {
            label: formatNominatimLabel(p),
            latitude: roundCoordinate(lat),
            longitude: roundCoordinate(lon),
          };
        })
        .filter((r): r is GeocodeResult => r !== null);
      if (mapped.length > 0) return mapped;
    }
  } catch {
    if (omFailed) throw new UpstreamUnavailableError();
  }

  return results;
}

interface BigDataCloudReverseResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

/**
 * Resolves rounded device coordinates into a readable city/region name using
 * OpenStreetMap Nominatim with BigDataCloud reverse-geocode fallback.
 */
export async function reverseGeocode(
  rawLat: number,
  rawLon: number
): Promise<GeocodeResult> {
  const lat = roundCoordinate(rawLat);
  const lon = roundCoordinate(rawLon);
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const now = Date.now();
  const hit = reverseCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`;
  try {
    const nomJson = (await fetchWithTimeout(nomUrl, {
      headers: NOMINATIM_HEADERS,
    })) as NominatimPlace;
    const label = formatNominatimLabel(nomJson, false);
    if (label && label !== "Selected location") {
      const res: GeocodeResult = { label, latitude: lat, longitude: lon };
      reverseCache.set(cacheKey, { data: res, expiresAt: now + AIR_CACHE_TTL_MS });
      return res;
    }
  } catch {
    // Fall through to BigDataCloud
  }

  const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
  try {
    const bdcJson = (await fetchWithTimeout(bdcUrl)) as BigDataCloudReverseResponse;
    const parts = [
      bdcJson.city || bdcJson.locality,
      bdcJson.principalSubdivision,
      bdcJson.countryName,
    ].filter((p): p is string => typeof p === "string" && p.trim().length > 0);
    const deduped = Array.from(new Set(parts));
    if (deduped.length > 0) {
      const res: GeocodeResult = {
        label: deduped.join(", ").slice(0, 120),
        latitude: lat,
        longitude: lon,
      };
      reverseCache.set(cacheKey, { data: res, expiresAt: now + AIR_CACHE_TTL_MS });
      return res;
    }
  } catch {
    // Fall through to generic coordinate label
  }

  return { label: "My current area", latitude: lat, longitude: lon };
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

function roundOneDecimal(val: unknown): number | undefined {
  return typeof val === "number" && Number.isFinite(val) && val >= 0
    ? Math.round(val * 10) / 10
    : undefined;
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

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,dust,uv_index&hourly=us_aqi,pm2_5&forecast_days=2&timezone=auto`;

  let json: OpenMeteoAirResponse;
  try {
    json = (await fetchWithTimeout(url, { retries: 1 })) as OpenMeteoAirResponse;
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
  rawLon: number
): Promise<WeatherConditions> {
  const lat = roundCoordinate(rawLat);
  const lon = roundCoordinate(rawLon);
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const now = Date.now();
  const hit = weatherCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation&timezone=auto`;
  const json = (await fetchWithTimeout(url, { retries: 1 })) as OpenMeteoWeatherResponse;
  const c = json?.current;
  if (!c || typeof c.wind_speed_10m !== "number") {
    throw new UpstreamUnavailableError();
  }

  const temperatureC =
    typeof c.temperature_2m === "number" ? Math.round(c.temperature_2m * 10) / 10 : 0;
  const humidityPct =
    typeof c.relative_humidity_2m === "number" ? Math.round(c.relative_humidity_2m) : 0;
  const windSpeedKmh = Math.round(c.wind_speed_10m * 10) / 10;
  const windDirectionLabel =
    typeof c.wind_direction_10m === "number" ? compassDirection(c.wind_direction_10m) : "N";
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
