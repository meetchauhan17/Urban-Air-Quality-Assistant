import { Profile } from "@/lib/domain";
import { RiskAssessment } from "@/lib/engine/risk";
import { ActivityWindows, WindowActivity } from "@/lib/engine/windows";

export interface RoutineItem {
  id: string;
  action: string;
  why: string;
  whenToDo: string;
  alternativeId?: string;
}

export interface DailyRoutine {
  summary: string;
  sections: {
    morning: RoutineItem[];
    daytime: RoutineItem[];
    evening: RoutineItem[];
    night: RoutineItem[];
  };
}

function formatHourShort(iso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;
  const h = Number(match[1]);
  if (h === 0) return "12 am";
  if (h < 12) return `${h} am`;
  if (h === 12) return "12 pm";
  return `${h - 12} pm`;
}

function describeWindow(
  windows: Record<WindowActivity, ActivityWindows>,
  activity: WindowActivity,
  fallback: string,
): string {
  const w = windows[activity].windows[0];
  if (!w) return fallback;
  return `${formatHourShort(w.startTime)} to ${formatHourShort(w.endTime)} (avg AQI ~${w.averageAqi})`;
}

/**
 * Generates a personalised, low-emission daily routine anchored to risk level,
 * outdoor windows, and the user's household, home, and lifestyle profile.
 */
