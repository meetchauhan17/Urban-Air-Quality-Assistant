"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Card, Checkbox } from "@/components/ui";
import { RequireProfile, useAppState } from "@/components/shell";
import { generateRoutine } from "@/lib/engine/routines";
import { buildContext } from "@/lib/engine/context";

interface AdviceItem {
  title: string;
  action: string;
  why: string;
  impactNote: string;
  effort: "low" | "medium" | "high";
}

interface AdviceResponse {
  summary: string;
  items: AdviceItem[];
  source: "ai-server" | "ai-user" | "fallback";
}

function getTodayKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `air-assistant:routine-checks:${d.getFullYear()}-${pad(
    d.getMonth() + 1,
  )}-${pad(d.getDate())}`;
}

export default function RoutinesPage() {
  return (
    <RequireProfile>
      <RoutinesContent />
    </RequireProfile>
  );
}

function RoutinesContent() {
  const {
    effectiveProfile,
    reading,
    forecast,
    risk,
    windows,
    aiMode,
    callAiApi,
    announce,
  } = useAppState();

  const routine = generateRoutine(effectiveProfile, risk, windows);
  const allItems = [
    ...routine.sections.morning,
    ...routine.sections.daytime,
    ...routine.sections.evening,
    ...routine.sections.night,
  ];

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [aiAdvice, setAiAdvice] = useState<AdviceResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(getTodayKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCheckedIds(parsed.filter((x) => typeof x === "string"));
        }
      }
    } catch {
      // ignore storage failure
    }
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      try {
        window.localStorage.setItem(getTodayKey(), JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleGenerateAi = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiLoading(true);
    setAiError(null);

    const activeReading = reading ?? {
      aqi: risk.aqi,
      category: "moderate" as const,
      time: new Date().toISOString(),
      source: "scenario" as const,
    };

    const ctx = buildContext(
      effectiveProfile,
      activeReading,
      risk,
      windows,
      forecast,
    );

    const res = await callAiApi<AdviceResponse>(
      "/api/advice",
      { context: ctx, focus: "routine" },
      controller.signal,
    );

    if (controller.signal.aborted) return;
    setAiLoading(false);

    if (!res.ok) {
      setAiError(res.error);
      return;
    }

    setAiAdvice(res.data);
    announce(
      res.data.source === "fallback"
        ? "Updated routine using built-in rules."
        : "Routine personalised by AI.",
    );
  };

  const doneCount = allItems.filter((item) =>
    checkedIds.includes(item.id),
  ).length;
  const isAiActive =
    aiAdvice !== null &&
    (aiAdvice.source === "ai-server" || aiAdvice.source === "ai-user");

  const sectionList: Array<{
    key: keyof typeof routine.sections;
    title: string;
  }> = [
    { key: "morning", title: "Morning" },
    { key: "daytime", title: "Daytime" },
    { key: "evening", title: "Evening" },
    { key: "night", title: "Night" },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">
          Your routine for {risk.categoryLabel.toLowerCase()} air
        </h1>
        <p className="text-sm font-semibold text-primary">
          {isAiActive
            ? "Personalised by AI"
            : "Built from your profile with built-in rules"}
        </p>
      </div>

      {/* Summary & AI trigger */}
      <Card as="section" className="space-y-4">
        <p className="prose-width text-base text-ink">
          {aiAdvice ? aiAdvice.summary : routine.summary}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            onClick={handleGenerateAi}
            disabled={aiLoading}
          >
            {aiLoading ? "Generating…" : "Regenerate with AI"}
          </Button>
          <span className="text-sm font-medium text-secondary">
            {doneCount} of {allItems.length} done today
          </span>
          {aiMode === "off" && (
            <span className="text-sm text-secondary">
              (AI is currently off — clicking uses built-in rules unless you add
              a key above.)
            </span>
          )}
        </div>

        {aiError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-3 text-sm text-aqi-unhealthy-text"
          >
            <span>{aiError}</span>
            <Button variant="secondary" size="sm" onClick={handleGenerateAi}>
              Retry
            </Button>
          </div>
        )}

        {isAiActive && aiAdvice && aiAdvice.items.length > 0 && (
          <div className="space-y-2 border-t border-rule pt-3">
            <h2 className="text-base font-semibold text-ink">
              AI-personalised highlights
            </h2>
            <ul className="space-y-2">
              {aiAdvice.items.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-rule bg-ground p-3 text-sm"
                >
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="text-ink">{item.action}</p>
                  <p className="text-secondary">
                    Why: {item.why} · {item.impactNote}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Morning / Daytime / Evening / Night sections */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {sectionList.map((sec) => {
          const items = routine.sections[sec.key];
          return (
            <Card key={sec.key} as="section" className="space-y-3">
              <h2 className="text-xl font-semibold text-ink">{sec.title}</h2>
              {items.length === 0 ? (
                <p className="text-sm text-secondary">
                  No special steps needed in this block.
                </p>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-rule bg-ground p-3"
                    >
                      <Checkbox
                        label={item.action}
                        checked={checkedIds.includes(item.id)}
                        onChange={() => toggleItem(item.id)}
                      />
                      <div className="mt-1 space-y-1 pl-8 text-sm text-secondary">
                        <p>
                          <strong className="text-ink">When:</strong>{" "}
                          {item.whenToDo}
                        </p>
                        <p>
                          <strong className="text-ink">Why:</strong> {item.why}
                        </p>
                        {item.alternativeId && (
                          <p>
                            <Link
                              href={`/alternatives#${item.alternativeId}`}
                              className="font-medium text-primary underline underline-offset-4"
                            >
                              Related sustainable alternative
                            </Link>
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
