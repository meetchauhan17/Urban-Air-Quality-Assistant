import { Location, roundCoordinate } from "@/lib/domain";

export type GeocodeCandidate = Location;

export type CitySearchResult =
  | { ok: true; results: GeocodeCandidate[]; message?: string }
  | { ok: false; error: string };

export type BrowserLocationResult =
  { ok: true; location: Location } | { ok: false; error: string };

/**
 * Resolves device latitude/longitude (rounded to 2 decimal places for privacy)
 * into a human-readable city label using `/api/geocode` reverse lookup.
 */
export async function resolveGeolocationLocation(
  rawLat: number,
  rawLon: number,
): Promise<Location> {
  const latitude = roundCoordinate(rawLat);
  const longitude = roundCoordinate(rawLon);

  try {
    const res = await fetch(`/api/geocode?lat=${latitude}&lon=${longitude}`);
    if (res.ok) {
      const data = (await res.json()) as { location?: Location };
      if (data.location && typeof data.location.label === "string") {
        return {
          label: data.location.label,
          latitude,
          longitude,
        };
      }
    }
  } catch {
    // Fall back gracefully when offline
  }

  return {
    label: "My current area",
    latitude,
    longitude,
  };
}

/**
 * Searches matching cities/localities via `/api/geocode` with unified input validation and errors.
 */
export async function searchGeocodeCities(
  rawQuery: string,
): Promise<CitySearchResult> {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return { ok: false, error: "Enter at least 2 characters to search." };
  }

  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
    if (!res.ok) {
      return {
        ok: false,
        error: "City search is temporarily unavailable.",
      };
    }
    const data = (await res.json()) as { results?: GeocodeCandidate[] };
    const results = Array.isArray(data.results) ? data.results : [];
    return {
      ok: true,
      results,
      message:
        results.length === 0
          ? "No matching cities found. Try a nearby major city."
          : undefined,
    };
  } catch {
    return { ok: false, error: "Could not reach location search." };
  }
}

/**
 * Reads browser geolocation with timeout and reverse-geocodes into a privacy-rounded Location.
 */
export async function requestBrowserLocation(
  timeoutMs = 8000,
): Promise<BrowserLocationResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { ok: false, error: "Browser location is not supported here." };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const location = await resolveGeolocationLocation(
          pos.coords.latitude,
          pos.coords.longitude,
        );
        resolve({ ok: true, location });
      },
      () => {
        resolve({
          ok: false,
          error:
            "Could not get browser location. Please search for your city instead.",
        });
      },
      { timeout: timeoutMs },
    );
  });
}
