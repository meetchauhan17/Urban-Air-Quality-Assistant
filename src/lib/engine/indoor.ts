import { AirReading, Profile } from "@/lib/domain";
import { RiskAssessment } from "@/lib/engine/risk";
import { ActivityWindows, WindowActivity } from "@/lib/engine/windows";

export interface PurifierRoomInput {
  areaSqm: number;
  ceilingHeightM: number;
  aqi: number;
  hasPurifier?: boolean;
  existingCadrM3h?: number;
}

export interface PurifierSizingResult {
  volumeM3: number;
  targetAch: number;
  requiredCadrM3h: number;
  goodEnoughRange: [number, number];
  existingCadrM3h?: number;
  achievedAch?: number;
  isAdequate?: boolean;
  adequacySummary: string;
  targetReason: string;
  assumptions: string[];
  maintenanceNote: string;
}

/**
 * Target Air Changes per Hour (ACH) assumptions:
 * - Good/Moderate (AQI <= 100): 4 ACH is sufficient for routine particle control.
 * - Unhealthy for Sensitive Groups / Unhealthy (101-200): 5 ACH clears infiltrating smog effectively.
 * - Very Unhealthy / Hazardous (201+): 6 ACH helps cope with heavy outdoor particle infiltration.
 */
export function targetAchForAqi(aqi: number): { ach: number; reason: string } {
  if (aqi <= 100) {
    return {
      ach: 4,
      reason:
        "4 air changes per hour (ACH) is suitable for Good or Moderate outdoor air.",
    };
  }
  if (aqi <= 200) {
    return {
      ach: 5,
      reason:
        "5 air changes per hour (ACH) is targeted for Unhealthy air days.",
    };
  }
  return {
    ach: 6,
    reason:
      "6 air changes per hour (ACH) is targeted when outdoor smog reaches Very Unhealthy or Hazardous levels.",
  };
}

/**
 * Computes required purifier CADR (Clean Air Delivery Rate in m³/h) for a room.
 * Never recommends any brand or price.
 */
export function sizePurifier(room: PurifierRoomInput): PurifierSizingResult {
  const area = Math.max(5, Math.min(80, room.areaSqm));
  const height = Math.max(2, Math.min(4, room.ceilingHeightM));
  const volumeM3 = Math.round(area * height * 10) / 10;

  const { ach: targetAch, reason: targetReason } = targetAchForAqi(room.aqi);
  const requiredCadrM3h = Math.round(volumeM3 * targetAch);
  const goodEnoughRange: [number, number] = [
    Math.round(requiredCadrM3h * 0.9),
    Math.round(requiredCadrM3h * 1.15),
  ];

  let achievedAch: number | undefined;
  let isAdequate: boolean | undefined;
  let adequacySummary =
    "Look for a true HEPA purifier with a smoke/particle CADR within the recommended range.";

  if (room.existingCadrM3h !== undefined && room.existingCadrM3h > 0) {
    achievedAch = Math.round((room.existingCadrM3h / volumeM3) * 10) / 10;
    isAdequate = room.existingCadrM3h >= requiredCadrM3h;
    adequacySummary = isAdequate
      ? `Your existing purifier (${room.existingCadrM3h} m³/h) delivers about ${achievedAch} ACH in this room, which meets the ${targetAch} ACH target.`
      : `Your existing purifier (${room.existingCadrM3h} m³/h) delivers about ${achievedAch} ACH in this room, below the ${targetAch} ACH target (${requiredCadrM3h} m³/h). Keep doors closed, run it on high when noise allows, or move it to a smaller sleeping room.`;
  }

  return {
    volumeM3,
    targetAch,
    requiredCadrM3h,
    goodEnoughRange,
    existingCadrM3h: room.existingCadrM3h,
    achievedAch,
    isAdequate,
    adequacySummary,
    targetReason,
    assumptions: [
      `Room volume = ${area} sqm × ${height} m ceiling height = ${volumeM3} m³.`,
      `Required CADR = room volume × ${targetAch} ACH = ${requiredCadrM3h} m³/h.`,
      "Assumes doors and windows in that room stay closed while the purifier runs.",
    ],
    maintenanceNote:
      "A manufacturer's CADR rating measures particle filtration on the highest fan setting; keep intake grilles unobstructed and replace filters on the schedule in the manual.",
  };
}

