import { describe, it, expect } from "vitest";
import {
  ProfileSchema,
  LocationSchema,
  roundCoordinate,
  AirReadingSchema,
} from "@/lib/domain";

import { makeValidProfile } from "../fixtures";

describe("domain schemas", () => {
  it("validates a complete valid profile and rounds coordinates to 2 decimals", () => {
    const valid = makeValidProfile();
    const parsed = ProfileSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.location.latitude).toBe(28.61);
      expect(parsed.data.location.longitude).toBe(77.21);
    }
  });

  it("rounds negative and positive coordinates accurately", () => {
    expect(roundCoordinate(28.6139)).toBe(28.61);
    expect(roundCoordinate(-33.8688)).toBe(-33.87);
    expect(roundCoordinate(77.209)).toBe(77.21);
  });

  it("rejects out-of-range coordinates", () => {
    const res1 = LocationSchema.safeParse({
      label: "Bad",
      latitude: 95,
      longitude: 77,
    });
    expect(res1.success).toBe(false);

    const res2 = LocationSchema.safeParse({
      label: "Bad",
      latitude: 28,
      longitude: -185,
    });
    expect(res2.success).toBe(false);
  });

  it("rejects invalid household (> 12 members or empty)", () => {
    const empty = makeValidProfile();
    empty.household.members = [];
    expect(ProfileSchema.safeParse(empty).success).toBe(false);

    const tooMany = makeValidProfile();
    tooMany.household.members = Array.from({ length: 13 }, () => ({
      role: "adult" as const,
      conditions: [],
    }));
    expect(ProfileSchema.safeParse(tooMany).success).toBe(false);
  });

  it("rejects invalid home bounds (floor 65, area 2, ceiling 5)", () => {
    const p1 = makeValidProfile();
    p1.home.floor = 65;
    expect(ProfileSchema.safeParse(p1).success).toBe(false);

    const p2 = makeValidProfile();
    p2.home.mainRoomAreaSqm = 2;
    expect(ProfileSchema.safeParse(p2).success).toBe(false);

    const p3 = makeValidProfile();
    p3.home.ceilingHeightM = 5;
    expect(ProfileSchema.safeParse(p3).success).toBe(false);
  });

  it("defaults ceilingHeightM to 2.7 if omitted", () => {
    const p = makeValidProfile();
    const { ceilingHeightM: _, ...homeWithoutCeiling } = p.home;
    const parsed = ProfileSchema.safeParse({
      ...p,
      home: homeWithoutCeiling,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.home.ceilingHeightM).toBe(2.7);
    }
  });

  it("validates AirReading", () => {
    const reading = AirReadingSchema.safeParse({
      aqi: 175,
      category: "unhealthy",
      pm25: 90,
      time: "2026-11-27T08:00:00.000Z",
      source: "scenario",
    });
    expect(reading.success).toBe(true);
  });
});
