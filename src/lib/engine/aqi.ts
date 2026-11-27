export type AqiCategoryId =
  | "good"
  | "moderate"
  | "unhealthy-for-sensitive-groups"
  | "unhealthy"
  | "very-unhealthy"
  | "hazardous";

export interface AqiCategoryInfo {
  id: AqiCategoryId;
  label: string;
  shortMeaning: string;
  rank: 0 | 1 | 2 | 3 | 4 | 5;
  minAqi: number;
  maxAqi: number | null;
}

export const AQI_CATEGORIES: readonly AqiCategoryInfo[] = [
  {
    id: "good",
    label: "Good",
    shortMeaning: "Air quality is satisfactory and poses little or no risk.",
    rank: 0,
    minAqi: 0,
    maxAqi: 50,
  },
  {
    id: "moderate",
    label: "Moderate",
    shortMeaning:
      "Air quality is acceptable; a small number of unusually sensitive people may notice mild symptoms.",
    rank: 1,
    minAqi: 51,
    maxAqi: 100,
  },
  {
    id: "unhealthy-for-sensitive-groups",
    label: "Unhealthy for Sensitive Groups",
    shortMeaning:
      "Children, older adults, pregnant people, and anyone with asthma, lung, or heart conditions may experience effects.",
    rank: 2,
    minAqi: 101,
    maxAqi: 150,
  },
  {
    id: "unhealthy",
    label: "Unhealthy",
    shortMeaning:
      "Everyone may begin to experience health effects; sensitive groups may experience more serious effects.",
    rank: 3,
    minAqi: 151,
    maxAqi: 200,
  },
  {
    id: "very-unhealthy",
    label: "Very Unhealthy",
    shortMeaning:
      "Health alert: the risk of respiratory and heart effects is increased for everyone.",
    rank: 4,
    minAqi: 201,
    maxAqi: 300,
  },
  {
    id: "hazardous",
    label: "Hazardous",
    shortMeaning:
      "Health warning of emergency conditions: everyone is likely to be affected.",
    rank: 5,
    minAqi: 301,
    maxAqi: null,
  },
] as const;

export function clampAqi(aqi: number): number {
  if (!Number.isFinite(aqi) || aqi < 0) return 0;
  return Math.round(aqi);
}

/**
 * Maps a numeric US AQI value to its category metadata.
 * Negative values are clamped to 0.
 */
export function categoryForAqi(aqi: number): AqiCategoryInfo {
  const value = clampAqi(aqi);
  if (value <= 50) return AQI_CATEGORIES[0];
  if (value <= 100) return AQI_CATEGORIES[1];
  if (value <= 150) return AQI_CATEGORIES[2];
  if (value <= 200) return AQI_CATEGORIES[3];
  if (value <= 300) return AQI_CATEGORIES[4];
  return AQI_CATEGORIES[5];
}
