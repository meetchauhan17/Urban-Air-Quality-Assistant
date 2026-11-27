import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/server/rateLimit";

const MAX_BODY_BYTES = 20 * 1024; // 20 KB

export type GuardResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

export async function parseAndValidateBody<T>(
  request: Request,
  routeKey: string,
  schema: z.ZodType<T>
): Promise<GuardResult<T>> {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`${routeKey}:${ip}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "RATE_LIMITED", message: "Too many requests. Please try again in a few minutes." },
        { status: 429 }
      ),
    };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "PAYLOAD_TOO_LARGE", message: "Request body exceeds the 20 KB limit." },
        { status: 413 }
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
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "PAYLOAD_TOO_LARGE", message: "Request body exceeds the 20 KB limit." },
        { status: 413 }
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
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Invalid request fields." },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
