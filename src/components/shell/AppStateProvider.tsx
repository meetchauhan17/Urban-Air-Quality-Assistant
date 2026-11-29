"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AirReading,
  DEFAULT_HOUSEHOLD,
  DEFAULT_LOCATION,
  HourlyForecastItem,
  Location,
  Profile,
  WeatherConditions,
  roundCoordinate,
} from "@/lib/domain";
import { useProfile } from "@/lib/storage/profileStore";
import { AirDataMode, useAirQuality } from "@/lib/hooks/useAirQuality";
import { ScenarioId } from "@/lib/engine/scenarios";
import { assessRisk, RiskAssessment } from "@/lib/engine/risk";
import {
  ActivityWindows,
  findOutdoorWindows,
  WindowActivity,
} from "@/lib/engine/windows";

const SCENARIO_SESSION_KEY = "air-assistant:scenario:v1";
const MANUAL_AQI_SESSION_KEY = "air-assistant:manual-aqi:v1";

export type EffectiveAiMode = "server" | "user" | "off";

export interface AppStateValue {
  profile: Profile | null;
  effectiveProfile: Profile;
  hasProfile: boolean;
  location: Location;
  setLocation: (loc: Location) => void;
  scenario: AirDataMode;
  setScenario: (mode: AirDataMode) => void;
  manualAqi: number;
  setManualAqi: (aqi: number) => void;
  reading: AirReading | null;
  forecast: HourlyForecastItem[];
  weather: WeatherConditions | null;
  airStatus: "loading" | "ready" | "offline";
  airSource: "live" | "scenario" | "manual";
  refreshAir: () => void;
  risk: RiskAssessment;
  windows: Record<WindowActivity, ActivityWindows>;
  serverAiMode: "server" | "off";
  aiMode: EffectiveAiMode;
  hasUserKey: boolean;
  setUserKey: (key: string) => void;
  clearUserKey: () => void;
  callAiApi: <TRes>(
    endpoint: "/api/advice" | "/api/assistant" | "/api/notice",
    payload: unknown,
    signal?: AbortSignal,
  ) => Promise<{ ok: true; data: TRes } | { ok: false; error: string }>;
  announce: (message: string) => void;
  announcement: string;
  isKeyDialogOpen: boolean;
  openKeyDialog: () => void;
  closeKeyDialog: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

const FALLBACK_READING: AirReading = {
  aqi: 85,
  category: "moderate",
  time: "2026-11-27T12:00",
  source: "scenario",
};

const VALID_SCENARIOS = new Set<AirDataMode>([
  "live",
  "moderate",
  "unhealthy",
  "severe-smog",
  "hazardous",
  "manual",
]);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { profile, save: saveProfile } = useProfile();

  const [guestLocation, setGuestLocation] =
    useState<Location>(DEFAULT_LOCATION);
  const [scenario, setScenarioState] = useState<AirDataMode>("live");
  const [manualAqi, setManualAqiState] = useState<number>(180);
  const [serverAiMode, setServerAiMode] = useState<"server" | "off">("off");

  // User Groq key is held strictly in React component memory — NEVER persisted anywhere.
  const [userKey, setUserKeyState] = useState<string>("");
  const [isKeyDialogOpen, setIsKeyDialogOpen] = useState(false);

  const [announcement, setAnnouncement] = useState("");
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate scenario & manual AQI from sessionStorage on mount
  useEffect(() => {
    try {
      const savedMode = window.sessionStorage.getItem(SCENARIO_SESSION_KEY);
      if (savedMode && VALID_SCENARIOS.has(savedMode as AirDataMode)) {
        setScenarioState(savedMode as AirDataMode);
      }
      const savedManual = window.sessionStorage.getItem(MANUAL_AQI_SESSION_KEY);
      if (savedManual) {
        const n = Number(savedManual);
        if (Number.isFinite(n) && n >= 0 && n <= 500) {
          setManualAqiState(Math.round(n));
        }
      }
    } catch {
      // sessionStorage unavailable; keep defaults
    }
  }, []);

