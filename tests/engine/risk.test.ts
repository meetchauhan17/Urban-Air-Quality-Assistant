import { describe, it, expect } from "vitest";
import { Household } from "@/lib/domain";
import { assessRisk } from "@/lib/engine/risk";

const healthyAdults: Household = {
  members: [{ role: "adult", conditions: [] }],
  hasPets: false,
};

const childWithAsthma: Household = {
  members: [
    { role: "adult", conditions: [] },
    { role: "child", conditions: ["asthma"] },
  ],
  hasPets: false,
};

const seniorHousehold: Household = {
  members: [{ role: "senior", conditions: ["heart"] }],
  hasPets: false,
};

describe("risk assessment engine", () => {
  it("maps category boundaries for healthy adults", () => {
    expect(assessRisk({ aqi: 50 }, healthyAdults).level).toBe(0);
    expect(assessRisk({ aqi: 51 }, healthyAdults).level).toBe(1);
    expect(assessRisk({ aqi: 100 }, healthyAdults).level).toBe(1);
    expect(assessRisk({ aqi: 101 }, healthyAdults).level).toBe(2);
    expect(assessRisk({ aqi: 150 }, healthyAdults).level).toBe(2);
    expect(assessRisk({ aqi: 151 }, healthyAdults).level).toBe(3);
    expect(assessRisk({ aqi: 200 }, healthyAdults).level).toBe(3);
    expect(assessRisk({ aqi: 201 }, healthyAdults).level).toBe(4);
    expect(assessRisk({ aqi: 300 }, healthyAdults).level).toBe(4);
    expect(assessRisk({ aqi: 301 }, healthyAdults).level).toBe(5);
  });

  it("shifts vulnerable households one level more cautious at AQI >= 101", () => {
    // Under 101: not shifted
    expect(assessRisk({ aqi: 50 }, childWithAsthma).level).toBe(0);
    expect(assessRisk({ aqi: 100 }, childWithAsthma).level).toBe(1);
    // At 101+: shifted +1 capped at 5
    expect(assessRisk({ aqi: 101 }, childWithAsthma).level).toBe(3);
    expect(assessRisk({ aqi: 151 }, childWithAsthma).level).toBe(4);
    expect(assessRisk({ aqi: 201 }, childWithAsthma).level).toBe(5);
    expect(assessRisk({ aqi: 350 }, childWithAsthma).level).toBe(5);
  });

  it("includes schoolGuidance only when children/teens live in the household", () => {
    expect(
      assessRisk({ aqi: 175 }, healthyAdults).schoolGuidance,
    ).toBeUndefined();
    expect(
      assessRisk({ aqi: 175 }, childWithAsthma).schoolGuidance,
    ).toBeTruthy();
  });

  it("always includes non-empty whyThisAdvice and seekCareNote", () => {
    for (const aqi of [20, 80, 120, 180, 260, 420]) {
      for (const hh of [healthyAdults, childWithAsthma, seniorHousehold]) {
        const res = assessRisk({ aqi }, hh);
        expect(res.whyThisAdvice.length).toBeGreaterThanOrEqual(1);
        expect(res.seekCareNote).toContain(
          "general guidance, not medical advice",
        );
      }
    }
  });

  it("property check: risk level never decreases as AQI increases from 0 to 500", () => {
    for (const hh of [healthyAdults, childWithAsthma, seniorHousehold]) {
      let prev = -1;
      for (let aqi = 0; aqi <= 500; aqi += 5) {
        const level = assessRisk({ aqi }, hh).level;
        expect(level).toBeGreaterThanOrEqual(prev);
        prev = level;
      }
    }
  });
});
