import { AirReading, Household } from "@/lib/domain";
import { categoryForAqi, clampAqi } from "@/lib/engine/aqi";
import {
  BASE_RISK_LEVEL,
  SENSITIVE_SHIFT_MIN_AQI,
} from "@/lib/engine/thresholds";

export type RiskLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface RiskAssessment {
  level: RiskLevel;
  aqi: number;
  categoryLabel: string;
  isSensitiveHousehold: boolean;
  hasChildren: boolean;
  headline: string;
  outdoorGuidance: string;
  maskGuidance: string;
  schoolGuidance?: string;
  exerciseGuidance: string;
  whyThisAdvice: string[];
  seekCareNote: string;
}

export const SEEK_CARE_NOTE =
  "If anyone has trouble breathing, chest pain, wheezing, or severe symptoms, seek medical care. This is general guidance, not medical advice.";

const ROLE_LABELS: Record<string, string> = {
  infant: "an infant",
  child: "a child",
  teen: "a teenager",
  adult: "an adult",
  senior: "an older adult",
};

const CONDITION_LABELS: Record<string, string> = {
  asthma: "asthma",
  copd: "COPD",
  heart: "a heart condition",
  pregnancy: "pregnancy",
  allergy: "respiratory allergies",
};

function describeSensitiveTriggers(household: Household): {
  isSensitive: boolean;
  hasChildren: boolean;
  reasons: string[];
} {
  const vulnerableRoles = new Set<string>();
  const conditionSet = new Set<string>();
  let hasChildren = false;

  for (const m of household.members) {
    if (m.role === "infant" || m.role === "child" || m.role === "teen") {
      hasChildren = true;
    }
    if (m.role === "infant" || m.role === "child" || m.role === "senior") {
      vulnerableRoles.add(ROLE_LABELS[m.role]);
    }
    for (const c of m.conditions) {
      conditionSet.add(CONDITION_LABELS[c]);
    }
  }

  const reasons: string[] = [];
  if (vulnerableRoles.size > 0) {
    reasons.push(Array.from(vulnerableRoles).join(" and "));
  }
  if (conditionSet.size > 0) {
    reasons.push(`someone with ${Array.from(conditionSet).join(", ")}`);
  }

  return {
    isSensitive: vulnerableRoles.size > 0 || conditionSet.size > 0,
    hasChildren,
    reasons,
  };
}

const HEADLINES: Record<RiskLevel, string> = {
  0: "Air is good for normal outdoor plans today",
  1: "Air is moderate; most people can continue normal routines",
  2: "Sensitive groups should limit long or intense outdoor time",
  3: "Reduce outdoor time and wear a fitted mask if going out",
  4: "Avoid outdoor exercise and stay indoors where possible",
  5: "Severe pollution alert: stay indoors with cleaner air",
};

const OUTDOOR_GUIDANCE: Record<RiskLevel, string> = {
  0: "Normal outdoor activity is fine.",
  1: "Normal outdoor activity for most people; watch for mild irritation if sensitive.",
  2: "Reduce long or intense outdoor activity, especially near busy roads.",
  3: "Move long activities indoors and keep essential outdoor trips short.",
  4: "Avoid outdoor exertion and stay indoors where possible.",
  5: "Stay indoors as much as possible and keep windows closed.",
};

const MASK_GUIDANCE: Record<RiskLevel, string> = {
  0: "Not needed.",
  1: "Not needed for most people; sensitive individuals may carry one near heavy traffic.",
  2: "Consider a well-fitted N95/FFP2 mask for longer outdoor exposure or heavy traffic.",
  3: "Wear a well-fitted N95/FFP2 mask outdoors; cloth and surgical masks do not filter fine particles well.",
  4: "Wear a well-fitted N95/FFP2 mask for any necessary trip outdoors; cloth and surgical masks are not enough.",
  5: "Wear a well-fitted N95/FFP2 mask whenever stepping outside; avoid leaks around the nose and cheeks.",
};

const EXERCISE_GUIDANCE: Record<RiskLevel, string> = {
  0: "Outdoor walking, running, and play are fine.",
  1: "Outdoor exercise is fine; pause if unusually sensitive people feel discomfort.",
  2: "Choose lighter outdoor walks during cleaner afternoon hours, or move vigorous workouts indoors.",
  3: "Move exercise indoors today; avoid jogging or cycling beside traffic.",
  4: "Do not exercise outdoors; choose gentle indoor stretching or home routines.",
  5: "Skip outdoor workouts completely and keep indoor exertion light.",
};

function getSchoolGuidance(level: RiskLevel): string {
  if (level <= 1) {
    return "Normal school travel and outdoor play.";
  }
  if (level === 2) {
    return "Keep school commute brisk, avoid waiting next to idling vehicles, and ask for lighter outdoor recess.";
  }
  if (level === 3) {
    return "Use a well-fitted child-sized N95/FFP2 mask if tolerated during the school commute and move outdoor games indoors.";
  }
  return "Keep children indoors during recess and sports; keep windows closed during the commute and use a fitted mask if stepping out.";
}

/**
 * Pure risk assessment engine combining current AQI with household vulnerability.
 */
export function assessRisk(
  reading: Pick<AirReading, "aqi">,
  household: Household
): RiskAssessment {
  const aqi = clampAqi(reading.aqi);
  const cat = categoryForAqi(aqi);
  const baseLevel = BASE_RISK_LEVEL[cat.id];
  const { isSensitive, hasChildren, reasons } =
    describeSensitiveTriggers(household);

  const shifted =
    isSensitive && aqi >= SENSITIVE_SHIFT_MIN_AQI
      ? (Math.min(5, baseLevel + 1) as RiskLevel)
      : baseLevel;

  const whyThisAdvice: string[] = [
    `Current US AQI is ${aqi} (${cat.label}).`,
  ];

  if (isSensitive && aqi >= SENSITIVE_SHIFT_MIN_AQI) {
    whyThisAdvice.push(
      `Your household includes ${reasons.join(" and ")}, so guidance is one step more cautious.`
    );
  } else if (isSensitive) {
    whyThisAdvice.push(
      `Your household includes ${reasons.join(" and ")}; check again if AQI rises above 100.`
    );
  } else {
    whyThisAdvice.push(
      "Guidance is calibrated for healthy adults based on your household profile."
    );
  }

  return {
    level: shifted,
    aqi,
    categoryLabel: cat.label,
    isSensitiveHousehold: isSensitive,
    hasChildren,
    headline: HEADLINES[shifted],
    outdoorGuidance: OUTDOOR_GUIDANCE[shifted],
    maskGuidance: MASK_GUIDANCE[shifted],
    schoolGuidance: hasChildren ? getSchoolGuidance(shifted) : undefined,
    exerciseGuidance: EXERCISE_GUIDANCE[shifted],
    whyThisAdvice,
    seekCareNote: SEEK_CARE_NOTE,
  };
}
