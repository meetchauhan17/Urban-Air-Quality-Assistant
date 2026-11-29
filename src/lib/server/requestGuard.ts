import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { roundCoordinate } from "@/lib/domain";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";

const MAX_BODY_BYTES = 20 * 1024; // 20 KB

export const CoordinateQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
});

export type GuardResult<T> =
  { ok: true; data: T } | { ok: false; response: NextResponse };

export type CoordinateGuardResult =
  | { ok: true; lat: number; lon: number }
  | { ok: false; response: NextResponse };

/**
 * Enforces fixed-window per-IP rate limiting for API route handlers.
 */
export function enforceRateLimit(
  request: Request,
  routeKey: string,
  maxRequests = 20,
  message = "Too many requests. Please try again in a few minutes.",
): NextResponse | null {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`${routeKey}:${ip}`, maxRequests, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message },
      { status: 429 },
    );
  }
  return null;
}

/**
 * Validates `lat` and `lon` query parameters and rounds them to 2 decimal places (~1 km privacy grid).
 */
export function parseCoordinateQuery(
  rawLat: string | null,
  rawLon: string | null,
): CoordinateGuardResult {
  const parsed = CoordinateQuerySchema.safeParse({ lat: rawLat, lon: rawLon });
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          code: "INVALID_COORDINATES",
          message: "Valid latitude and longitude are required.",
        },
        { status: 400 },
      ),
    };
  }
  return {
    ok: true,
    lat: roundCoordinate(parsed.data.lat),
    lon: roundCoordinate(parsed.data.lon),
  };
}

/**
 * Enforces rate limits, body byte cap, JSON parsing, and strict Zod validation on POST endpoints.
 */
export async function parseAndValidateBody<T>(
  request: Request,
  routeKey: string,
  schema: z.ZodType<T>,
): Promise<GuardResult<T>> {
  const limited = enforceRateLimit(request, routeKey, 20);
  if (limited) return { ok: false, response: limited };

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body exceeds the 20 KB limit.",
        },
        { status: 413 },
      ),
    };
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "INVALID_REQUEST", message: "Unable to read request body." },
        { status: 400 },
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body exceeds the 20 KB limit.",
        },
        { status: 413 },
      ),
    };
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "INVALID_JSON", message: "Request body must be valid JSON." },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Invalid request fields." },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
