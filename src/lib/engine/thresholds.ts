import { AqiCategoryId } from "@/lib/engine/aqi";

/**
 * Base risk levels (0 to 5) corresponding to US AQI categories.
 */
export const BASE_RISK_LEVEL: Record<AqiCategoryId, 0 | 1 | 2 | 3 | 4 | 5> = {
  good: 0,
  moderate: 1,
  "unhealthy-for-sensitive-groups": 2,
  unhealthy: 3,
  "very-unhealthy": 4,
  hazardous: 5,
};

/**
 * AQI value at or above which households with vulnerable members
 * (infants, children, seniors, or respiratory/heart/pregnancy/allergy conditions)
 * shift one risk level more cautious (capped at 5).
 */
export const SENSITIVE_SHIFT_MIN_AQI = 101;

/**
 * Thresholds for outdoor window recommendations (US AQI).
 */
export const WINDOW_THRESHOLDS = {
  walkOrExercise: {
    standardMaxAqi: 150, // Up to "Unhealthy for Sensitive Groups"
    sensitiveMaxAqi: 100, // Up to "Moderate" for sensitive households
  },
  schoolRun: {
    standardMaxAqi: 200, // Above 200, advise keeping outdoor transit brief with mask
    sensitiveMaxAqi: 150,
  },
  airingHome: {
    standardMaxAqi: 100, // Only open windows when outdoor air is Moderate or Good
    sensitiveMaxAqi: 50, // For sensitive households, only when outdoor air is Good
  },
} as const;

/**
 * Maximum window duration (hours) when grouping contiguous acceptable hours
 * so recommendations point to the cleanest slice rather than the whole day.
 */
export const MAX_WINDOW_HOURS = 4;

/**
 * Threshold for showing urgent protective callout and indoor-only defaults.
 */
export const HIGH_RISK_AQI_THRESHOLD = 151;
