import { NextResponse } from "next/server";
import { z } from "zod";
import {
  reverseGeocode,
  searchLocations,
  UpstreamUnavailableError,
} from "@/lib/air/client";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";

const GeocodeQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters")
    .max(80, "Search query is too long"),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
});

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`geocode:${ip}`, 30, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message: "Too many location searches. Try again shortly." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");

  if (rawLat !== null || rawLon !== null) {
    const revParsed = ReverseQuerySchema.safeParse({ lat: rawLat, lon: rawLon });
    if (!revParsed.success) {
      return NextResponse.json(
        { code: "INVALID_COORDINATES", message: "Valid latitude and longitude are required." },
        { status: 400 }
      );
    }
    const location = await reverseGeocode(
      revParsed.data.lat,
      revParsed.data.lon
    );
    return NextResponse.json({ location });
  }

  const parsed = GeocodeQuerySchema.safeParse({ q: searchParams.get("q") ?? "" });
  if (!parsed.success) {
    return NextResponse.json(
      { code: "INVALID_QUERY", message: "Please provide a city name (2 to 80 characters)." },
      { status: 400 }
    );
  }

  try {
    const results = await searchLocations(parsed.data.q);
    return NextResponse.json({ results });
  } catch (err) {
    if (err instanceof UpstreamUnavailableError) {
      return NextResponse.json(
        { code: "UPSTREAM_UNAVAILABLE" },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { code: "UPSTREAM_UNAVAILABLE" },
      { status: 502 }
    );
  }
}
