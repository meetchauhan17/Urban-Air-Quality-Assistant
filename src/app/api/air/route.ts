import { NextResponse } from "next/server";
import { fetchAirQuality } from "@/lib/air/client";
import {
  enforceRateLimit,
  parseCoordinateQuery,
} from "@/lib/server/requestGuard";

export async function GET(request: Request) {
  const limited = enforceRateLimit(
    request,
    "air",
    40,
    "Too many air data requests. Try again shortly.",
  );
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinateQuery(
    searchParams.get("lat"),
    searchParams.get("lon"),
  );
  if (!coords.ok) return coords.response;

  try {
    const data = await fetchAirQuality(coords.lat, coords.lon);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ code: "UPSTREAM_UNAVAILABLE" }, { status: 502 });
  }
}
