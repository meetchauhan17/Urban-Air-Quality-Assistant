import { NextResponse } from "next/server";
import { fetchWeatherConditions } from "@/lib/air/client";
import {
  enforceRateLimit,
  parseCoordinateQuery,
} from "@/lib/server/requestGuard";

export async function GET(request: Request) {
  const limited = enforceRateLimit(
    request,
    "weather",
    40,
    "Too many weather requests. Try again shortly.",
  );
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinateQuery(
    searchParams.get("lat"),
    searchParams.get("lon"),
  );
  if (!coords.ok) return coords.response;

  try {
    const weather = await fetchWeatherConditions(coords.lat, coords.lon);
    return NextResponse.json({ weather });
  } catch {
    return NextResponse.json({ code: "UPSTREAM_UNAVAILABLE" }, { status: 502 });
  }
}