  // Fetch server AI availability once on mount
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ai-status", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mode?: string } | null) => {
        if (!controller.signal.aborted && data?.mode === "server") {
          setServerAiMode("server");
        }
      })
      .catch(() => {
        // remain "off"
      });
    return () => controller.abort();
  }, []);

  const announce = useCallback((message: string) => {
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    setAnnouncement("");
    announceTimerRef.current = setTimeout(() => {
      setAnnouncement(message);
    }, 30);
  }, []);

  const setScenario = useCallback((mode: AirDataMode) => {
    setScenarioState(mode);
    try {
      window.sessionStorage.setItem(SCENARIO_SESSION_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setManualAqi = useCallback((aqi: number) => {
    const clamped = Math.max(0, Math.min(500, Math.round(aqi)));
    setManualAqiState(clamped);
    try {
      window.sessionStorage.setItem(MANUAL_AQI_SESSION_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const location = profile?.location ?? guestLocation;

  const setLocation = useCallback(
    (loc: Location) => {
      const rounded: Location = {
        label: loc.label.trim().slice(0, 120),
        latitude: roundCoordinate(loc.latitude),
        longitude: roundCoordinate(loc.longitude),
      };
      if (profile) {
        saveProfile({
          ...profile,
          location: rounded,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setGuestLocation(rounded);
      }
    },
    [profile, saveProfile],
  );

  const effectiveProfile = useMemo<Profile>(() => {
    if (profile) return profile;
    return {
      location: guestLocation,
      household: DEFAULT_HOUSEHOLD,
      home: {
        type: "apartment",
        floor: 2,
        roomsCount: 2,
        mainRoomAreaSqm: 18,
        ceilingHeightM: 2.7,
        windowsFacingRoad: false,
        hasPurifier: false,
        hasExhaustFanInKitchen: true,
      },
      lifestyle: {
        commuteMode: "metro",
        commuteKmOneWay: 8,
        schoolRun: false,
        cookingFuel: "lpg",
        heating: "none",
        outdoorExerciseHabit: "occasional",
        dailyOutdoorHours: 1,
        budget: "medium",
      },
      updatedAt: new Date().toISOString(),
    };
  }, [profile, guestLocation]);

  const air = useAirQuality(location, scenario, manualAqi);

  const activeReading = air.reading ?? FALLBACK_READING;
  const risk = useMemo(
    () => assessRisk(activeReading, effectiveProfile.household),
    [activeReading, effectiveProfile.household],
  );

  const windows = useMemo(
    () =>
      findOutdoorWindows(air.forecast, risk, {
        currentAqi: activeReading.aqi,
      }),
    [air.forecast, risk, activeReading.aqi],
  );

  const hasUserKey = userKey.trim().length >= 20;
  const aiMode: EffectiveAiMode = hasUserKey
    ? "user"
    : serverAiMode === "server"
      ? "server"
      : "off";

  const setUserKey = useCallback(
    (key: string) => {
      setUserKeyState(key.trim());
      announce("AI key updated for this browser tab session.");
    },
    [announce],
  );

  const clearUserKey = useCallback(() => {
    setUserKeyState("");
    announce("Personal AI key removed from tab memory.");
  }, [announce]);

  const callAiApi = useCallback(
    async <TRes,>(
      endpoint: "/api/advice" | "/api/assistant" | "/api/notice",
      payload: unknown,
      signal?: AbortSignal,
    ): Promise<{ ok: true; data: TRes } | { ok: false; error: string }> => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      // Attach user key ONLY to the three AI endpoints via this wrapper
      if (userKey.trim().length >= 20) {
        headers["x-user-groq-key"] = userKey.trim();
      }
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          signal,
        });
        const data = (await res.json().catch(() => null)) as
          (TRes & { message?: string }) | null;
        if (!res.ok || !data) {
          return {
            ok: false,
            error:
              data &&
              typeof data === "object" &&
              "message" in data &&
              data.message
                ? String(data.message)
                : "AI service could not complete this request. Built-in rules remain available.",
          };
        }
        return { ok: true, data };
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return { ok: false, error: "Request cancelled." };
        }
        return {
          ok: false,
          error:
            "Network error while contacting AI endpoint. Please try again.",
        };
      }
    },
    [userKey],
  );

  const openKeyDialog = useCallback(() => setIsKeyDialogOpen(true), []);
  const closeKeyDialog = useCallback(() => setIsKeyDialogOpen(false), []);

  const value: AppStateValue = {
    profile,
    effectiveProfile,
    hasProfile: Boolean(profile),
    location,
    setLocation,
    scenario,
    setScenario,
    manualAqi,
    setManualAqi,
    reading: air.reading,
    forecast: air.forecast,
    weather: air.weather,
    airStatus: air.status,
    airSource: air.source,
    refreshAir: air.refresh,
    risk,
    windows,
    serverAiMode,
    aiMode,
    hasUserKey,
    setUserKey,
    clearUserKey,
    callAiApi,
    announce,
    announcement,
    isKeyDialogOpen,
    openKeyDialog,
    closeKeyDialog,
  };

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return ctx;
}

export function useAnnounce() {
  const { announce } = useAppState();
  return announce;
}

export function scenarioLabel(mode: AirDataMode): string {
  const map: Record<ScenarioId | "manual", string> = {
    live: "Live data",
    moderate: "Scenario: Moderate",
    unhealthy: "Scenario: Unhealthy",
    "severe-smog": "Scenario: Severe smog",
    hazardous: "Scenario: Hazardous",
    manual: "Manual",
  };
  return map[mode];
}
