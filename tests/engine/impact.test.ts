import { describe, it, expect } from "vitest";
import {
  commuteEmissionChange,
  idlingSavings,
  cookingFuelChange,
  exposureReduction,
  communityEffect,
  compareScenarios,
} from "@/lib/engine/impact";
import { makeValidProfile } from "../fixtures";

describe("impact engine", () => {
  it("returns zero impact when no change is chosen", () => {
    const profile = makeValidProfile(); // car, 12km, lpg
    const commute = commuteEmissionChange(profile, "car");
    expect(commute.value).toBe(0);
    expect(commute.rangeLow).toBe(0);
    expect(commute.rangeHigh).toBe(0);

    const idle = idlingSavings(0);
    expect(idle.value).toBe(0);

    const cook = cookingFuelChange("lpg", "lpg");
    expect(cook.value).toBe(0);

    const exp = exposureReduction({
      dailyOutdoorHours: 2,
      shiftToBestWindow: false,
      wearFittedN95Outdoors: false,
      runAdequatePurifierIndoors: false,
    });
    expect(exp.value).toBe(0);
  });

  it("removes full car commute emissions when switching to walking or cycling", () => {
    const profile = makeValidProfile(); // car, 12 km one-way
    const walk = commuteEmissionChange(profile, "walk");
    // 12 * 2 * 240 = 5760 pkm/yr * 0.12 = 691 kg CO2e/yr
    expect(walk.value).toBe(691);
    expect(walk.rangeLow).toBeLessThanOrEqual(walk.value);
    expect(walk.value).toBeLessThanOrEqual(walk.rangeHigh);
    expect(walk.assumptions.length).toBeGreaterThan(0);

    const cycle = commuteEmissionChange(profile, "cycle");
    expect(cycle.value).toBe(walk.value);
  });

  it("ensures low <= value <= high, non-empty assumptions, and indicative flags", () => {
    const profile = makeValidProfile();
    const results = compareScenarios(profile, {
      newCommuteMode: "metro",
      idlingMinutesSavedPerDay: 10,
      newCookingFuel: "induction",
      exposureChoices: {
        dailyOutdoorHours: 2,
        shiftToBestWindow: true,
        wearFittedN95Outdoors: true,
        runAdequatePurifierIndoors: true,
      },
      communityAction: "carpool",
      communityParticipants: 20,
    });

    for (const item of results) {
      expect(item.rangeLow).toBeLessThanOrEqual(item.value);
      expect(item.value).toBeLessThanOrEqual(item.rangeHigh);
      expect(item.assumptions.length).toBeGreaterThanOrEqual(1);
      expect(item.sources.length).toBeGreaterThanOrEqual(1);
      // Metro, idling, gas->induction, exposure, carpool all carry indicative factors
      expect(item.indicative).toBe(true);
    }

    const biomassCook = cookingFuelChange("biomass", "lpg");
    expect(biomassCook.qualitativeNote).toContain("indoor");
    expect(biomassCook.indicative).toBe(true);

    const noBurn = communityEffect(15, "no-burning");
    expect(noBurn.rangeLow).toBeLessThanOrEqual(noBurn.value);
    expect(noBurn.value).toBeLessThanOrEqual(noBurn.rangeHigh);
  });
});
