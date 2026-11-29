import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { GET as getAiStatus } from "@/app/api/ai-status/route";
import { POST as postAdvice } from "@/app/api/advice/route";
import { POST as postAssistant } from "@/app/api/assistant/route";
import { POST as postNotice } from "@/app/api/notice/route";
import { buildContext } from "@/lib/engine/context";
import { assessRisk } from "@/lib/engine/risk";
import { findOutdoorWindows } from "@/lib/engine/windows";
import { buildScenarioAirData } from "@/lib/engine/scenarios";
import { resetDailyCapForTest } from "@/lib/ai/groq";
import { clearRateLimitsForTest } from "@/lib/server/rateLimit";
import { makeValidProfile } from "../fixtures";

const groqCreateMock = vi.fn();

vi.mock("groq-sdk", () => {
  return {
    default: class MockGroq {
      chat = {
        completions: {
          create: groqCreateMock,
        },
      };
    },
  };
});

function makeSampleContext() {
  const profile = makeValidProfile();
  const { reading, forecast } = buildScenarioAirData("severe-smog");
  const risk = assessRisk(reading, profile.household);
  const windows = findOutdoorWindows(forecast, risk);
  return buildContext(profile, reading, risk, windows, forecast);
}

describe("AI routes and security guards", () => {
  const originalKey = process.env.GROQ_API_KEY;
  const originalCap = process.env.AI_DAILY_CAP;

  beforeEach(() => {
    clearRateLimitsForTest();
    resetDailyCapForTest();
    groqCreateMock.mockReset();
    delete process.env.GROQ_API_KEY;
    delete process.env.AI_DAILY_CAP;
  });

  afterEach(() => {
    if (originalKey !== undefined) process.env.GROQ_API_KEY = originalKey;
    else delete process.env.GROQ_API_KEY;
    if (originalCap !== undefined) process.env.AI_DAILY_CAP = originalCap;
    else delete process.env.AI_DAILY_CAP;
  });

  it("reports ai-status server vs off accurately", async () => {
    const offRes = await getAiStatus();
    expect((await offRes.json()).mode).toBe("off");

    process.env.GROQ_API_KEY = "test_server_key_1234567890abcdef";
    const onRes = await getAiStatus();
    expect((await onRes.json()).mode).toBe("server");
  });

  it("uses built-in fallback when AI is off", async () => {
    const context = makeSampleContext();
    const res = await postAdvice(
      new Request("http://localhost/api/advice", {
        method: "POST",
        body: JSON.stringify({ context, focus: "routine" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("fallback");
    expect(body.items.length).toBeGreaterThan(0);
    expect(groqCreateMock).not.toHaveBeenCalled();
  });

  it("uses server key when configured and returns ai-server", async () => {
    process.env.GROQ_API_KEY = "test_server_secret_key_000001";
    groqCreateMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              summary:
                "Stay indoors today. General guidance only, not medical advice.",
              items: [
                {
                  title: "Keep windows closed",
                  action: "Close road-facing windows.",
                  why: "High smog",
                  impactNote: "Lowers indoor particles",
                  effort: "low",
                },
              ],
            }),
          },
        },
      ],
    });

    const res = await postAdvice(
      new Request("http://localhost/api/advice", {
        method: "POST",
        body: JSON.stringify({ context: makeSampleContext(), focus: "indoor" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("ai-server");
    expect(body.items[0].title).toBe("Keep windows closed");
  });

  it("uses user key header (ai-user) and never echoes or logs the key", async () => {
    const userSecret = "test_user_private_key_99999999";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    groqCreateMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: `Here is advice (never expose ${userSecret}). General guidance only.`,
          },
        },
      ],
    });

    const res = await postAssistant(
      new Request("http://localhost/api/assistant", {
        method: "POST",
        headers: { "x-user-groq-key": userSecret },
        body: JSON.stringify({
          messages: [{ role: "user", content: "What should I do today?" }],
          context: makeSampleContext(),
        }),
      }),
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.source).toBe("ai-user");
    expect(text).not.toContain(userSecret);
    expect(logSpy).not.toHaveBeenCalled();
    expect(errSpy).not.toHaveBeenCalled();

    logSpy.mockRestore();
    errSpy.mockRestore();
  });

  it("retries once on invalid JSON then falls back to rules", async () => {
    process.env.GROQ_API_KEY = "test_server_secret_key_000001";
    groqCreateMock
      .mockResolvedValueOnce({
        choices: [{ message: { content: "not json!" } }],
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: "{still bad" } }],
      });

    const res = await postAdvice(
      new Request("http://localhost/api/advice", {
        method: "POST",
        body: JSON.stringify({
          context: makeSampleContext(),
          focus: "alternatives",
        }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(groqCreateMock).toHaveBeenCalledTimes(2);
    expect(body.source).toBe("fallback");
  });

  it("rejects unknown fields with 400 and invalid notice catalog IDs with 400", async () => {
    const resUnknown = await postAdvice(
      new Request("http://localhost/api/advice", {
        method: "POST",
        body: JSON.stringify({
          context: makeSampleContext(),
          focus: "routine",
          extraField: "injected",
        }),
      }),
    );
    expect(resUnknown.status).toBe(400);

    const resBadCatalog = await postNotice(
      new Request("http://localhost/api/notice", {
        method: "POST",
        body: JSON.stringify({
          audience: "neighbours",
          tone: "friendly",
          actions: ["not-a-real-catalog-id"],
          context: makeSampleContext(),
        }),
      }),
    );
    expect(resBadCatalog.status).toBe(400);
  });

  it("rejects oversized bodies (> 20 KB) with 413", async () => {
    const huge = "x".repeat(21 * 1024);
    const res = await postAssistant(
      new Request("http://localhost/api/assistant", {
        method: "POST",
        body: JSON.stringify({
          messages: [{ role: "user", content: huge }],
          context: makeSampleContext(),
        }),
      }),
    );
    expect(res.status).toBe(413);
  });

  it("enforces per-IP rate limit (20 req / 10 min) and global daily cap", async () => {
    process.env.GROQ_API_KEY = "test_server_secret_key_000001";
    process.env.AI_DAILY_CAP = "2";
    groqCreateMock.mockResolvedValue({
      choices: [
        { message: { content: "Short notice. General guidance only." } },
      ],
    });

    const makeReq = () =>
      new Request("http://localhost/api/notice", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({
          audience: "rwa",
          tone: "formal",
          actions: ["waste-no-leaf-trash-burning"],
          context: makeSampleContext(),
        }),
      });

    expect((await postNotice(makeReq())).status).toBe(200);
    expect((await postNotice(makeReq())).status).toBe(200);
    // 3rd request hits daily cap = 2
    const capped = await postNotice(makeReq());
    expect(capped.status).toBe(429);

    // Rate limit test on /api/advice (mode=off so daily cap isn't consumed)
    delete process.env.GROQ_API_KEY;
    const makeAdviceReq = () =>
      new Request("http://localhost/api/advice", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({
          context: makeSampleContext(),
          focus: "routine",
        }),
      });

    for (let i = 0; i < 20; i++) {
      expect((await postAdvice(makeAdviceReq())).status).toBe(200);
    }
    expect((await postAdvice(makeAdviceReq())).status).toBe(429);
  });
});
