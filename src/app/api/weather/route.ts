import { NextResponse } from "next/server";
import { z } from "zod";
import {
  fetchWeatherConditions,
  UpstreamUnavailableError,
} from "@/lib/air/client";
import { roundCoordinate } from "@/lib/domain";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";

const WeatherQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
});

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`weather:${ip}`, 40, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: "Too many weather requests. Try again shortly.",
      },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = WeatherQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "INVALID_COORDINATES",
        message: "Valid latitude and longitude are required.",
      },
      { status: 400 }
    );
  }

  const lat = roundCoordinate(parsed.data.lat);
  const lon = roundCoordinate(parsed.data.lon);

  try {
    const weather = await fetchWeatherConditions(lat, lon);
    return NextResponse.json({ weather });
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
