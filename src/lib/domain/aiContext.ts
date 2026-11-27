import { z } from "zod";
import {
  AirSourceEnum,
  AqiCategoryEnum,
  BudgetBandEnum,
  CommuteModeEnum,
  CookingFuelEnum,
  ExerciseHabitEnum,
  HealthConditionEnum,
  HeatingTypeEnum,
  HomeTypeEnum,
  MemberRoleEnum,
} from "@/lib/domain/schemas";

export const AiContextSchema = z
  .object({
    location: z
      .object({
        label: z.string().max(120),
        latitude: z.number().finite().min(-90).max(90),
        longitude: z.number().finite().min(-180).max(180),
      })
      .strict(),
    air: z
      .object({
        aqi: z.number().finite().min(0).max(1000),
        category: AqiCategoryEnum,
        source: AirSourceEnum,
        pm25: z.number().finite().min(0).optional(),
        pm10: z.number().finite().min(0).optional(),
        no2: z.number().finite().min(0).optional(),
        o3: z.number().finite().min(0).optional(),
      })
      .strict(),
    forecastHighlights: z
      .object({
        minAqi: z.number().finite().min(0).max(1000),
        maxAqi: z.number().finite().min(0).max(1000),
        bestWalkWindow: z.string().max(120).optional(),
        bestAirWindow: z.string().max(120).optional(),
      })
      .strict(),
    risk: z
      .object({
        level: z.number().int().min(0).max(5),
        categoryLabel: z.string().max(60),
        headline: z.string().max(200),
        isSensitiveHousehold: z.boolean(),
        hasChildren: z.boolean(),
        outdoorGuidance: z.string().max(300),
        maskGuidance: z.string().max(300),
        exerciseGuidance: z.string().max(300),
        schoolGuidance: z.string().max(300).optional(),
      })
      .strict(),
    householdSummary: z
      .object({
        totalMembers: z.number().int().min(1).max(12),
        rolesCount: z.record(MemberRoleEnum, z.number().int().min(0).max(12)),
        conditionsPresent: z.array(HealthConditionEnum).max(5),
        hasPets: z.boolean(),
      })
      .strict(),
    homeSummary: z
      .object({
        type: HomeTypeEnum,
        roomsCount: z.number().int().min(1).max(10),
        mainRoomAreaSqm: z.number().finite().min(5).max(80),
        ceilingHeightM: z.number().finite().min(2).max(4),
        windowsFacingRoad: z.boolean(),
        hasPurifier: z.boolean(),
        purifierCadrM3h: z.number().finite().min(0).max(1000).optional(),
        hasExhaustFanInKitchen: z.boolean(),
      })
      .strict(),
    lifestyleSummary: z
      .object({
        commuteMode: CommuteModeEnum,
        commuteKmOneWay: z.number().finite().min(0).max(100),
        schoolRun: z.boolean(),
        cookingFuel: CookingFuelEnum,
        heating: HeatingTypeEnum,
        outdoorExerciseHabit: ExerciseHabitEnum,
        dailyOutdoorHours: z.number().finite().min(0).max(12),
        budget: BudgetBandEnum,
      })
      .strict(),
    engineSuggestions: z
      .object({
        routineActions: z.array(z.string().max(240)).max(12),
        indoorActions: z.array(z.string().max(240)).max(10),
        alternativeTitles: z.array(z.string().max(180)).max(8),
        requiredCadrM3h: z.number().finite().min(0).max(5000),
      })
      .strict(),
  })
  .strict();

export type AiContext = z.infer<typeof AiContextSchema>;
