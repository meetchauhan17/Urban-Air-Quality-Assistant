import { NextResponse } from "next/server";
import { z } from "zod";
import { ALTERNATIVES_CATALOG } from "@/lib/data/alternatives";
import { AiContextSchema } from "@/lib/domain/aiContext";
import { buildFallbackNotice } from "@/lib/ai/fallback";
import {
  AiResponseSource,
  consumeDailyQuota,
  resolveAiMode,
  runGroqCompletion,
  scrubSecret,
} from "@/lib/ai/groq";
import { parseAndValidateBody } from "@/lib/server/requestGuard";

const VALID_CATALOG_IDS = new Set(ALTERNATIVES_CATALOG.map((a) => a.id));

const NoticeRequestSchema = z
  .object({
    audience: z.enum(["neighbours", "school", "workplace", "rwa"]),
    tone: z.enum(["friendly", "formal"]),
    actions: z
      .array(
        z.string().refine((id) => VALID_CATALOG_IDS.has(id), {
          message: "Action must be a valid catalog ID",
        }),
      )
      .max(6),
    context: AiContextSchema,
  })
  .strict();

export async function POST(request: Request) {
  const guard = await parseAndValidateBody(
    request,
    "notice",
    NoticeRequestSchema,
  );
  if (!guard.ok) return guard.response;

  const { audience, tone, actions, context } = guard.data;
  const fallbackNotice = buildFallbackNotice(audience, tone, actions, context);
  const resolved = resolveAiMode(request);

  if (resolved.mode === "off") {
    return NextResponse.json({
      notice: fallbackNotice,
      source: "fallback" satisfies AiResponseSource,
    });
  }

  if (!consumeDailyQuota()) {
    return NextResponse.json(
      {
        code: "DAILY_CAP_REACHED",
        message:
          "Daily AI request limit reached. Built-in template notice remains available.",
      },
      { status: 429 },
    );
  }

  const selectedActions = actions
    .map((id) => ALTERNATIVES_CATALOG.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .map((a) => `${a.title}: ${a.description}`);

  const systemPrompt = [
    "Write a short, plain-text community air-quality notice ready to paste into WhatsApp, email, or a noticeboard.",
    "No HTML, no markdown formatting characters like ** or #.",
    "Keep it under 180 words. Do not invent phone numbers, URLs, statistics, or medical claims.",
    "Include a short '(General guidance only, not medical advice.)' footer.",
  ].join(" ");

  const userPrompt = [
    `Audience: ${audience}`,
    `Tone: ${tone}`,
    `Location: ${context.location.label}, Current AQI: ${context.air.aqi} (${context.risk.categoryLabel})`,
    `Actions to encourage:\n${
      selectedActions.length > 0
        ? selectedActions.map((s) => `- ${s}`).join("\n")
        : "- Avoid idling engines and open waste burning"
    }`,
  ].join("\n");

  const source: AiResponseSource =
    resolved.mode === "user" ? "ai-user" : "ai-server";

  try {
    const raw = await runGroqCompletion(
      resolved.apiKey,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { maxTokens: 450, temperature: 0.4 },
    );

    const notice = scrubSecret(raw, resolved.apiKey);
    return NextResponse.json({ notice, source });
  } catch {
    return NextResponse.json({
      notice: fallbackNotice,
      source: "fallback" satisfies AiResponseSource,
    });
  }
}
