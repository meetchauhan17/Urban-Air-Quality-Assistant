import { HourlyForecastItem } from "@/lib/domain";
import { RiskAssessment } from "@/lib/engine/risk";
import { MAX_WINDOW_HOURS, WINDOW_THRESHOLDS } from "@/lib/engine/thresholds";

export type WindowActivity =
  | "walk-or-exercise"
  | "school-run"
  | "airing-the-home";

export interface OutdoorWindow {
  startTime: string;
  endTime: string;
  averageAqi: number;
  durationHours: number;
  reason: string;
}

export interface ActivityWindows {
  activity: WindowActivity;
  label: string;
  thresholdAqi: number;
  windows: OutdoorWindow[];
  emptyMessage?: string;
}

export interface FindWindowsOptions {
  currentAqi?: number;
  /** Number of forecast hours to consider (default 24 for "today"). */
  horizonHours?: number;
}

function addOneHourIso(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const next = new Date(parsed.getTime() + 3600_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(
    next.getDate()
  )}T${pad(next.getHours())}:00`;
}

function buildWindowsForPredicate(
  slice: HourlyForecastItem[],
  predicate: (item: HourlyForecastItem) => boolean,
  reasonBuilder: (avgAqi: number, start: string, end: string) => string
): OutdoorWindow[] {
  // Collect maximal contiguous runs matching the predicate
  const runs: HourlyForecastItem[][] = [];
  let current: HourlyForecastItem[] = [];

  for (const item of slice) {
    if (predicate(item)) {
      current.push(item);
    } else if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length > 0) runs.push(current);

  // Split long runs into focused windows of up to MAX_WINDOW_HOURS picking the cleanest sub-window
  const candidates: OutdoorWindow[] = [];
  for (const run of runs) {
    if (run.length <= MAX_WINDOW_HOURS) {
      const avg = Math.round(
        run.reduce((sum, h) => sum + h.aqi, 0) / run.length
      );
      const startTime = run[0].time;
      const endTime = addOneHourIso(run[run.length - 1].time);
      candidates.push({
        startTime,
        endTime,
        averageAqi: avg,
        durationHours: run.length,
        reason: reasonBuilder(avg, startTime, endTime),
      });
    } else {
      // Find lowest-average contiguous slice of MAX_WINDOW_HOURS within this run
      let bestStart = 0;
      let bestSum = Infinity;
      for (let i = 0; i <= run.length - MAX_WINDOW_HOURS; i++) {
        let sum = 0;
        for (let j = 0; j < MAX_WINDOW_HOURS; j++) sum += run[i + j].aqi;
        if (sum < bestSum) {
          bestSum = sum;
          bestStart = i;
        }
      }
      const sub = run.slice(bestStart, bestStart + MAX_WINDOW_HOURS);
      const avg = Math.round(bestSum / sub.length);
      const startTime = sub[0].time;
      const endTime = addOneHourIso(sub[sub.length - 1].time);
      candidates.push({
        startTime,
        endTime,
        averageAqi: avg,
        durationHours: sub.length,
        reason: reasonBuilder(avg, startTime, endTime),
      });
    }
  }

  return candidates
    .sort((a, b) => a.averageAqi - b.averageAqi)
    .slice(0, 3);
}

const EMPTY_WINDOW_MESSAGE =
  "No clearly better time today; keep outdoor time short.";

/**
 * Finds up to 3 cleanest contiguous outdoor/ventilation windows per activity.
 */
export function findOutdoorWindows(
  forecast: HourlyForecastItem[],
  risk: RiskAssessment,
  options: FindWindowsOptions = {}
): Record<WindowActivity, ActivityWindows> {
  const horizon = options.horizonHours ?? 24;
  const slice = forecast.slice(0, horizon);
  const currentAqi = options.currentAqi ?? risk.aqi;
  const sensitive = risk.isSensitiveHousehold;

  const walkMax = sensitive
    ? WINDOW_THRESHOLDS.walkOrExercise.sensitiveMaxAqi
    : WINDOW_THRESHOLDS.walkOrExercise.standardMaxAqi;

  const schoolMax = sensitive
    ? WINDOW_THRESHOLDS.schoolRun.sensitiveMaxAqi
    : WINDOW_THRESHOLDS.schoolRun.standardMaxAqi;

  const airMax = sensitive
    ? WINDOW_THRESHOLDS.airingHome.sensitiveMaxAqi
    : WINDOW_THRESHOLDS.airingHome.standardMaxAqi;

  const walkWindows = buildWindowsForPredicate(
    slice,
    (h) => h.aqi <= walkMax,
    (avg) =>
      `Average AQI around ${avg}, which stays within your ${walkMax} AQI threshold for walking or light exercise.`
  );

  const schoolWindows = buildWindowsForPredicate(
    slice,
    (h) => h.aqi <= schoolMax,
    (avg) =>
      `Average AQI around ${avg}, below the ${schoolMax} AQI threshold for school travel.`
  );

  // Ventilation rule: outdoor AQI <= household threshold AND lower than current hour
  const airWindows = buildWindowsForPredicate(
    slice,
    (h) => h.aqi <= airMax && h.aqi < currentAqi,
    (avg) =>
      `Average AQI around ${avg} (lower than current AQI ${currentAqi} and within ${airMax} AQI), making it safer to briefly air out rooms.`
  );

  return {
    "walk-or-exercise": {
      activity: "walk-or-exercise",
      label: "Walk or exercise",
      thresholdAqi: walkMax,
      windows: walkWindows,
      emptyMessage: walkWindows.length === 0 ? EMPTY_WINDOW_MESSAGE : undefined,
    },
    "school-run": {
      activity: "school-run",
      label: "School run",
      thresholdAqi: schoolMax,
      windows: schoolWindows,
      emptyMessage:
        schoolWindows.length === 0 ? EMPTY_WINDOW_MESSAGE : undefined,
    },
    "airing-the-home": {
      activity: "airing-the-home",
      label: "Airing the home",
      thresholdAqi: airMax,
      windows: airWindows,
      emptyMessage: airWindows.length === 0 ? EMPTY_WINDOW_MESSAGE : undefined,
    },
  };
}
