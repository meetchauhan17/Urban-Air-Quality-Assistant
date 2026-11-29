import "server-only";
import { z } from "zod";
import { AiContext } from "@/lib/domain/aiContext";
import { ALTERNATIVES_CATALOG } from "@/lib/data/alternatives";

export const AdviceItemSchema = z.object({
  title: z.string().min(1).max(160),
  action: z.string().min(1).max(400),
  why: z.string().min(1).max(300),
  impactNote: z.string().min(1).max(240),
  effort: z.enum(["low", "medium", "high"]),
});

export const AdviceResponseSchema = z.object({
  summary: z.string().min(1).max(500),
  items: z.array(AdviceItemSchema).min(1).max(6),
});

export type AdvicePayload = z.infer<typeof AdviceResponseSchema>;

export function buildFallbackAdvice(
  context: AiContext,
  focus: "routine" | "indoor" | "alternatives",
): AdvicePayload {
  if (focus === "indoor") {
    const items = context.engineSuggestions.indoorActions
      .slice(0, 5)
      .map((line, i) => {
        const [rawTitle, ...rest] = line.split(": ");
        return {
          title: rawTitle || `Indoor step ${i + 1}`,
          action: rest.join(": ") || line,
          why: `Outdoor AQI is ${context.air.aqi} (${context.risk.categoryLabel}).`,
          impactNote:
            i === 0
              ? `Recommended purifier CADR for your main room: ~${context.engineSuggestions.requiredCadrM3h} m³/h.`
              : "Lowers indoor fine particle buildup when windows stay closed.",
          effort: "low" as const,
        };
      });

    return {
      summary: `Built-in rules summary for ${context.location.label} at AQI ${context.air.aqi}: keep outdoor smog out, run exhaust/filtration in a closed room, and avoid indoor smoke. General guidance only, not medical advice.`,
      items:
        items.length > 0
          ? items
          : [
              {
                title: "Close windows during peaks",
                action: "Keep outer windows shut until outdoor AQI improves.",
                why: context.risk.outdoorGuidance,
                impactNote: "Reduces outdoor smoke infiltration.",
                effort: "low",
              },
            ],
    };
  }

  if (focus === "alternatives") {
    const items = context.engineSuggestions.alternativeTitles
      .slice(0, 6)
      .map((title) => ({
        title,
        action: `Start with this option this week based on your ${context.lifestyleSummary.budget} budget and ${context.lifestyleSummary.commuteMode} routine.`,
        why: `Tailored to your household (${context.householdSummary.totalMembers} members) and current AQI ${context.air.aqi}.`,
        impactNote: "Helps lower emissions or household exposure.",
        effort: "medium" as const,
      }));

    return {
      summary: `Built-in rules priorities for your ${context.lifestyleSummary.budget} budget and ${context.lifestyleSummary.commuteMode} routine. General guidance only, not medical advice.`,
      items:
        items.length > 0
          ? items
          : [
              {
                title: "Avoid open burning and indoor smoke",
                action: "Keep garden leaves and waste out of bonfires.",
                why: "Prevents acute smoke plumes in your neighbourhood.",
                impactNote: "Immediate local PM2.5 reduction.",
                effort: "low",
              },
            ],
    };
  }

  // focus === "routine"
  const items = context.engineSuggestions.routineActions
    .slice(0, 6)
    .map((action, idx) => ({
      title: `Daily step ${idx + 1}`,
      action,
      why: context.risk.headline,
      impactNote: context.forecastHighlights.bestWalkWindow
        ? `Best outdoor window: ${context.forecastHighlights.bestWalkWindow}.`
        : "Keep outdoor time brief when AQI stays elevated.",
      effort: "low" as const,
    }));

  return {
    summary: `Your routine for ${context.risk.categoryLabel.toLowerCase()} air (AQI ${context.air.aqi}) in ${context.location.label}: ${context.risk.headline}. General guidance only, not medical advice.`,
    items,
  };
}

