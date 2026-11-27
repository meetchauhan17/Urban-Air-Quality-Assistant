import { AirReading, HourlyForecastItem } from "@/lib/domain";
import { categoryForAqi, clampAqi } from "@/lib/engine/aqi";

export type ScenarioId =
  | "live"
  | "moderate"
  | "unhealthy"
  | "severe-smog"
  | "hazardous";

export interface ScenarioMeta {
  id: ScenarioId;
  label: string;
  description: string;
}

export const SCENARIOS: readonly ScenarioMeta[] = [
  {
    id: "live",
    label: "Live data",
    description: "Real-time CAMS / Open-Meteo reading for your selected city",
  },
  {
    id: "moderate",
    label: "Moderate",
    description: "Typical mild day (peak around AQI 85)",
  },
  {
    id: "unhealthy",
    label: "Unhealthy",
    description: "Poor winter air day (peak around AQI 175)",
  },
  {
    id: "severe-smog",
    label: "Severe smog",
    description: "Heavy winter inversion smog (peak around AQI 320)",
  },
  {
    id: "hazardous",
    label: "Hazardous",
    description: "Emergency winter smog episode (peak around AQI 420)",
  },
] as const;

interface ScenarioProfile {
  peakAqi: number;
  troughAqi: number;
  pm25Peak: number;
  pm10Peak: number;
  no2: number;
  o3: number;
}

const SCENARIO_CONFIG: Record<Exclude<ScenarioId, "live">, ScenarioProfile> = {
  moderate: {
    peakAqi: 85,
    troughAqi: 48,
    pm25Peak: 28,
    pm10Peak: 54,
    no2: 32,
    o3: 55,
  },
  unhealthy: {
    peakAqi: 175,
    troughAqi: 108,
    pm25Peak: 102,
    pm10Peak: 168,
    no2: 64,
    o3: 48,
  },
  "severe-smog": {
    peakAqi: 320,
    troughAqi: 185,
    pm25Peak: 245,
    pm10Peak: 360,
    no2: 95,
    o3: 36,
  },
  hazardous: {
    peakAqi: 420,
    troughAqi: 265,
    pm25Peak: 360,
    pm10Peak: 480,
    no2: 120,
    o3: 30,
  },
};

/**
 * Generates a realistic 24-hour diurnal winter-inversion curve:
 * higher late night / early morning (06:00–08:00), lowest mid-afternoon (14:00–16:00).
 * Returns a weight in [0, 1] where 1 = peak pollution and 0 = afternoon trough.
 */
function winterInversionWeight(hourOfDay: number): number {
  // Cosine shifted so peak is around 06:00 (0.95) & 23:00 (0.9), trough around 15:00 (0.0)
  const rad = ((hourOfDay - 5) / 24) * 2 * Math.PI;
  const base = (Math.cos(rad) + 1) / 2; // 1 at 05:00, 0 at 17:00
  // Nudge afternoon minimum slightly earlier toward 14-15h
  const rad2 = ((hourOfDay - 14.5) / 24) * 2 * Math.PI;
  const afternoonDip = (1 - Math.cos(rad2)) / 2;
  return Math.max(0, Math.min(1, base * 0.55 + afternoonDip * 0.45));
}

function formatHourIso(baseDate: Date, offsetHours: number): string {
  const d = new Date(baseDate.getTime() + offsetHours * 3600_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:00`;
}

export function buildScenarioAirData(
  scenario: Exclude<ScenarioId, "live">,
  referenceDate: Date = new Date()
): { reading: AirReading; forecast: HourlyForecastItem[] } {
  const cfg = SCENARIO_CONFIG[scenario];
  const base = new Date(referenceDate);
  base.setMinutes(0, 0, 0);

  const forecast: HourlyForecastItem[] = [];
  for (let i = 0; i < 36; i++) {
    const hourDate = new Date(base.getTime() + i * 3600_000);
    const w = winterInversionWeight(hourDate.getHours());
    const aqi = clampAqi(cfg.troughAqi + (cfg.peakAqi - cfg.troughAqi) * w);
    const pm25 =
      Math.round((cfg.pm25Peak * (0.55 + 0.45 * w)) * 10) / 10;
    forecast.push({
      time: formatHourIso(base, i),
      aqi,
      pm25,
    });
  }

  // Ensure current reading reflects the peak-ish headline or current hour on the curve
  // Use forecast[0] so the hourly chart & current badge stay consistent!
  const currentAqi = forecast[0]?.aqi ?? cfg.peakAqi;
  const cat = categoryForAqi(currentAqi);

  const reading: AirReading = {
    aqi: currentAqi,
    category: cat.id,
    pm25: forecast[0]?.pm25 ?? cfg.pm25Peak,
    pm10: Math.round(cfg.pm10Peak * (0.75 + 0.25 * winterInversionWeight(base.getHours()))),
    no2: cfg.no2,
    o3: cfg.o3,
    time: forecast[0]?.time ?? formatHourIso(base, 0),
    source: "scenario",
  };

  return { reading, forecast };
}

/**
 * Manual AQI entry (0-500) returning a manual AirReading and flat 36-hour forecast.
 */
export function buildManualAirData(
  rawAqi: number,
  referenceDate: Date = new Date()
): { reading: AirReading; forecast: HourlyForecastItem[] } {
  const aqi = Math.min(500, clampAqi(rawAqi));
  const cat = categoryForAqi(aqi);
  const base = new Date(referenceDate);
  base.setMinutes(0, 0, 0);

  const forecast: HourlyForecastItem[] = Array.from({ length: 36 }, (_, i) => ({
    time: formatHourIso(base, i),
    aqi,
  }));

  const reading: AirReading = {
    aqi,
    category: cat.id,
    time: forecast[0].time,
    source: "manual",
  };

  return { reading, forecast };
}
