import "server-only";
import { roundCoordinate } from "@/lib/domain";
import {
  AIR_CACHE_TTL_MS,
  CacheEntry,
  coordCacheKey,
  fetchWithTimeout,
  GeocodeResult,
  NOMINATIM_HEADERS,
  UpstreamUnavailableError,
} from "@/lib/air/http";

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

interface BigDataCloudReverseResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

const reverseCache = new Map<string, CacheEntry<GeocodeResult>>();

export function clearGeocoderCacheForTest() {
  reverseCache.clear();
}

function formatNominatimLabel(
  place: NominatimPlace,
  preferPlaceName = true,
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
      (p): p is string => typeof p === "string" && p.trim().length > 0,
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
    trimmed,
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
          typeof r.longitude === "number",
      )
      .slice(0, 5)
      .map((r) => {
        const parts = [r.name, r.admin1, r.country].filter(
          (p): p is string => typeof p === "string" && p.trim().length > 0,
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

  const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    trimmed,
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

/**
 * Resolves rounded device coordinates into a readable city/region name using
 * OpenStreetMap Nominatim with BigDataCloud reverse-geocode fallback.
 */
export async function reverseGeocode(
  rawLat: number,
  rawLon: number,
): Promise<GeocodeResult> {
  const { lat, lon, cacheKey } = coordCacheKey(rawLat, rawLon);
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
      reverseCache.set(cacheKey, {
        data: res,
        expiresAt: now + AIR_CACHE_TTL_MS,
      });
      return res;
    }
  } catch {
    // Fall through to BigDataCloud
  }

  const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
  try {
    const bdcJson = (await fetchWithTimeout(
      bdcUrl,
    )) as BigDataCloudReverseResponse;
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
      reverseCache.set(cacheKey, {
        data: res,
        expiresAt: now + AIR_CACHE_TTL_MS,
      });
      return res;
    }
  } catch {
    // Fall through to generic coordinate label
  }

  return { label: "My current area", latitude: lat, longitude: lon };
}
