import { describe, it, expect } from "vitest";
import {
  sizePurifier,
  indoorHacks,
  MYTHS_AND_FACTS,
} from "@/lib/engine/indoor";
import { assessRisk } from "@/lib/engine/risk";
import { makeValidProfile } from "../fixtures";

describe("indoor air engine", () => {
  it("sizes a purifier accurately for a 20 sqm × 2.7 m room at 5 ACH (270 m3/h)", () => {
    const res = sizePurifier({
      areaSqm: 20,
      ceilingHeightM: 2.7,
      aqi: 175,
    });
    expect(res.volumeM3).toBe(54);
    expect(res.targetAch).toBe(5);
    expect(res.requiredCadrM3h).toBe(270);
    expect(res.goodEnoughRange[0]).toBeLessThanOrEqual(270);
    expect(res.goodEnoughRange[1]).toBeGreaterThanOrEqual(270);
  });

  it("evaluates existing purifier adequacy accurately", () => {
    const adequate = sizePurifier({
      areaSqm: 20,
      ceilingHeightM: 2.7,
      aqi: 175,
      hasPurifier: true,
      existingCadrM3h: 300,
    });
    expect(adequate.isAdequate).toBe(true);
    expect(adequate.achievedAch).toBe(5.6);

    const inadequate = sizePurifier({
      areaSqm: 20,
      ceilingHeightM: 2.7,
      aqi: 320, // 6 ACH -> needs 324 m3/h
      hasPurifier: true,
      existingCadrM3h: 180,
    });
    expect(inadequate.targetAch).toBe(6);
    expect(inadequate.requiredCadrM3h).toBe(324);
    expect(inadequate.isAdequate).toBe(false);
  });

  it("orders free items before paid items on low budget and always returns >= 5 hacks with why", () => {
    const profile = makeValidProfile();
    profile.lifestyle.budget = "low";
    profile.home.hasPurifier = false;
    const risk = assessRisk({ aqi: 220 }, profile.household);
    const hacks = indoorHacks(profile, { aqi: 220 }, risk);

    expect(hacks.length).toBeGreaterThanOrEqual(5);
    let seenPaid = false;
    for (const h of hacks) {
      expect(h.why.length).toBeGreaterThan(0);
      if (h.costGroup !== "free") seenPaid = true;
      if (seenPaid) {
        expect(h.costGroup).not.toBe("free");
      }
      expect(h.costGroup).not.toBe("higher");
    }
  });

  it("provides 8 myths and facts with non-empty explanations", () => {
    expect(MYTHS_AND_FACTS).toHaveLength(8);
    for (const item of MYTHS_AND_FACTS) {
      expect(item.myth.length).toBeGreaterThan(0);
      expect(item.fact.length).toBeGreaterThan(0);
      expect(item.explanation.length).toBeGreaterThan(0);
    }
  });
});