export function generateRoutine(
  profile: Profile,
  risk: RiskAssessment,
  windows: Record<WindowActivity, ActivityWindows>,
): DailyRoutine {
  const highRisk = risk.level >= 3;
  const moderateOrWorse = risk.level >= 2;
  const walkWindowText = describeWindow(
    windows,
    "walk-or-exercise",
    "Keep outdoor errands brief today",
  );
  const schoolWindowText = describeWindow(
    windows,
    "school-run",
    "Morning pickup/drop-off; keep wait times short",
  );
  const airWindowText = describeWindow(
    windows,
    "airing-the-home",
    "Keep windows closed today (outdoor air is worse)",
  );

  const morning: RoutineItem[] = [];
  const daytime: RoutineItem[] = [];
  const evening: RoutineItem[] = [];
  const night: RoutineItem[] = [];

  // --- MORNING ---
  if (profile.home.windowsFacingRoad) {
    morning.push({
      id: "m-road-windows",
      action: highRisk
        ? "Keep road-facing windows tightly latched during morning traffic."
        : "Keep road-facing windows closed during peak morning rush.",
      why: `Your windows face a road and current risk level is ${risk.level}/5 (${risk.categoryLabel}).`,
      whenToDo: "6:30 am to 10:30 am",
      alternativeId: "household-seal-gaps",
    });
  } else {
    morning.push({
      id: "m-check-windows",
      action: highRisk
        ? "Keep outer doors and windows closed this morning."
        : "Check today's AQI before opening windows for ventilation.",
      why: `Morning winter air often traps pollution near ground level (current AQI ${risk.aqi}).`,
      whenToDo: "Morning wake-up",
    });
  }

  if (profile.lifestyle.schoolRun) {
    morning.push({
      id: "m-school-run",
      action: highRisk
        ? "Use a fitted N95/FFP2 mask for the school commute, avoid waiting near idling vehicles, and carpool or take the bus if possible."
        : "Time the school drop-off cleanly and switch off vehicle engines while waiting.",
      why:
        risk.schoolGuidance ??
        "School travel happens during peak morning traffic.",
      whenToDo: schoolWindowText,
      alternativeId: "school-bus-or-carpool",
    });
  }

  if (profile.lifestyle.outdoorExerciseHabit === "daily") {
    morning.push({
      id: "m-exercise",
      action:
        risk.aqi > 150
          ? "Move your daily workout indoors (yoga, stretching, or bodyweight exercises) instead of exercising outside."
          : `Shift your daily walk or exercise to ${walkWindowText}.`,
      why:
        risk.aqi > 150
          ? `At AQI ${risk.aqi}, outdoor workouts increase fine particle intake sharply.`
          : `You exercise daily; timing it in the cleanest window lowers exposure.`,
      whenToDo:
        risk.aqi > 150 ? "Any comfortable time indoors" : walkWindowText,
      alternativeId: "household-indoor-exercise",
    });
  } else if (
    profile.lifestyle.outdoorExerciseHabit === "occasional" &&
    highRisk
  ) {
    morning.push({
      id: "m-skip-outdoor-walk",
      action: "Skip outdoor brisk walks this morning; stretch indoors instead.",
      why: risk.exerciseGuidance,
      whenToDo: "Morning",
      alternativeId: "household-indoor-exercise",
    });
  }

  if (
    profile.lifestyle.commuteMode === "car" ||
    profile.lifestyle.commuteMode === "two-wheeler"
  ) {
    morning.push({
      id: "m-commute",
      action:
        profile.lifestyle.commuteKmOneWay <= 5 && !highRisk
          ? "Walk or cycle your short commute wearing a mask if needed, or take public transit."
          : "Consider metro, bus, or carpooling for today's commute and turn off your engine at long signals.",
      why: `You usually commute ${profile.lifestyle.commuteKmOneWay} km by ${profile.lifestyle.commuteMode}.`,
      whenToDo: "Morning commute",
      alternativeId:
        profile.lifestyle.commuteKmOneWay >= 3
          ? "commute-shift-to-metro"
          : "commute-stop-idling",
    });
  }

  // --- DAYTIME ---
  daytime.push({
    id: "d-ventilation",
    action:
      windows["airing-the-home"].windows.length > 0
        ? "Open windows briefly for cross-ventilation during the cleanest afternoon hours."
        : "Keep windows closed all day; do not open for airing until outdoor air improves.",
    why:
      windows["airing-the-home"].windows.length > 0
        ? "Outdoor air dips below your household threshold mid-afternoon."
        : `No forecast hour drops below your airing threshold (${windows["airing-the-home"].thresholdAqi} AQI).`,
    whenToDo: airWindowText,
    alternativeId: "household-seal-gaps",
  });

  if (profile.lifestyle.cookingFuel === "biomass") {
    daytime.push({
      id: "d-cooking-biomass",
      action:
        "Ventilate well during cooking and plan a shift toward LPG, piped gas, or induction where possible.",
      why: "Biomass cooking creates heavy indoor smoke that compounds outdoor smog.",
      whenToDo: "During meal prep",
      alternativeId: "cooking-biomass-to-lpg-induction",
    });
  } else {
    daytime.push({
      id: "d-cooking-exhaust",
      action: profile.home.hasExhaustFanInKitchen
        ? "Run the kitchen exhaust fan during cooking and for 15 minutes afterward; keep lids on pans."
        : "Cover pots while cooking and favour low-smoke methods (steaming, pressure cooking).",
      why: "Cooking fumes raise indoor PM2.5 rapidly when winter windows stay closed.",
      whenToDo: "Lunch and dinner prep",
      alternativeId: profile.home.hasExhaustFanInKitchen
        ? "cooking-exhaust-and-lids"
        : "cooking-low-smoke-methods",
    });
  }

  daytime.push({
    id: "d-wet-mop",
    action:
      "Wet-mop main living areas and wipe entry mats instead of dry sweeping.",
    why: "Dry brooms push settled soot and dust back into indoor breathing air.",
    whenToDo: "Midday cleaning",
    alternativeId: "household-wet-mop",
  });

  // --- EVENING ---
  if (profile.lifestyle.heating === "wood-or-coal") {
    evening.push({
      id: "e-heating-wood",
      action:
        "Avoid lighting wood or coal indoors; wear warm layers and use electric heating if available.",
      why: "Solid-fuel burning indoors causes dangerous carbon monoxide and smoke peaks.",
      whenToDo: "Evening chill",
      alternativeId: "heating-replace-wood-coal",
    });
  } else {
    evening.push({
      id: "e-seal-for-night",
      action:
        "Close windows and balcony doors before evening traffic and temperature drop.",
      why: "Pollution builds up rapidly after sunset as cooling air traps smoke near the ground.",
      whenToDo: "Around sunset (5 pm to 6 pm)",
      alternativeId: "household-seal-gaps",
    });
  }

  if (moderateOrWorse) {
    evening.push({
      id: "e-no-indoor-smoke",
      action:
        "Skip incense, dhoop, and mosquito coils tonight; use screens or electric repellents.",
      why: "When outdoor air is already poor, indoor smoke gets trapped inside.",
      whenToDo: "Evening",
      alternativeId: "household-avoid-incense-coils",
    });
  }

  // --- NIGHT ---
  if (profile.home.hasPurifier) {
    night.push({
      id: "n-purifier",
      action:
        "Close the main bedroom door and run your air purifier continuously overnight.",
      why: "Nighttime inversion often produces the highest 24-hour outdoor pollution.",
      whenToDo: "Bedtime through morning",
      alternativeId: "household-clean-bedroom",
    });
  } else {
    night.push({
      id: "n-clean-bedroom",
      action:
        "Keep bedroom doors and windows sealed at night; put a rolled towel or draught strip at bottom door gaps.",
      why: "Reducing overnight leaks helps protect sleep air quality, especially for vulnerable family members.",
      whenToDo: "Before sleep",
      alternativeId: "household-seal-gaps",
    });
  }

  if (risk.isSensitiveHousehold) {
    night.push({
      id: "n-sensitive-check",
      action:
        "Keep prescribed inhalers or reliever plans accessible and monitor sensitive household members for coughing or shortness of breath.",
      why:
        risk.whyThisAdvice[1] ??
        "Sensitive household members need extra caution on high-AQI nights.",
      whenToDo: "Overnight",
    });
  }

  const summary = `Your routine for ${risk.categoryLabel.toLowerCase()} air (AQI ${risk.aqi}): ${risk.headline}.`;

  return {
    summary,
    sections: {
      morning,
      daytime,
      evening,
      night,
    },
  };
}
