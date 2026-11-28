import { z } from "zod";

export const AqiCategoryEnum = z.enum([
  "good",
  "moderate",
  "unhealthy-for-sensitive-groups",
  "unhealthy",
  "very-unhealthy",
  "hazardous",
]);
export type AqiCategory = z.infer<typeof AqiCategoryEnum>;

export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

export const LocationSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Location name is required")
    .max(120, "Location name must be 120 characters or fewer"),
  latitude: z
    .number()
    .finite()
    .min(-90, "Latitude must be between -90 and 90")
    .max(90, "Latitude must be between -90 and 90")
    .transform(roundCoordinate),
  longitude: z
    .number()
    .finite()
    .min(-180, "Longitude must be between -180 and 180")
    .max(180, "Longitude must be between -180 and 180")
    .transform(roundCoordinate),
});
export type Location = z.infer<typeof LocationSchema>;

export const MemberRoleEnum = z.enum([
  "infant",
  "child",
  "teen",
  "adult",
  "senior",
]);
export type MemberRole = z.infer<typeof MemberRoleEnum>;

export const HealthConditionEnum = z.enum([
  "asthma",
  "copd",
  "heart",
  "pregnancy",
  "allergy",
]);
export type HealthCondition = z.infer<typeof HealthConditionEnum>;

export const HouseholdMemberSchema = z.object({
  role: MemberRoleEnum,
  conditions: z.array(HealthConditionEnum).max(5),
});
export type HouseholdMember = z.infer<typeof HouseholdMemberSchema>;

export const HouseholdSchema = z.object({
  members: z
    .array(HouseholdMemberSchema)
    .min(1, "Add at least one household member")
    .max(12, "Maximum 12 household members"),
  hasPets: z.boolean(),
});
export type Household = z.infer<typeof HouseholdSchema>;

export const HomeTypeEnum = z.enum(["apartment", "independent-house"]);
export type HomeType = z.infer<typeof HomeTypeEnum>;

export const HomeSchema = z.object({
  type: HomeTypeEnum,
  floor: z
    .number()
    .int("Floor must be a whole number")
    .min(0, "Floor must be 0 or higher")
    .max(60, "Floor must be 60 or lower"),
  roomsCount: z
    .number()
    .int("Rooms count must be a whole number")
    .min(1, "At least 1 room")
    .max(10, "Maximum 10 rooms"),
  mainRoomAreaSqm: z
    .number()
    .finite()
    .min(5, "Room area must be at least 5 sqm")
    .max(80, "Room area must be 80 sqm or less"),
  ceilingHeightM: z
    .number()
    .finite()
    .min(2, "Ceiling height must be at least 2 m")
    .max(4, "Ceiling height must be 4 m or less")
    .default(2.7),
  windowsFacingRoad: z.boolean(),
  hasPurifier: z.boolean(),
  purifierCadrM3h: z
    .number()
    .finite()
    .min(0, "CADR cannot be negative")
    .max(1000, "CADR must be 1000 m³/h or less")
    .optional(),
  hasExhaustFanInKitchen: z.boolean(),
});
export type Home = z.infer<typeof HomeSchema>;

export const CommuteModeEnum = z.enum([
  "walk",
  "cycle",
  "two-wheeler",
  "car",
  "bus",
  "metro",
  "work-from-home",
]);
export type CommuteMode = z.infer<typeof CommuteModeEnum>;

export const CookingFuelEnum = z.enum([
  "lpg",
  "induction",
  "piped-gas",
  "biomass",
]);
export type CookingFuel = z.infer<typeof CookingFuelEnum>;

export const HeatingTypeEnum = z.enum([
  "none",
  "electric",
  "wood-or-coal",
  "gas",
]);
export type HeatingType = z.infer<typeof HeatingTypeEnum>;

export const ExerciseHabitEnum = z.enum(["none", "occasional", "daily"]);
export type ExerciseHabit = z.infer<typeof ExerciseHabitEnum>;

