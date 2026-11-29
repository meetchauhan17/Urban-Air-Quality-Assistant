import "server-only";
import { roundCoordinate } from "@/lib/domain";

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
}

export interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

export const AIR_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
export const STALE_FALLBACK_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
export const UPSTREAM_TIMEOUT_MS = 8000;

export const NOMINATIM_HEADERS = {
  Accept: "application/json",
  "User-Agent": "UrbanAirQualityAssistant/1.0 (civic-environmental-guidance)",
};

export class UpstreamUnavailableError extends Error {
  readonly code = "UPSTREAM_UNAVAILABLE";
  constructor() {
    super("Upstream air service unavailable");
    this.name = "UpstreamUnavailableError";
  }
}

/**
 * Formats rounded coordinates into a consistent 2-decimal cache key (~1 km grid).
 */
export function coordCacheKey(
  rawLat: number,
  rawLon: number,
): {
  lat: number;
  lon: number;
  cacheKey: string;
} {
  const lat = roundCoordinate(rawLat);
  const lon = roundCoordinate(rawLon);
  return { lat, lon, cacheKey: `${lat.toFixed(2)},${lon.toFixed(2)}` };
}

/**
 * Fetches JSON from an upstream API with AbortController timeout and bounded retries.
 */
export async function fetchWithTimeout(
  url: string,
  options: {
    timeoutMs?: number;
    headers?: Record<string, string>;
    retries?: number;
  } = {},
): Promise<unknown> {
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
