import { Profile } from "@/lib/domain";

export function makeValidProfile(): Profile {
  return {
    location: {
      label: "Delhi, India",
      latitude: 28.6139,
      longitude: 77.209,
    },
    household: {
      members: [
        { role: "adult", conditions: [] },
        { role: "child", conditions: ["asthma"] },
      ],
      hasPets: false,
    },
    home: {
      type: "apartment",
      floor: 3,
      roomsCount: 3,
      mainRoomAreaSqm: 20,
      ceilingHeightM: 2.7,
      windowsFacingRoad: true,
      hasPurifier: false,
      hasExhaustFanInKitchen: true,
    },
    lifestyle: {
      commuteMode: "car",
      commuteKmOneWay: 12,
      schoolRun: true,
      cookingFuel: "lpg",
      heating: "none",
      outdoorExerciseHabit: "occasional",
      dailyOutdoorHours: 1.5,
      budget: "medium",
    },
    updatedAt: "2026-11-27T08:00:00.000Z",
  };
}
