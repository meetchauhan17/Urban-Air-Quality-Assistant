import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestBrowserLocation,
  resolveGeolocationLocation,
  searchGeocodeCities,
} from "@/lib/location";

describe("location helpers", () => {
  const originalGeo = Object.getOwnPropertyDescriptor(
    globalThis.navigator,
    "geolocation",
  );

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalGeo) {
      Object.defineProperty(globalThis.navigator, "geolocation", originalGeo);
    } else {
      delete (globalThis.navigator as { geolocation?: unknown }).geolocation;
    }
  });

  it("reverse-geocodes coordinates and rounds to 2 decimals", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            location: {
              label: "Surat, Gujarat, India",
              latitude: 21.17,
              longitude: 72.83,
            },
          }),
          { status: 200 },
        ),
      ),
    );

    const loc = await resolveGeolocationLocation(21.17024, 72.83106);
    expect(loc).toEqual({
      label: "Surat, Gujarat, India",
      latitude: 21.17,
      longitude: 72.83,
    });
  });

  it("falls back to generic area label when reverse geocode fails or errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("err", { status: 502 })),
    );
    expect(await resolveGeolocationLocation(28.614, 77.209)).toEqual({
      label: "My current area",
      latitude: 28.61,
      longitude: 77.21,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new Error("network down")),
    );
    expect(await resolveGeolocationLocation(28.614, 77.209)).toEqual({
      label: "My current area",
      latitude: 28.61,
      longitude: 77.21,
    });
  });

  it("validates query length and handles search results, empty results, and errors", async () => {
    expect(await searchGeocodeCities(" a ")).toEqual({
      ok: false,
      error: "Enter at least 2 characters to search.",
    });

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [
                { label: "Noida, India", latitude: 28.54, longitude: 77.39 },
              ],
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ results: [] }), { status: 200 }),
        )
        .mockResolvedValueOnce(new Response("down", { status: 503 }))
        .mockRejectedValueOnce(new Error("offline")),
    );

    expect(await searchGeocodeCities("Noida")).toEqual({
      ok: true,
      results: [{ label: "Noida, India", latitude: 28.54, longitude: 77.39 }],
      message: undefined,
    });

    expect(await searchGeocodeCities("NowhereCity")).toEqual({
      ok: true,
      results: [],
      message: "No matching cities found. Try a nearby major city.",
    });

    expect(await searchGeocodeCities("Delhi")).toEqual({
      ok: false,
      error: "City search is temporarily unavailable.",
    });

    expect(await searchGeocodeCities("Delhi")).toEqual({
      ok: false,
      error: "Could not reach location search.",
    });
  });

  it("handles browser geolocation unsupported, denied, and success states", async () => {
    Object.defineProperty(globalThis.navigator, "geolocation", {
      configurable: true,
      value: undefined,
    });
    expect(await requestBrowserLocation()).toEqual({
      ok: false,
      error: "Browser location is not supported here.",
    });

    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((_ok, errCb) => {
        errCb({ code: 1, message: "denied" });
      })
      .mockImplementationOnce((okCb) => {
        okCb({ coords: { latitude: 19.076, longitude: 72.877 } });
      });

    Object.defineProperty(globalThis.navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition },
    });

    expect(await requestBrowserLocation()).toEqual({
      ok: false,
      error:
        "Could not get browser location. Please search for your city instead.",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            location: {
              label: "Mumbai, Maharashtra, India",
              latitude: 19.08,
              longitude: 72.88,
            },
          }),
          { status: 200 },
        ),
      ),
    );

    expect(await requestBrowserLocation()).toEqual({
      ok: true,
      location: {
        label: "Mumbai, Maharashtra, India",
        latitude: 19.08,
        longitude: 72.88,
      },
    });
  });
});
