"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AirReading,
  HourlyForecastItem,
  Location,
  WeatherConditions,
} from "@/lib/domain";
import {
  buildManualAirData,
  buildScenarioAirData,
  ScenarioId,
} from "@/lib/engine/scenarios";

export type AirDataMode = ScenarioId | "manual";

export interface UseAirQualityResult {
  reading: AirReading | null;
  forecast: HourlyForecastItem[];
  weather: WeatherConditions | null;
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
  } | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherConditions | null>(
    null
  );
  const [liveStatus, setLiveStatus] = useState<"loading" | "ready" | "offline">(
    "loading"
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
    const ts = Date.now();

    fetch(`/api/air?lat=${lat}&lon=${lon}&_t=${ts}`, {
      signal: controller.signal,
      cache: "no-store",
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
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setLiveStatus("offline");
        }
      });

    // Non-blocking free Open-Meteo weather dispersion call
    fetch(`/api/weather?lat=${lat}&lon=${lon}&_t=${ts}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { weather?: WeatherConditions };
      })
      .then((data) => {
        if (
          !controller.signal.aborted &&
          data?.weather &&
          typeof data.weather.windSpeedKmh === "number"
        ) {
          setWeatherData(data.weather);
        }
      })
      .catch(() => {
        // Optional weather context silently degrades if offline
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
      weather: null,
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
      weather: null,
      status: "ready",
      source: "scenario",
      refresh,
    };
  }

  return {
    reading: liveData?.reading ?? null,
    forecast: liveData?.forecast ?? [],
    weather: weatherData,
    status: liveStatus,
    source: "live",
    refresh,
  };
}
