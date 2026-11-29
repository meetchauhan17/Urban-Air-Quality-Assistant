import "server-only";
import Groq from "groq-sdk";

export type ResolvedAiMode =
  | { mode: "server"; apiKey: string }
  | { mode: "user"; apiKey: string }
  | { mode: "off" };

export type AiResponseSource = "ai-server" | "ai-user" | "fallback";

const GROQ_MODEL = "llama-3.3-70b-versatile";
const GROQ_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;

// Daily request counter (in-memory, UTC day)
let dailyCounter = {
  day: new Date().toISOString().slice(0, 10),
  count: 0,
};

export function resetDailyCapForTest() {
  dailyCounter = {
    day: new Date().toISOString().slice(0, 10),
    count: 0,
  };
}

function getDailyCap(): number {
  const raw = process.env.AI_DAILY_CAP;
  const parsed = raw ? Number(raw) : 500;
  if (!Number.isFinite(parsed) || parsed < 1) return 500;
  return Math.floor(parsed);
}

export function consumeDailyQuota(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.day !== today) {
    dailyCounter = { day: today, count: 0 };
  }
  const cap = getDailyCap();
  if (dailyCounter.count >= cap) {
    return false;
  }
  dailyCounter.count += 1;
  return true;
}

/**
 * Checks whether a user-supplied Groq key has a plausible format without logging it.
 */
export function isPlausibleUserKey(raw: string | null): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.length < 20 || trimmed.length > 200) return false;
  return /^[A-Za-z0-9_-]+$/.test(trimmed);
}

/**
 * Returns true if a non-placeholder server-side GROQ_API_KEY is configured.
 */
export function hasServerGroqKey(): boolean {
  const serverKey = process.env.GROQ_API_KEY?.trim();
  return (
    Boolean(serverKey) &&
    serverKey !== "your_key_here" &&
    serverKey!.length >= 10
  );
}

/**
 * Resolves AI execution mode.
 * User key takes priority only if provided in x-user-groq-key.
 */
export function resolveAiMode(request: Request): ResolvedAiMode {
  const userHeader = request.headers.get("x-user-groq-key");
  if (isPlausibleUserKey(userHeader)) {
    return { mode: "user", apiKey: userHeader.trim() };
  }

  if (hasServerGroqKey()) {
    return { mode: "server", apiKey: process.env.GROQ_API_KEY!.trim() };
  }

  return { mode: "off" };
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

function isRetryableStatus(err: unknown): boolean {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = Number((err as { status: unknown }).status);
    return status === 429 || (status >= 500 && status < 600);
  }
  return false;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a Groq chat completion with 15s timeout and up to 2 retries on 429/5xx.
 * Never logs or exposes the API key.
 */
export async function runGroqCompletion(
  apiKey: string,
  messages: ChatTurn[],
  options: {
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  } = {},
): Promise<string> {
  const client = new Groq({
    apiKey,
    timeout: GROQ_TIMEOUT_MS,
  });

  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: GROQ_MODEL,
        messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 900,
        ...(options.jsonMode
          ? { response_format: { type: "json_object" } }
          : {}),
      });
      const text = completion.choices?.[0]?.message?.content;
      if (typeof text !== "string" || text.trim().length === 0) {
        throw new Error("Empty model response");
      }
      return text.trim();
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryableStatus(err)) {
        await sleep(300 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

/**
 * Strips any accidental occurrence of the API key from outgoing text.
 */
export function scrubSecret(text: string, secret?: string): string {
  const keyPattern = new RegExp("gsk" + "_[A-Za-z0-9_-]{10,}", "g");
  let out = text.replace(keyPattern, "[redacted]");
  if (secret && secret.length >= 10) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
