import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { clearRateLimitsForTest } from "@/lib/server/rateLimit";
import {
  enforceRateLimit,
  parseAndValidateBody,
  parseCoordinateQuery,
} from "@/lib/server/requestGuard";

const SampleSchema = z.object({ name: z.string().min(1) }).strict();

describe("requestGuard server helpers", () => {
  beforeEach(() => {
    clearRateLimitsForTest();
  });

  it("enforces per-IP rate limits with 429 response", async () => {
    const mkReq = () =>
      new Request("http://localhost/api/test", {
        headers: { "x-forwarded-for": "10.0.0.1, 10.0.0.2" },
      });

    expect(enforceRateLimit(mkReq(), "test", 2)).toBeNull();
    expect(enforceRateLimit(mkReq(), "test", 2)).toBeNull();
    const blocked = enforceRateLimit(mkReq(), "test", 2, "Slow down");
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(429);
    expect(await blocked?.json()).toEqual({
      code: "RATE_LIMITED",
      message: "Slow down",
    });
  });

  it("validates and rounds coordinate query params", async () => {
    const ok = parseCoordinateQuery("28.6139", "77.209");
    expect(ok).toEqual({ ok: true, lat: 28.61, lon: 77.21 });

    const invalid = parseCoordinateQuery("120", "77");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.response.status).toBe(400);
      expect(await invalid.response.json()).toEqual({
        code: "INVALID_COORDINATES",
        message: "Valid latitude and longitude are required.",
      });
    }
  });

  it("rejects oversized Content-Length, oversized body, read failure, bad JSON, and schema mismatches", async () => {
    const headerTooLarge = new Request("http://localhost/api/advice", {
      method: "POST",
      headers: { "content-length": String(25 * 1024) },
      body: JSON.stringify({ name: "ok" }),
    });
    const res1 = await parseAndValidateBody(headerTooLarge, "t1", SampleSchema);
    expect(res1.ok).toBe(false);
    if (!res1.ok) expect(res1.response.status).toBe(413);

    const actualTooLarge = new Request("http://localhost/api/advice", {
      method: "POST",
      body: JSON.stringify({ name: "x".repeat(21 * 1024) }),
    });
    const res2 = await parseAndValidateBody(actualTooLarge, "t2", SampleSchema);
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.response.status).toBe(413);

    const unreadable = {
      headers: new Headers(),
      text: async () => {
        throw new Error("stream error");
      },
    } as unknown as Request;
    const res3 = await parseAndValidateBody(unreadable, "t3", SampleSchema);
    expect(res3.ok).toBe(false);
    if (!res3.ok) expect(res3.response.status).toBe(400);

    const badJson = new Request("http://localhost/api/advice", {
      method: "POST",
      body: "{bad json",
    });
    const res4 = await parseAndValidateBody(badJson, "t4", SampleSchema);
    expect(res4.ok).toBe(false);
    if (!res4.ok) {
      expect(res4.response.status).toBe(400);
      expect((await res4.response.json()).code).toBe("INVALID_JSON");
    }

    const extraField = new Request("http://localhost/api/advice", {
      method: "POST",
      body: JSON.stringify({ name: "Aero", extra: true }),
    });
    const res5 = await parseAndValidateBody(extraField, "t5", SampleSchema);
    expect(res5.ok).toBe(false);
    if (!res5.ok) {
      expect(res5.response.status).toBe(400);
      expect((await res5.response.json()).code).toBe("VALIDATION_ERROR");
    }

    const valid = new Request("http://localhost/api/advice", {
      method: "POST",
      body: JSON.stringify({ name: "Aero" }),
    });
    const res6 = await parseAndValidateBody(valid, "t6", SampleSchema);
    expect(res6).toEqual({ ok: true, data: { name: "Aero" } });
  });
});
