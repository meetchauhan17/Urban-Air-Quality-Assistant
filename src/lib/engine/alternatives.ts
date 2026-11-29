import { BudgetBand, Profile } from "@/lib/domain";
import {
  ALTERNATIVES_CATALOG,
  AlternativeItem,
  CostBand,
  EffortLevel,
} from "@/lib/data/alternatives";
import { RiskAssessment } from "@/lib/engine/risk";

export interface RecommendedAlternative extends AlternativeItem {
  score: number;
  whyForYou: string;
}

const EFFORT_PENALTY: Record<EffortLevel, number> = {
  low: 1,
  medium: 1.5,
  high: 2.3,
};

const COST_PENALTY: Record<CostBand, number> = {
  free: 1,
  low: 1.2,
  medium: 1.8,
  high: 2.6,
};

function allowedByBudget(cost: CostBand, budget: BudgetBand): boolean {
  if (budget === "low") return cost === "free" || cost === "low";
  if (budget === "medium")
    return cost === "free" || cost === "low" || cost === "medium";
  return true;
}

function buildWhyForYou(
  item: AlternativeItem,
  profile: Profile,
  risk: RiskAssessment,
): string {
  switch (item.area) {
    case "commute":
      return `Tailored to your ${profile.lifestyle.commuteKmOneWay} km ${profile.lifestyle.commuteMode} commute at ${risk.categoryLabel.toLowerCase()} air quality (AQI ${risk.aqi}).`;
    case "school-run":
      return `Relevant because your household has a school run and current risk is ${risk.level}/5.`;
    case "cooking":
      return `Matches your current cooking fuel (${profile.lifestyle.cookingFuel}) and helps keep indoor PM2.5 lower.`;
    case "heating":
      return `Relevant to your ${profile.lifestyle.heating} heating setup during winter smog.`;
    case "household":
      if (item.id === "household-indoor-exercise") {
        return `Matches your ${profile.lifestyle.outdoorExerciseHabit} outdoor exercise habit when AQI reaches ${risk.aqi}.`;
      }
      if (item.id === "household-clean-bedroom") {
        return profile.home.hasPurifier
          ? "Helps you get maximum benefit from your existing purifier."
          : `Fits your ${profile.lifestyle.budget} budget and creates a cleaner sleeping space.`;
      }
      return `Practical for your ${profile.home.type.replace("-", " ")} (${profile.home.roomsCount} rooms) under AQI ${risk.aqi}.`;
    case "waste":
      return `Cuts intense local smoke around your neighbourhood on stagnant winter days.`;
    case "community":
      return `Amplifies your impact by coordinating neighbours around shared smog sources.`;
  }
}

/**
 * Ranks applicable alternatives by (habit-matched impact) / (effort * cost),
 * filtering out options that conflict with the user's profile or budget.
 */
export function recommendAlternatives(
  profile: Profile,
  risk: RiskAssessment,
  limit = 8,
): RecommendedAlternative[] {
  const scored: RecommendedAlternative[] = [];

  for (const item of ALTERNATIVES_CATALOG) {
    if (!item.appliesWhen(profile)) continue;
    if (!allowedByBudget(item.costBand, profile.lifestyle.budget)) continue;

    // Boost relevance when risk is high or directly targets high-emission habits
    let habitBoost = 1;
    if (
      risk.level >= 3 &&
      (item.id === "household-indoor-exercise" ||
        item.id === "household-clean-bedroom" ||
        item.id === "household-seal-gaps")
    ) {
      habitBoost = 1.35;
    }
    if (
      profile.lifestyle.cookingFuel === "biomass" &&
      item.id === "cooking-biomass-to-lpg-induction"
    ) {
      habitBoost = 1.5;
    }
    if (
      profile.lifestyle.heating === "wood-or-coal" &&
      item.id === "heating-replace-wood-coal"
    ) {
      habitBoost = 1.5;
    }

    const denominator =
      EFFORT_PENALTY[item.effort] * COST_PENALTY[item.costBand];
    const score =
      Math.round(((item.baseImpact * habitBoost) / denominator) * 100) / 100;

    scored.push({
      ...item,
      score,
      whyForYou: buildWhyForYou(item, profile, risk),
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