export type HackCostGroup = "free" | "low" | "higher";
export type HackImpactTag = "high impact" | "medium" | "small";

export interface IndoorHack {
  id: string;
  room: string;
  title: string;
  action: string;
  why: string;
  effort: "low" | "medium";
  costGroup: HackCostGroup;
  impact: HackImpactTag;
  safetyNote?: string;
}

const COST_RANK: Record<HackCostGroup, number> = {
  free: 0,
  low: 1,
  higher: 2,
};

const IMPACT_RANK: Record<HackImpactTag, number> = {
  "high impact": 0,
  medium: 1,
  small: 2,
};

/**
 * Generates prioritised room-by-room indoor air actions.
 * For low budgets, strictly places free and low-cost actions first.
 */
export function indoorHacks(
  profile: Profile,
  reading: Pick<AirReading, "aqi">,
  risk: RiskAssessment,
  windows?: Record<WindowActivity, ActivityWindows>,
): IndoorHack[] {
  const hacks: IndoorHack[] = [];
  const airWindow = windows?.["airing-the-home"]?.windows[0];

  // 1. Ventilation timing (free, high impact)
  hacks.push({
    id: "hack-ventilation-timing",
    room: "Whole home",
    title: "Time window opening to cleaner outdoor hours",
    action: airWindow
      ? `Keep windows closed during smog peaks and air the home briefly around ${airWindow.startTime.slice(
          11,
          16,
        )}–${airWindow.endTime.slice(11, 16)} when AQI dips to ~${airWindow.averageAqi}.`
      : `Keep outer windows closed while outdoor AQI is ${reading.aqi}; only air rooms when outdoor AQI drops below your household threshold.`,
    why: "Opening windows during stagnant morning or night smog pulls fine particles indoors rapidly.",
    effort: "low",
    costGroup: "free",
    impact: "high impact",
  });

  // 2. Priority room for vulnerable members (free, high impact)
  if (risk.isSensitiveHousehold) {
    hacks.push({
      id: "hack-priority-room",
      room: "Main bedroom",
      title: "Prioritise the room where children or seniors sleep and rest",
      action:
        "Focus sealing and clean-air steps on the bedroom used by children, older adults, or anyone with asthma/heart/lung conditions.",
      why: "Protecting 8+ hours of sleep air gives the largest exposure relief in one room.",
      effort: "low",
      costGroup: "free",
      impact: "high impact",
    });
  }

  // 3. Avoid indoor smoke & unvented heaters (free, high impact)
  hacks.push({
    id: "hack-no-indoor-smoke",
    room: "Living room & bedrooms",
    title: "Eliminate indoor smoke sources and unvented heaters",
    action:
      "Do not burn incense sticks, dhoop, mosquito coils, wood, coal, or tobacco indoors, and avoid aerosol sprays.",
    why: "Indoor smoke gets trapped when winter windows stay closed, spiking PM2.5 higher than outdoor smog.",
    effort: "low",
    costGroup: "free",
    impact: "high impact",
    safetyNote:
      "Unvented gas, kerosene, wood, or coal heaters indoors are hazardous due to carbon monoxide and fine-particle smoke.",
  });

  // 4. Kitchen exhaust / low-smoke cooking (free, high impact)
  hacks.push({
    id: "hack-kitchen-exhaust",
    room: "Kitchen",
    title: "Clear cooking fumes at the source",
    action: profile.home.hasExhaustFanInKitchen
      ? "Run the kitchen exhaust fan while cooking and for 10–15 minutes afterward; cover pots with lids."
      : "Cover pots with lids, avoid deep-frying or heavy smoky tempering on high-AQI days, and crack a kitchen window briefly during cooking.",
    why: "Cooking oil aerosols and gas flames create sharp indoor PM2.5 and NO2 peaks.",
    effort: "low",
    costGroup: "free",
    impact: "high impact",
  });

  // 5. Wet-mop and bedding (free, medium)
  hacks.push({
    id: "hack-wet-mop",
    room: "Floors & bedding",
    title: "Wet-mop floors and wash bedding regularly",
    action:
      "Mop with a damp cloth instead of dry sweeping, wipe shoe mats at the door, and wash pillowcases weekly.",
    why: "Dry brooms kick settled soot and dust back into the air where people breathe it.",
    effort: "low",
    costGroup: "free",
    impact: "medium",
  });

  // 6. Seal door & window gaps (low cost, high impact)
  hacks.push({
    id: "hack-draught-strips",
    room: profile.home.windowsFacingRoad ? "Road-facing rooms" : "Bedrooms",
    title: "Seal door and window gaps with draught strips",
    action:
      "Stick foam or rubber weather-stripping along loose window sashes and fit a door sweep or rolled towel under bedroom doors.",
    why: profile.home.windowsFacingRoad
      ? "Your windows face a road, where leaks pull in vehicle exhaust and fine dust."
      : "Reduces outdoor smog creeping indoors overnight.",
    effort: "low",
    costGroup: "low",
    impact: "high impact",
  });

  // 7. DIY box-fan filter option for low/medium budget (low cost, medium)
  if (profile.lifestyle.budget === "low" || !profile.home.hasPurifier) {
    hacks.push({
      id: "hack-diy-box-fan",
      room: "Clean room",
      title: "Low-cost DIY box-fan MERV-13 filter (supervised use only)",
      action:
        "If a commercial HEPA unit is out of budget, taping a MERV-13 furnace filter cleanly to the intake side of a modern certified box fan can filter particles in a closed room.",
      why: "Provides lower-cost particle filtration when commercial purifiers are unaffordable.",
      effort: "medium",
      costGroup: "low",
      impact: "medium",
      safetyNote:
        "Safety note: use only a modern fuse-protected fan in good condition, never leave it running unattended or while sleeping unsupervised, and follow a reputable guide (e.g. US EPA / academic Corsi-Rosenthal instructions).",
    });
  }

  // 8. Commercial HEPA purifier (higher cost if not owned; free to run if already owned!)
  if (profile.home.hasPurifier) {
    hacks.push({
      id: "hack-run-purifier-clean-room",
      room: "Clean room (bedroom)",
      title: "Run your HEPA purifier in one closed clean room",
      action:
        "Keep the bedroom door and windows shut and run your purifier continuously on a quiet medium/high setting; keep filters clean.",
      why: "Purifiers lose most of their effectiveness when interior doors or outside windows stay open.",
      effort: "low",
      costGroup: "free",
      impact: "high impact",
    });
  } else if (profile.lifestyle.budget !== "low") {
    hacks.push({
      id: "hack-hepa-purifier",
      room: "Clean room (bedroom)",
      title: "Use an adequately sized true-HEPA purifier in one closed room",
      action:
        "Match the purifier's particle CADR to your bedroom volume (see calculator above) and run it with the door closed.",
      why: "Consistently lowers indoor PM2.5 by trapping fine particles that seep through closed windows.",
      effort: "low",
      costGroup: "higher",
      impact: "high impact",
    });
  }

  // Sort: for low budget, free -> low -> higher strictly; otherwise impact then cost
  return hacks.sort((a, b) => {
    if (profile.lifestyle.budget === "low") {
      const cDiff = COST_RANK[a.costGroup] - COST_RANK[b.costGroup];
      if (cDiff !== 0) return cDiff;
      return IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact];
    }
    const cDiff = COST_RANK[a.costGroup] - COST_RANK[b.costGroup];
    if (cDiff !== 0) return cDiff;
    return IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact];
  });
}