export function buildFallbackAssistantReply(
  lastUserMessage: string,
  context: AiContext,
): string {
  const q = lastUserMessage.toLowerCase();

  if (
    q.includes("exercise") ||
    q.includes("walk") ||
    q.includes("run") ||
    q.includes("play")
  ) {
    const win = context.forecastHighlights.bestWalkWindow
      ? ` The lowest-AQI window today is around ${context.forecastHighlights.bestWalkWindow}.`
      : " No clearly low-AQI window is forecast today, so keep outdoor time short.";
    return `${context.risk.exerciseGuidance}${win} (Current AQI in ${context.location.label}: ${context.air.aqi}, ${context.risk.categoryLabel}.) This is general guidance, not medical advice.`;
  }

  if (
    q.includes("purifier") ||
    q.includes("cadr") ||
    q.includes("bedroom") ||
    q.includes("indoor")
  ) {
    const existing = context.homeSummary.hasPurifier
      ? `You already have a purifier${
          context.homeSummary.purifierCadrM3h
            ? ` (${context.homeSummary.purifierCadrM3h} m³/h)`
            : ""
        }; run it in one closed bedroom.`
      : "If a purifier fits your budget, run it in one closed bedroom; otherwise seal draughts, wet-mop, and avoid incense/coils.";
    return `For your ${context.homeSummary.mainRoomAreaSqm} sqm room (${context.homeSummary.ceilingHeightM} m ceiling), the estimated required CADR is about ${context.engineSuggestions.requiredCadrM3h} m³/h. ${existing} General guidance only, not medical advice.`;
  }

  if (q.includes("winter") || q.includes("worse") || q.includes("why")) {
    return `Winter smog often worsens because cold ground-level air gets trapped beneath warmer air above (a temperature inversion), slowing vertical mixing while calm winds hold traffic, heating, and open-burning smoke close to street level. General guidance only.`;
  }

  if (
    q.includes("best change") ||
    q.includes("single") ||
    q.includes("alternative")
  ) {
    const top = context.engineSuggestions.alternativeTitles[0];
    return top
      ? `Based on your profile, a strong practical step is: ${top}. Keep your highest-exposure hours (AQI ${context.air.aqi}) indoors with closed windows where possible. General guidance only.`
      : `Avoid indoor smoke, seal window gaps, and reduce solo driving or open burning where possible. General guidance only.`;
  }

  // Default: "what should I do today?"
  const topSteps = context.engineSuggestions.routineActions
    .slice(0, 3)
    .join(" ");
  return `In ${context.location.label}, AQI is ${context.air.aqi} (${context.risk.categoryLabel}). ${context.risk.headline}. ${context.risk.maskGuidance} Top steps: ${topSteps} General guidance only, not medical advice.`;
}

export function buildFallbackNotice(
  audience: "neighbours" | "school" | "workplace" | "rwa",
  tone: "friendly" | "formal",
  actionIds: string[],
  context: AiContext,
): string {
  const selectedTitles = actionIds
    .map((id) => ALTERNATIVES_CATALOG.find((a) => a.id === id)?.title)
    .filter((t): t is string => Boolean(t));

  const greetingMap = {
    neighbours:
      tone === "friendly" ? "Dear Neighbours," : "Notice to Residents,",
    school:
      tone === "friendly"
        ? "Dear Parents and School Community,"
        : "Advisory for Students, Parents, and Staff,",
    workplace:
      tone === "friendly" ? "Hi Team," : "Workplace Clean-Air Advisory,",
    rwa:
      tone === "friendly"
        ? "Dear Residents and RWA Members,"
        : "Resident Welfare Association Clean-Air Notice,",
  };

  const bulletList =
    selectedTitles.length > 0
      ? selectedTitles.map((t) => `- ${t}`).join("\n")
      : "- Keep vehicle engines switched off while waiting\n- Avoid burning leaves, waste, or wood outdoors";

  const closing =
    tone === "friendly"
      ? "Small steps together make our local air noticeably easier to breathe. Thank you for helping out!"
      : "Your cooperation helps reduce local emissions and exposure for children, older adults, and sensitive residents.";

  return [
    greetingMap[audience],
    "",
    `Air quality in ${context.location.label} is currently ${context.risk.categoryLabel} (AQI ${context.air.aqi}). To help protect our community and cut local smoke and exhaust, please join us in these practical steps:`,
    "",
    bulletList,
    "",
    closing,
    "",
    "(General guidance only, not medical advice.)",
  ].join("\n");
}
