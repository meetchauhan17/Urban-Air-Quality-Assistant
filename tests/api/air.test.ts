import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET as getAir } from "@/app/api/air/route";
import { GET as getGeocode } from "@/app/api/geocode/route";
import { GET as getWeather } from "@/app/api/weather/route";
import { clearAirCacheForTest } from "@/lib/air/client";
import { clearRateLimitsForTest } from "@/lib/server/rateLimit";

describe("air, weather, and geocode API routes", () => {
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
          sulphur_dioxide: 18.4,
          carbon_monoxide: 410,
          dust: 12.6,
          uv_index: 2.1,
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
    expect(body1.reading.so2).toBe(18.4);
    expect(body1.reading.co).toBe(410);
    expect(body1.reading.dust).toBe(12.6);
    expect(body1.reading.source).toBe("live");
    expect(body1.forecast).toHaveLength(36);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Repeat with slightly different decimals that round to the same 28.61, 77.21 -> cache hit
    const req2 = new Request(
      "http://localhost/api/air?lat=28.6111&lon=77.2111",
    );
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
      }),
    );

    const req = new Request("http://localhost/api/air?lat=28.61&lon=77.21");
    const res = await getAir(req);
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body).toEqual({ code: "UPSTREAM_UNAVAILABLE" });
  });

  it("geocodes valid query, falls back to Nominatim when Open-Meteo is empty, and rejects short query", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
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
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            name: "Sector 62",
            lat: "28.6211",
            lon: "77.3643",
            address: {
              city: "Noida",
              state: "Uttar Pradesh",
              country: "India",
            },
          },
        ],
      });
    vi.stubGlobal("fetch", fetchMock);

    const bad = await getGeocode(
      new Request("http://localhost/api/geocode?q=a"),
    );
    expect(bad.status).toBe(400);

    const good = await getGeocode(
      new Request("http://localhost/api/geocode?q=Delhi"),
    );
    expect(good.status).toBe(200);
    const body = await good.json();
    expect(body.results).toEqual([
      { label: "Delhi, Delhi, India", latitude: 28.65, longitude: 77.23 },
    ]);

    const fallback = await getGeocode(
      new Request("http://localhost/api/geocode?q=Sector%2062%20Noida"),
    );
    expect(fallback.status).toBe(200);
    const fbBody = await fallback.json();
    expect(fbBody.results[0]).toEqual({
      label: "Sector 62, Uttar Pradesh, India",
      latitude: 28.62,
      longitude: 77.36,
    });
  });

  it("reverse geocodes device coordinates using Nominatim / BigDataCloud fallback", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          city: "Surat",
          principalSubdivision: "Gujarat",
          countryName: "India",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const res = await getGeocode(
      new Request("http://localhost/api/geocode?lat=21.1702&lon=72.8311"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.location).toEqual({
      label: "Surat, Gujarat, India",
      latitude: 21.17,
      longitude: 72.83,
    });
  });

  it("returns normalized weather & smog dispersion summary from /api/weather", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          current: {
            time: "2026-11-28T23:45",
            temperature_2m: 23.6,
            relative_humidity_2m: 68,
            wind_speed_10m: 4.2,
            wind_direction_10m: 350,
            precipitation: 0,
          },
        }),
      }),
    );

    const bad = await getWeather(
      new Request("http://localhost/api/weather?lat=999&lon=72"),
    );
    expect(bad.status).toBe(400);

    const res = await getWeather(
      new Request("http://localhost/api/weather?lat=21.17&lon=72.83"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.weather.temperatureC).toBe(23.6);
    expect(body.weather.windSpeedKmh).toBe(4.2);
    expect(body.weather.windDirectionLabel).toBe("N");
    expect(body.weather.dispersionSummary).toMatch(/Calm winds/i);
  });

  it("handles upstream failures and invalid reverse coords cleanly on weather & geocode routes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );

    const badRev = await getGeocode(
      new Request("http://localhost/api/geocode?lat=999&lon=72"),
    );
    expect(badRev.status).toBe(400);

    const searchDown = await getGeocode(
      new Request("http://localhost/api/geocode?q=Noida"),
    );
    expect(searchDown.status).toBe(502);

    const weatherDown = await getWeather(
      new Request("http://localhost/api/weather?lat=21.17&lon=72.83"),
    );
    expect(weatherDown.status).toBe(502);
  });
});