export interface MythFactItem {
  id: string;
  myth: string;
  fact: string;
  explanation: string;
  sourceNote: string;
}

/**
 * 8 evidence-grounded myths vs facts for the /learn page.
 */
export const MYTHS_AND_FACTS: readonly MythFactItem[] = [
  {
    id: "mf-plants",
    myth: "A few houseplants will clean the smog in my bedroom.",
    fact: "Houseplants do not clean indoor room air meaningfully at home scale.",
    explanation:
      "Chamber studies that showed plants removing gases used sealed boxes and far more plants per square metre than a real home. You would need hundreds of plants in one room to match a single basic air purifier, and plants do not filter fine PM2.5 particles.",
    sourceNote: "General scientific consensus (indoor air engineering studies)",
  },
  {
    id: "mf-cloth-masks",
    myth: "Any cloth mask, handkerchief, or loose surgical mask protects against winter smog.",
    fact: "Cloth and loose surgical masks block very little fine particulate matter (PM2.5).",
    explanation:
      "PM2.5 particles are smaller than 2.5 micrometres and pass through woven cloth or around the gaps of loose surgical masks. A well-fitted N95/FFP2 respirator sealed around the nose and cheeks is needed to meaningfully filter PM2.5.",
    sourceNote: "General public health & occupational respirator consensus",
  },
  {
    id: "mf-ventilation",
    myth: "Keeping windows open 24/7 is always healthier indoors.",
    fact: "Opening windows helps only when outdoor air is cleaner than indoor air.",
    explanation:
      "When indoor smoke is created (such as cooking), brief ventilation clears it; but when outdoor AQI is high (above 100–150), keeping windows wide open brings heavy smog inside. Time brief airing to the cleanest afternoon hours.",
    sourceNote: "General indoor air quality consensus",
  },
  {
    id: "mf-clear-sky",
    myth: "If the sky looks clear and sunny, the air must be clean.",
    fact: "AQI can be unhealthy even when the sky looks clear.",
    explanation:
      "Fine PM2.5 and ground-level ozone are often invisible at moderate-to-unhealthy concentrations, especially in afternoon sunlight or before humidity turns haze into visible fog.",
    sourceNote: "General air quality monitoring consensus",
  },
  {
    id: "mf-incense-coils",
    myth: "Mosquito coils and incense only smell strong—they don't add real pollution.",
    fact: "Burning coils, incense, or dhoop indoors produces dense fine-particle smoke.",
    explanation:
      "Smouldering coils and incense release high concentrations of PM2.5 and irritants into closed winter rooms, often matching or exceeding outdoor traffic levels inside a bedroom.",
    sourceNote: "General scientific consensus",
  },
  {
    id: "mf-open-doors-purifier",
    myth: "One small air purifier in the hallway will clean the entire house with doors open.",
    fact: "Air purifiers work best inside one closed room sized to their CADR.",
    explanation:
      "Clean air mixes rapidly with dirty air from open hallways and leaky windows. Shutting one bedroom door lets the purifier achieve 4–6 air changes per hour where you sleep.",
    sourceNote: "General engineering consensus (CADR / ACH sizing)",
  },
  {
    id: "mf-water-spraying",
    myth: "Spraying water or running a desert cooler indoors removes PM2.5.",
    fact: "Water mist settles coarse dust briefly but does not remove fine PM2.5 effectively indoors.",
    explanation:
      "Coarse dust droplets fall with water, but microscopic PM2.5 particles stay suspended, and adding excessive dampness indoors can encourage mould growth.",
    sourceNote: "General scientific consensus",
  },
  {
    id: "mf-trees-quick-fix",
    myth: "Planting a row of trees outside will immediately clear winter smog.",
    fact: "Trees help locally with shade and coarse dust over time, but are not a quick fix for winter smog.",
    explanation:
      "Urban winter smog is driven by regional emissions trapped under cold temperature inversions. Protecting trees helps long-term urban comfort, while cutting tailpipe exhaust, waste burning, and solid fuels drives real air improvements.",
    sourceNote: "General atmospheric science consensus",
  },
] as const;
