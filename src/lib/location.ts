import { Location, roundCoordinate } from "@/lib/domain";

/**
 * Resolves device latitude/longitude (rounded to 2 decimal places for privacy)
 * into a human-readable city label using `/api/geocode` reverse lookup.
 */
export async function resolveGeolocationLocation(
  rawLat: number,
  rawLon: number
): Promise<Location> {
  const latitude = roundCoordinate(rawLat);
  const longitude = roundCoordinate(rawLon);

  try {
    const res = await fetch(
      `/api/geocode?lat=${latitude}&lon=${longitude}`
    );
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
