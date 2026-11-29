import { CommuteMode } from "@/lib/domain";

export interface EmissionFactor {
  value: number;
  low: number;
  high: number;
  unit: string;
  indicative: boolean;
  source: string;
}

/**
 * Published transport emission factors in kg CO2e per passenger-km.
 * Ranges reflect differences between UK DESNZ/DEFRA (2024/2025) averages
 * and Indian urban fleet/occupancy benchmarks (India GHG Program / CEEW / Shakti).
 */
export const COMMUTE_EMISSION_FACTORS: Record<CommuteMode, EmissionFactor> = {
  car: {
    // UK DESNZ 2024/2025 average passenger car ~0.111-0.139 kg CO2e/pkm (1.5 occupancy);
    // India urban private car studies ~0.08-0.15 kg CO2e/pkm.
    value: 0.12,
    low: 0.08,
    high: 0.15,
    unit: "kg CO2e/passenger-km",
    indicative: false,
    source:
      "UK DESNZ GHG Conversion Factors (2024/2025) & India GHG Program benchmarks",
  },
  "two-wheeler": {
    // India 100-150cc two-wheeler studies ~0.035-0.050 kg CO2e/pkm (1.2 occupancy);
    // UK DESNZ small motorbike <=50cc ~0.083 kg CO2e/pkm.
    value: 0.05,
    low: 0.035,
    high: 0.083,
    unit: "kg CO2e/passenger-km",
    indicative: true,
    source:
      "India two-wheeler studies (Shakti/TERI) & UK DESNZ small motorbike (2024/2025)",
  },
  bus: {
    // India public bus high occupancy ~0.02-0.04 kg CO2e/pkm;
    // UK DESNZ average local bus ~0.104 kg CO2e/pkm.
    value: 0.04,
    low: 0.02,
    high: 0.104,
    unit: "kg CO2e/passenger-km",
    indicative: true,
    source:
      "CEEW/WRI India public bus estimates & UK DESNZ local bus (2024/2025)",
  },
  metro: {
    // India MRTS ~0.005-0.015 kg CO2e/pkm (varies with regional grid);
    // UK DESNZ Underground/Metro ~0.027-0.031 kg CO2e/pkm.
    value: 0.02,
    low: 0.008,
    high: 0.031,
    unit: "kg CO2e/passenger-km",
    indicative: true,
    source:
      "India MRTS grid-mix range & UK DESNZ metro/rail factors (2024/2025)",
  },
  walk: {
    // Zero tailpipe or grid combustion emissions.
    value: 0,
    low: 0,
    high: 0,
    unit: "kg CO2e/passenger-km",
    indicative: false,
    source: "Direct zero-tailpipe factor",
  },
  cycle: {
    // Zero tailpipe or grid combustion emissions.
    value: 0,
    low: 0,
    high: 0,
    unit: "kg CO2e/passenger-km",
    indicative: false,
    source: "Direct zero-tailpipe factor",
  },
  "work-from-home": {
    // No daily commute travel.
    value: 0,
    low: 0,
    high: 0,
    unit: "kg CO2e/passenger-km",
    indicative: false,
    source: "Zero commute distance",
  },
};

/**
 * Assumed commuting days per year (~5 days/week for 48 working weeks).
 */
export const ASSUMED_WORKING_DAYS_PER_YEAR = 240;

/**
 * Passenger car idling fuel burn & CO2e estimate.
 * Source: US DOE / Argonne National Laboratory & Natural Resources Canada idling guides
 * (~0.6 to 1.5 L petrol/hour => ~1.4 to 3.5 kg CO2e/hour, ~0.023 to 0.058 kg CO2e/min).
 */
export const IDLING_FACTOR_PER_MIN: EmissionFactor = {
  value: 0.038,
  low: 0.023,
  high: 0.058,
  unit: "kg CO2e/minute",
  indicative: true,
  source:
    "US DOE / Natural Resources Canada passenger vehicle idling estimates (rough estimate)",
};

/**
 * Indicative yearly household CO2e difference when replacing non-renewable solid biomass
 * cooking with LPG or electric induction (annual household fuel energy equivalence).
 * Source: Rough indicative range; primary benefit of moving away from biomass is indoor PM2.5 reduction (WHO IAQ guidelines, 2014/2021).
 */
export const BIOMASS_TO_CLEAN_COOKING_ANNUAL: EmissionFactor = {
  value: 300,
  low: 150,
  high: 500,
  unit: "kg CO2e/year",
  indicative: true,
  source:
    "Indicative household cooking transition range; indoor PM2.5 reduction is the largest impact (WHO)",
};

/**
 * Indicative annual CO2e avoided per household by stopping open waste/leaf burning (~1–3 kg dry waste/week).
 * Marked indicative because composition and moisture vary widely.
 */
export const STOP_OPEN_BURNING_ANNUAL: EmissionFactor = {
  value: 140,
  low: 70,
  high: 240,
  unit: "kg CO2e/year",
  indicative: true,
  source:
    "Rough estimate for avoiding 1–3 kg/week of garden/household waste burning",
};

/**
 * Exposure model parameters (transparent assumptions, marked indicative).
 */
export const EXPOSURE_MODEL = {
  // Ratio of indoor PM2.5 to outdoor PM2.5 in a closed-window urban apartment without a purifier
  closedWindowIoRatio: { value: 0.65, low: 0.55, high: 0.75 },
  // Ratio when running an adequately sized HEPA purifier in a closed room
  purifierIoRatio: { value: 0.28, low: 0.2, high: 0.38 },
  // Real-world filtration reduction of a well-fitted N95/FFP2 outdoors (accounting for fit vs 95% lab rating)
  fittedN95Reduction: { value: 0.78, low: 0.65, high: 0.88 },
  // Typical reduction when moving outdoor activity from morning/evening peak to afternoon window
  afternoonWindowReduction: { value: 0.3, low: 0.2, high: 0.4 },
  source:
    "Published indoor/outdoor PM2.5 infiltration ranges and real-world respirator fit-factor studies (rough estimates)",
} as const;
