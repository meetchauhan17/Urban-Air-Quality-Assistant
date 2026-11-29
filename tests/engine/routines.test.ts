import { describe, it, expect } from "vitest";
import { Profile } from "@/lib/domain";
import { assessRisk } from "@/lib/engine/risk";
import { findOutdoorWindows } from "@/lib/engine/windows";
import { buildScenarioAirData } from "@/lib/engine/scenarios";
import { generateRoutine } from "@/lib/engine/routines";
import { recommendAlternatives } from "@/lib/engine/alternatives";
import { ALTERNATIVES_CATALOG } from "@/lib/data/alternatives";

const infantApartmentProfile: Profile = {
  location: { label: "Delhi, India", latitude: 28.61, longitude: 77.21 },
  household: {
    members: [
      { role: "adult", conditions: [] },
      { role: "infant", conditions: [] },
      { role: "child", conditions: ["asthma"] },
    ],
    hasPets: false,
  },
  home: {
    type: "apartment",
    floor: 4,
    roomsCount: 3,
    mainRoomAreaSqm: 20,
    ceilingHeightM: 2.7,
    windowsFacingRoad: true,
    hasPurifier: true,
    purifierCadrM3h: 320,
    hasExhaustFanInKitchen: true,
  },
  lifestyle: {
    commuteMode: "car",
    commuteKmOneWay: 40,
    schoolRun: true,
    cookingFuel: "lpg",
    heating: "electric",
    outdoorExerciseHabit: "none",
    dailyOutdoorHours: 1,
    budget: "medium",
  },
  updatedAt: "2026-11-27T08:00:00.000Z",
};

const seniorWoodProfile: Profile = {
  location: { label: "Kanpur, India", latitude: 26.45, longitude: 80.33 },
  household: {
    members: [
      { role: "senior", conditions: ["copd"] },
      { role: "senior", conditions: [] },
    ],
    hasPets: false,
  },
  home: {
    type: "independent-house",
    floor: 0,
    roomsCount: 4,
    mainRoomAreaSqm: 25,
    ceilingHeightM: 3.0,
    windowsFacingRoad: false,
    hasPurifier: false,
    hasExhaustFanInKitchen: false,
  },
  lifestyle: {
    commuteMode: "work-from-home",
    commuteKmOneWay: 0,
    schoolRun: false,
    cookingFuel: "biomass",
    heating: "wood-or-coal",
    outdoorExerciseHabit: "occasional",
    dailyOutdoorHours: 1,
    budget: "low",
  },
  updatedAt: "2026-11-27T08:00:00.000Z",
};

const wfhRunnerProfile: Profile = {
  location: { label: "Bengaluru, India", latitude: 12.97, longitude: 77.59 },
  household: {
    members: [{ role: "adult", conditions: [] }],
    hasPets: true,
  },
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
    commuteMode: "work-from-home",
    commuteKmOneWay: 0,
    schoolRun: false,
    cookingFuel: "induction",
    heating: "none",
    outdoorExerciseHabit: "daily",
    dailyOutdoorHours: 2,
    budget: "high",
  },
  updatedAt: "2026-11-27T08:00:00.000Z",
};

describe("routines and alternatives engines", () => {
  it("contains at least 25 entries in the alternatives catalog", () => {
    expect(ALTERNATIVES_CATALOG.length).toBeGreaterThanOrEqual(25);
  });

  it("produces visibly different routines for three distinct profiles", () => {
    const { reading, forecast } = buildScenarioAirData(
      "severe-smog",
      new Date("2026-11-27T07:00:00"),
    );

    const r1 = assessRisk(reading, infantApartmentProfile.household);
    const w1 = findOutdoorWindows(forecast, r1);
    const routine1 = generateRoutine(infantApartmentProfile, r1, w1);

    const r2 = assessRisk(reading, seniorWoodProfile.household);
    const w2 = findOutdoorWindows(forecast, r2);
    const routine2 = generateRoutine(seniorWoodProfile, r2, w2);

    const r3 = assessRisk(reading, wfhRunnerProfile.household);
    const w3 = findOutdoorWindows(forecast, r3);
    const routine3 = generateRoutine(wfhRunnerProfile, r3, w3);

    const text1 = JSON.stringify(routine1);
    const text2 = JSON.stringify(routine2);
    const text3 = JSON.stringify(routine3);

    expect(text1).toContain("school");
    expect(text1).toContain("purifier");
    expect(text2).toContain("wood or coal");
    expect(text2).toContain("Biomass");
    expect(text3).toContain("Move your daily workout indoors");

    expect(text1).not.toEqual(text2);
    expect(text2).not.toEqual(text3);
  });

  it("respects budget constraints and avoids conflicting recommendations", () => {
    const { reading } = buildScenarioAirData("unhealthy");

    // Low budget senior couple: should never get medium or high cost alternatives
    const lowRisk = assessRisk(reading, seniorWoodProfile.household);
    const lowRecs = recommendAlternatives(seniorWoodProfile, lowRisk);
    expect(lowRecs.length).toBeGreaterThan(0);
    for (const rec of lowRecs) {
      expect(["free", "low"]).toContain(rec.costBand);
      expect(rec.whyForYou.length).toBeGreaterThan(0);
    }
    expect(lowRecs.some((r) => r.id === "household-clean-bedroom")).toBe(false);

    // 40 km car commuter: must NOT receive walk/cycle under 5 km
    const infantRisk = assessRisk(reading, infantApartmentProfile.household);
    const infantRecs = recommendAlternatives(
      infantApartmentProfile,
      infantRisk,
    );
    expect(infantRecs.some((r) => r.id === "commute-walk-cycle-short")).toBe(
      false,
    );
    for (const rec of infantRecs) {
      expect(["free", "low", "medium"]).toContain(rec.costBand);
      expect(rec.whyForYou.length).toBeGreaterThan(0);
    }

    // WFH runner: gets different alternatives than 40 km car commuter
    const wfhRisk = assessRisk(reading, wfhRunnerProfile.household);
    const wfhRecs = recommendAlternatives(wfhRunnerProfile, wfhRisk);
    expect(wfhRecs.map((r) => r.id)).not.toEqual(infantRecs.map((r) => r.id));
  });
});
