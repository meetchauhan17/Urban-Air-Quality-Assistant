import { describe, it, expect } from "vitest";
import {
  buildManualAirData,
  buildScenarioAirData,
} from "@/lib/engine/scenarios";

describe("scenarios and manual air data", () => {
  it("produces 36-hour diurnal forecast for each non-live scenario", () => {
    const fixedMorning = new Date("2026-11-27T06:00:00");
    const scenarios = [
      "moderate",
      "unhealthy",
      "severe-smog",
      "hazardous",
    ] as const;

    for (const s of scenarios) {
      const { reading, forecast } = buildScenarioAirData(s, fixedMorning);
      expect(reading.source).toBe("scenario");
      expect(forecast).toHaveLength(36);
      // Mid-afternoon (index 8 => 14:00) should be lower than early morning (index 0 => 06:00)
      expect(forecast[8].aqi).toBeLessThan(forecast[0].aqi);
    }

    const severe = buildScenarioAirData("severe-smog", fixedMorning);
    const moderate = buildScenarioAirData("moderate", fixedMorning);
    expect(severe.reading.aqi).toBeGreaterThan(moderate.reading.aqi);
  });

  it("produces manual reading and flat 36-hour forecast clamped to 0..500", () => {
    const { reading, forecast } = buildManualAirData(245);
    expect(reading.source).toBe("manual");
    expect(reading.aqi).toBe(245);
    expect(reading.category).toBe("very-unhealthy");
    expect(forecast).toHaveLength(36);
    expect(forecast.every((h) => h.aqi === 245)).toBe(true);

    const capped = buildManualAirData(700);
    expect(capped.reading.aqi).toBe(500);
  });
});
