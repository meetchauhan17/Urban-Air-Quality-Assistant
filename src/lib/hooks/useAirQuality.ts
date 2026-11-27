"use client";

import { useCallback, useEffect, useState } from "react";
import { AirReading, HourlyForecastItem, Location } from "@/lib/domain";
import {
  buildManualAirData,
  buildScenarioAirData,
  ScenarioId,
} from "@/lib/engine/scenarios";

export type AirDataMode = ScenarioId | "manual";

export interface UseAirQualityResult {
  reading: AirReading | null;
  forecast: HourlyForecastItem[];
  status: "loading" | "ready" | "offline";
  source: "live" | "scenario" | "manual";
  refresh: () => void;
}

export function useAirQuality(
  location: Location,
  mode: AirDataMode,
  manualAqi: number = 150
): UseAirQualityResult {
  const [liveData, setLiveData] = useState<{
    reading: AirReading;
    forecast: HourlyForecastItem[];
  } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const cached = window.sessionStorage.getItem("urban-air-live-cache");
      if (cached) return JSON.parse(cached);
    } catch {
      // ignore
    }
    return null;
  });
  const [liveStatus, setLiveStatus] = useState<"loading" | "ready" | "offline">(
    "ready"
  );
  const [refreshTick, setRefreshTick] = useState(0);

  const refresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (mode !== "live") return;

    const controller = new AbortController();
    setLiveStatus((prev) => (prev === "ready" ? "ready" : "loading"));

    const lat = Math.round(location.latitude * 100) / 100;
    const lon = Math.round(location.longitude * 100) / 100;

    fetch(`/api/air?lat=${lat}&lon=${lon}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("offline");
        return (await res.json()) as {
          reading: AirReading;
          forecast: HourlyForecastItem[];
        };
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setLiveData(data);
          setLiveStatus("ready");
          try {
            window.sessionStorage.setItem(
              "urban-air-live-cache",
              JSON.stringify(data)
            );
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setLiveStatus("offline");
        }
      });

    return () => {
      controller.abort();
    };
  }, [location.latitude, location.longitude, mode, refreshTick]);

  if (mode === "manual") {
    const data = buildManualAirData(manualAqi);
    return {
      reading: data.reading,
      forecast: data.forecast,
      status: "ready",
      source: "manual",
      refresh,
    };
  }

  if (mode !== "live") {
    const data = buildScenarioAirData(mode);
    return {
      reading: data.reading,
      forecast: data.forecast,
      status: "ready",
      source: "scenario",
      refresh,
    };
  }

  return {
    reading: liveData?.reading ?? null,
    forecast: liveData?.forecast ?? [],
    status: liveStatus,
    source: "live",
    refresh,
  };
}
