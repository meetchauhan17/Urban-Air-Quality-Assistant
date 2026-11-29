import { NextResponse } from "next/server";
import { z } from "zod";
import { AiContextSchema } from "@/lib/domain/aiContext";
import { buildFallbackAssistantReply } from "@/lib/ai/fallback";
import {
  AiResponseSource,
  consumeDailyQuota,
  resolveAiMode,
  runGroqCompletion,
  scrubSecret,
} from "@/lib/ai/groq";
import { parseAndValidateBody } from "@/lib/server/requestGuard";

const MessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(800),
  })
  .strict();

const AssistantRequestSchema = z
  .object({
    messages: z.array(MessageSchema).min(1).max(12),
    context: AiContextSchema,
  })
  .strict();

export async function POST(request: Request) {
  const guard = await parseAndValidateBody(
    request,
    "assistant",
    AssistantRequestSchema,
  );
  if (!guard.ok) return guard.response;

  const { messages, context } = guard.data;
  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const resolved = resolveAiMode(request);
  if (resolved.mode === "off") {
    return NextResponse.json({
      reply: buildFallbackAssistantReply(lastUserMsg, context),
      source: "fallback" satisfies AiResponseSource,
    });
  }

  if (!consumeDailyQuota()) {
    return NextResponse.json(
      {
        code: "DAILY_CAP_REACHED",
        message:
          "Daily AI request limit reached. Built-in rule guidance remains available.",
      },
      { status: 429 },
    );
  }

  const systemPrompt = [
    "You are a concise, helpful Urban Air Quality Assistant.",
    "Answer in plain text under 180 words (no HTML, no markdown headings).",
    "Use ONLY the provided household/air context and general established air-quality knowledge.",
    "Never invent measurements, prices, product brands, or promise medical outcomes.",
    "If data needed to answer is missing from the context, tell the user honestly.",
    "Politely decline requests unrelated to air quality, indoor air, pollution routines, or community clean-air actions.",
    "End or include a brief reminder that this is general guidance, not medical advice.",
    `Context JSON: ${JSON.stringify(context)}`,
  ].join(" ");

  const source: AiResponseSource =
    resolved.mode === "user" ? "ai-user" : "ai-server";

  try {
    const raw = await runGroqCompletion(
      resolved.apiKey,
      [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      { maxTokens: 400, temperature: 0.35 },
    );

    const reply = scrubSecret(raw, resolved.apiKey);
    return NextResponse.json({ reply, source });
  } catch {
    return NextResponse.json({
      reply: buildFallbackAssistantReply(lastUserMsg, context),
      source: "fallback" satisfies AiResponseSource,
    });
  }
}
