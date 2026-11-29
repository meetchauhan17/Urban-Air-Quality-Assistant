import { NextResponse } from "next/server";
import { z } from "zod";
import { reverseGeocode, searchLocations } from "@/lib/air/client";
import {
  enforceRateLimit,
  parseCoordinateQuery,
} from "@/lib/server/requestGuard";

const GeocodeQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters")
    .max(80, "Search query is too long"),
});

export async function GET(request: Request) {
  const limited = enforceRateLimit(
    request,
    "geocode",
    30,
    "Too many location searches. Try again shortly.",
  );
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");

  if (rawLat !== null || rawLon !== null) {
    const coords = parseCoordinateQuery(rawLat, rawLon);
    if (!coords.ok) return coords.response;

    const location = await reverseGeocode(coords.lat, coords.lon);
    return NextResponse.json({ location });
  }

  const parsed = GeocodeQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "INVALID_QUERY",
        message: "Please provide a city name (2 to 80 characters).",
      },
      { status: 400 },
    );
  }

  try {
    const results = await searchLocations(parsed.data.q);
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ code: "UPSTREAM_UNAVAILABLE" }, { status: 502 });
  }
}
