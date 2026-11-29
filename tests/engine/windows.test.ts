import { describe, it, expect } from "vitest";
import { Household, HourlyForecastItem } from "@/lib/domain";
import { assessRisk } from "@/lib/engine/risk";
import { findOutdoorWindows } from "@/lib/engine/windows";

const healthyAdults: Household = {
  members: [{ role: "adult", conditions: [] }],
  hasPets: false,
};

const sensitiveFamily: Household = {
  members: [{ role: "child", conditions: ["asthma"] }],
  hasPets: false,
};

function makeInversionForecast(): HourlyForecastItem[] {
  // 24 hours starting at 06:00: high morning (190), dip mid-afternoon 13:00-16:00 (80-95), high night (210)
  return Array.from({ length: 24 }, (_, idx) => {
    const hour = (6 + idx) % 24;
    const pad = (n: number) => String(n).padStart(2, "0");
    let aqi = 175;
    if (hour >= 13 && hour <= 16) aqi = 85;
    else if (hour >= 11 && hour <= 17) aqi = 125;
    else if (hour >= 22 || hour <= 7) aqi = 210;
    return {
      time: `2026-11-27T${pad(hour)}:00`,
      aqi,
    };
  });
}

describe("outdoor windows engine", () => {
  it("finds mid-afternoon clean windows in a winter inversion forecast", () => {
    const forecast = makeInversionForecast();
    const risk = assessRisk({ aqi: 190 }, healthyAdults);
    const result = findOutdoorWindows(forecast, risk, { currentAqi: 190 });

    expect(result["walk-or-exercise"].windows.length).toBeGreaterThan(0);
    expect(result["walk-or-exercise"].windows[0].averageAqi).toBeLessThan(150);

    // Airing the home: threshold 100 for healthy adults, must be < currentAqi (190)
    expect(result["airing-the-home"].windows.length).toBeGreaterThan(0);
    expect(result["airing-the-home"].windows[0].averageAqi).toBeLessThanOrEqual(
      100,
    );
  });

  it("applies stricter airing threshold for sensitive households", () => {
    const forecast = makeInversionForecast(); // lowest is 85, above 50
    const risk = assessRisk({ aqi: 190 }, sensitiveFamily);
    const result = findOutdoorWindows(forecast, risk, { currentAqi: 190 });

    expect(result["airing-the-home"].windows).toEqual([]);
    expect(result["airing-the-home"].emptyMessage).toBe(
      "No clearly better time today; keep outdoor time short.",
    );
  });

  it("returns empty list with honest message when all hours exceed thresholds", () => {
    const severeFlat: HourlyForecastItem[] = Array.from(
      { length: 24 },
      (_, i) => ({
        time: `2026-11-27T${String(i).padStart(2, "0")}:00`,
        aqi: 340,
      }),
    );
    const risk = assessRisk({ aqi: 340 }, sensitiveFamily);
    const result = findOutdoorWindows(severeFlat, risk, { currentAqi: 340 });

    expect(result["walk-or-exercise"].windows).toEqual([]);
    expect(result["walk-or-exercise"].emptyMessage).toBe(
      "No clearly better time today; keep outdoor time short.",
    );
    expect(result["school-run"].windows).toEqual([]);
    expect(result["airing-the-home"].windows).toEqual([]);
  });
});