export const BudgetBandEnum = z.enum(["low", "medium", "high"]);
export type BudgetBand = z.infer<typeof BudgetBandEnum>;

export const LifestyleSchema = z.object({
  commuteMode: CommuteModeEnum,
  commuteKmOneWay: z
    .number()
    .finite()
    .min(0, "Commute distance cannot be negative")
    .max(100, "Commute distance must be 100 km or less"),
  schoolRun: z.boolean(),
  cookingFuel: CookingFuelEnum,
  heating: HeatingTypeEnum,
  outdoorExerciseHabit: ExerciseHabitEnum,
  dailyOutdoorHours: z
    .number()
    .finite()
    .min(0, "Daily outdoor hours cannot be negative")
    .max(12, "Daily outdoor hours must be 12 or less"),
  budget: BudgetBandEnum,
});
export type Lifestyle = z.infer<typeof LifestyleSchema>;

export const ProfileSchema = z.object({
  location: LocationSchema,
  household: HouseholdSchema,
  home: HomeSchema,
  lifestyle: LifestyleSchema,
  updatedAt: z.string().datetime({ message: "Invalid timestamp" }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const AirSourceEnum = z.enum(["live", "scenario", "manual"]);
export type AirSource = z.infer<typeof AirSourceEnum>;

export const AirReadingSchema = z.object({
  aqi: z.number().finite().min(0).max(1000),
  category: AqiCategoryEnum,
  pm25: z.number().finite().min(0).optional(),
  pm10: z.number().finite().min(0).optional(),
  no2: z.number().finite().min(0).optional(),
  o3: z.number().finite().min(0).optional(),
  so2: z.number().finite().min(0).optional(),
  co: z.number().finite().min(0).optional(),
  dust: z.number().finite().min(0).optional(),
  uvIndex: z.number().finite().min(0).optional(),
  time: z.string(),
  source: AirSourceEnum,
});
export type AirReading = z.infer<typeof AirReadingSchema>;

export const WeatherConditionsSchema = z.object({
  temperatureC: z.number().finite(),
  humidityPct: z.number().finite().min(0).max(100),
  windSpeedKmh: z.number().finite().min(0),
  windDirectionLabel: z.string(),
  precipitationMm: z.number().finite().min(0),
  dispersionSummary: z.string(),
  time: z.string(),
});
export type WeatherConditions = z.infer<typeof WeatherConditionsSchema>;

export const HourlyForecastItemSchema = z.object({
  time: z.string(),
  aqi: z.number().finite().min(0).max(1000),
  pm25: z.number().finite().min(0).optional(),
});
export type HourlyForecastItem = z.infer<typeof HourlyForecastItemSchema>;

/**
 * Default general-adult profile used when the user has not completed /setup yet.
 */
export const DEFAULT_LOCATION: Location = {
  label: "New Delhi, India",
  latitude: 28.61,
  longitude: 77.21,
};

export const DEFAULT_HOUSEHOLD: Household = {
  members: [{ role: "adult", conditions: [] }],
  hasPets: false,
};

/**
 * Sample sensitive household profile for 1-click demo personalisation.
 */
export function createDemoProfile(): Profile {
  return {
    location: { ...DEFAULT_LOCATION },
    household: {
      members: [
        { role: "adult", conditions: [] },
        { role: "child", conditions: ["asthma"] },
        { role: "adult", conditions: [] },
      ],
      hasPets: false,
    },
    home: {
      type: "apartment",
      floor: 3,
      roomsCount: 3,
      mainRoomAreaSqm: 22,
      ceilingHeightM: 2.7,
      windowsFacingRoad: true,
      hasPurifier: true,
      purifierCadrM3h: 220,
      hasExhaustFanInKitchen: true,
    },
    lifestyle: {
      commuteMode: "metro",
      commuteKmOneWay: 8,
      schoolRun: true,
      cookingFuel: "lpg",
      heating: "none",
      outdoorExerciseHabit: "daily",
      dailyOutdoorHours: 1.5,
      budget: "medium",
    },
    updatedAt: new Date().toISOString(),
  };
}
