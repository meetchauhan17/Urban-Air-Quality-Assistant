import {
  AirReading,
  HealthCondition,
  HourlyForecastItem,
  MemberRole,
  Profile,
  roundCoordinate,
} from "@/lib/domain";
import { AiContext } from "@/lib/domain/aiContext";
import { recommendAlternatives } from "@/lib/engine/alternatives";
import { indoorHacks, sizePurifier } from "@/lib/engine/indoor";
import { RiskAssessment } from "@/lib/engine/risk";
import { generateRoutine } from "@/lib/engine/routines";
import { ActivityWindows, WindowActivity } from "@/lib/engine/windows";

function formatShortWindow(w?: {
  startTime: string;
  endTime: string;
  averageAqi: number;
}): string | undefined {
  if (!w) return undefined;
  const s = w.startTime.slice(11, 16) || w.startTime;
  const e = w.endTime.slice(11, 16) || w.endTime;
  return `${s}–${e} (avg AQI ~${w.averageAqi})`;
}

/**
 * Builds a compact, privacy-safe grounded summary for AI prompts.
 * Contains no names, free-text fields, or unrounded coordinates.
 */
export function buildContext(
  profile: Profile,
  reading: AirReading,
  risk: RiskAssessment,
  windows: Record<WindowActivity, ActivityWindows>,
  forecast: HourlyForecastItem[] = [],
): AiContext {
  const rolesCount: Record<MemberRole, number> = {
    infant: 0,
    child: 0,
    teen: 0,
    adult: 0,
    senior: 0,
  };
  const condSet = new Set<HealthCondition>();

  for (const m of profile.household.members) {
    rolesCount[m.role] += 1;
    for (const c of m.conditions) {
      condSet.add(c);
    }
  }

  const aqis = forecast.map((h) => h.aqi);
  const minAqi = aqis.length > 0 ? Math.min(...aqis) : reading.aqi;
  const maxAqi = aqis.length > 0 ? Math.max(...aqis) : reading.aqi;

  const routine = generateRoutine(profile, risk, windows);
  const routineActions = [
    ...routine.sections.morning,
    ...routine.sections.daytime,
    ...routine.sections.evening,
    ...routine.sections.night,
  ]
    .slice(0, 12)
    .map((item) => item.action);

  const hacks = indoorHacks(profile, reading, risk, windows);
  const indoorActions = hacks
    .slice(0, 10)
    .map((h) => `${h.title}: ${h.action}`);

  const alternatives = recommendAlternatives(profile, risk, 8);
  const alternativeTitles = alternatives.map(
    (a) => `${a.title} (${a.costBand} cost, ${a.effort} effort)`,
  );

  const purifier = sizePurifier({
    areaSqm: profile.home.mainRoomAreaSqm,
    ceilingHeightM: profile.home.ceilingHeightM,
    aqi: reading.aqi,
    hasPurifier: profile.home.hasPurifier,
    existingCadrM3h: profile.home.purifierCadrM3h,
  });

  return {
    location: {
      label: profile.location.label.slice(0, 120),
      latitude: roundCoordinate(profile.location.latitude),
      longitude: roundCoordinate(profile.location.longitude),
    },
    air: {
      aqi: reading.aqi,
      category: reading.category,
      source: reading.source,
      pm25: reading.pm25,
      pm10: reading.pm10,
      no2: reading.no2,
      o3: reading.o3,
    },
    forecastHighlights: {
      minAqi,
      maxAqi,
      bestWalkWindow: formatShortWindow(windows["walk-or-exercise"].windows[0]),
      bestAirWindow: formatShortWindow(windows["airing-the-home"].windows[0]),
    },
    risk: {
      level: risk.level,
      categoryLabel: risk.categoryLabel,
      headline: risk.headline,
      isSensitiveHousehold: risk.isSensitiveHousehold,
      hasChildren: risk.hasChildren,
      outdoorGuidance: risk.outdoorGuidance,
      maskGuidance: risk.maskGuidance,
      exerciseGuidance: risk.exerciseGuidance,
      schoolGuidance: risk.schoolGuidance,
    },
    householdSummary: {
      totalMembers: profile.household.members.length,
      rolesCount,
      conditionsPresent: Array.from(condSet),
      hasPets: profile.household.hasPets,
    },
    homeSummary: {
      type: profile.home.type,
      roomsCount: profile.home.roomsCount,
      mainRoomAreaSqm: profile.home.mainRoomAreaSqm,
      ceilingHeightM: profile.home.ceilingHeightM,
      windowsFacingRoad: profile.home.windowsFacingRoad,
      hasPurifier: profile.home.hasPurifier,
      purifierCadrM3h: profile.home.purifierCadrM3h,
      hasExhaustFanInKitchen: profile.home.hasExhaustFanInKitchen,
    },
    lifestyleSummary: {
      commuteMode: profile.lifestyle.commuteMode,
      commuteKmOneWay: profile.lifestyle.commuteKmOneWay,
      schoolRun: profile.lifestyle.schoolRun,
      cookingFuel: profile.lifestyle.cookingFuel,
      heating: profile.lifestyle.heating,
      outdoorExerciseHabit: profile.lifestyle.outdoorExerciseHabit,
      dailyOutdoorHours: profile.lifestyle.dailyOutdoorHours,
      budget: profile.lifestyle.budget,
    },
    engineSuggestions: {
      routineActions,
      indoorActions,
      alternativeTitles,
      requiredCadrM3h: purifier.requiredCadrM3h,
    },
  };
}
