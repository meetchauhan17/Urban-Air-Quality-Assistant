import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET as getAir } from "@/app/api/air/route";
import { GET as getGeocode } from "@/app/api/geocode/route";
import { clearAirCacheForTest } from "@/lib/air/client";
import { clearRateLimitsForTest } from "@/lib/server/rateLimit";

describe("air and geocode API routes", () => {
  beforeEach(() => {
    clearAirCacheForTest();
    clearRateLimitsForTest();
    vi.restoreAllMocks();
  });

  it("returns normalized AirReading and 36h forecast and hits cache on repeat call", async () => {
    const times = Array.from({ length: 48 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 27, i, 0, 0));
      return d.toISOString().slice(0, 16);
    });
    const aqis = times.map((_, i) => 120 + (i % 50));
    const pm25s = times.map(() => 55.4);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        current: {
          time: times[0],
          us_aqi: 145,
          pm2_5: 54.32,
          pm10: 98.1,
          nitrogen_dioxide: 42.5,
          ozone: 31.2,
        },
        hourly: {
          time: times,
          us_aqi: aqis,
          pm2_5: pm25s,
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const req1 = new Request("http://localhost/api/air?lat=28.6139&lon=77.209");
    const res1 = await getAir(req1);
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.reading.aqi).toBe(145);
    expect(body1.reading.category).toBe("unhealthy-for-sensitive-groups");
    expect(body1.reading.source).toBe("live");
    expect(body1.forecast).toHaveLength(36);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Repeat with slightly different decimals that round to the same 28.61, 77.21 -> cache hit
    const req2 = new Request("http://localhost/api/air?lat=28.6111&lon=77.2111");
    const res2 = await getAir(req2);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid coordinates with 400", async () => {
    const req = new Request("http://localhost/api/air?lat=999&lon=77");
    const res = await getAir(req);
    expect(res.status).toBe(400);
  });

  it("returns 502 UPSTREAM_UNAVAILABLE with no upstream error text on fetch failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => "secret upstream stack trace",
      })
    );

    const req = new Request("http://localhost/api/air?lat=28.61&lon=77.21");
    const res = await getAir(req);
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body).toEqual({ code: "UPSTREAM_UNAVAILABLE" });
  });

  it("geocodes valid query and rejects short query", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            {
              name: "Delhi",
              admin1: "Delhi",
              country: "India",
              latitude: 28.6519,
              longitude: 77.2315,
            },
          ],
        }),
      })
    );

    const bad = await getGeocode(new Request("http://localhost/api/geocode?q=a"));
    expect(bad.status).toBe(400);

    const good = await getGeocode(
      new Request("http://localhost/api/geocode?q=Delhi")
    );
    expect(good.status).toBe(200);
    const body = await good.json();
    expect(body.results).toEqual([
      { label: "Delhi, Delhi, India", latitude: 28.65, longitude: 77.23 },
    ]);
  });
});
