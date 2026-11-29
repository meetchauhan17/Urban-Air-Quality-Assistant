"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Card, Select } from "@/components/ui";
import { RequireProfile, useAppState } from "@/components/shell";
import { recommendAlternatives } from "@/lib/engine/alternatives";
import { buildContext } from "@/lib/engine/context";
import { AlternativeArea, CostBand } from "@/lib/data/alternatives";

const HIDDEN_STORAGE_KEY = "air-assistant:hidden-alternatives:v1";

interface AdviceResponse {
  summary: string;
  items: Array<{
    title: string;
    action: string;
    why: string;
    impactNote: string;
    effort: "low" | "medium" | "high";
  }>;
  source: "ai-server" | "ai-user" | "fallback";
}

export default function AlternativesPage() {
  return (
    <RequireProfile>
      <AlternativesContent />
    </RequireProfile>
  );
}

function AlternativesContent() {
  const {
    effectiveProfile,
    reading,
    forecast,
    risk,
    windows,
    callAiApi,
    announce,
  } = useAppState();

  const [areaFilter, setAreaFilter] = useState<"all" | AlternativeArea>("all");
  const [costFilter, setCostFilter] = useState<"all" | CostBand>("all");
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [lastHiddenId, setLastHiddenId] = useState<string | null>(null);

  const [aiAdvice, setAiAdvice] = useState<AdviceResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(HIDDEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHiddenIds(parsed.filter((x) => typeof x === "string"));
        }
      }
    } catch {
      // ignore
    }
    return () => abortRef.current?.abort();
  }, []);

  const persistHidden = (next: string[]) => {
    setHiddenIds(next);
    try {
      window.localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const hideItem = (id: string) => {
    if (!hiddenIds.includes(id)) {
      persistHidden([...hiddenIds, id]);
      setLastHiddenId(id);
      announce("Alternative hidden. You can undo this change.");
    }
  };

  const undoHide = () => {
    if (!lastHiddenId) return;
    persistHidden(hiddenIds.filter((id) => id !== lastHiddenId));
    setLastHiddenId(null);
    announce("Restored alternative.");
  };

  const recommended = recommendAlternatives(effectiveProfile, risk, 8);
  const visible = recommended.filter((item) => {
    if (hiddenIds.includes(item.id)) return false;
    if (areaFilter !== "all" && item.area !== areaFilter) return false;
    if (costFilter !== "all" && item.costBand !== costFilter) return false;
    return true;
  });

  const handleGetAiStart = async () => {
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
      { context: ctx, focus: "alternatives" },
      controller.signal,
    );

    if (controller.signal.aborted) return;
    setAiLoading(false);

    if (!res.ok) {
      setAiError(res.error);
      return;
    }

    setAiAdvice(res.data);
  };

  const isAiActive =
    aiAdvice !== null &&
    (aiAdvice.source === "ai-server" || aiAdvice.source === "ai-user");

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">
          Sustainable alternatives for your routine
        </h1>
        <p className="prose-width text-secondary">
          Ranked by real impact on your habits relative to effort and cost,
          filtered to fit your{" "}
          <strong className="text-ink">
            {effectiveProfile.lifestyle.budget}
          </strong>{" "}
          budget.
        </p>
      </div>

      {/* Filters & Undo */}
      <Card as="section" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Filter by area"
            value={areaFilter}
            onChange={(e) =>
              setAreaFilter(e.target.value as "all" | AlternativeArea)
            }
            options={[
              { value: "all", label: "All areas" },
              { value: "commute", label: "Commute" },
              { value: "school-run", label: "School run" },
              { value: "cooking", label: "Cooking" },
              { value: "heating", label: "Heating" },
              { value: "household", label: "Household" },
              { value: "waste", label: "Waste & burning" },
              { value: "community", label: "Community" },
            ]}
          />
          <Select
            label="Filter by cost"
            value={costFilter}
            onChange={(e) => setCostFilter(e.target.value as "all" | CostBand)}
            options={[
              { value: "all", label: "All cost bands" },
              { value: "free", label: "Free" },
              { value: "low", label: "Low cost" },
              { value: "medium", label: "Medium cost" },
              { value: "high", label: "Higher cost" },
            ]}
          />
        </div>

        {(lastHiddenId || hiddenIds.length > 0) && (
          <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-3 text-sm">
            {lastHiddenId && (
              <Button variant="secondary" size="sm" onClick={undoHide}>
                Undo last hide
              </Button>
            )}
            {hiddenIds.length > 0 && (
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  persistHidden([]);
                  setLastHiddenId(null);
                  announce("All hidden alternatives restored.");
                }}
              >
                Restore all hidden ({hiddenIds.length})
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* AI "How to start this week" */}
      <Card as="section" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              How to start this week
            </h2>
            <p className="text-sm font-semibold text-primary">
              {isAiActive
                ? "Personalised by AI"
                : "Built from your profile with built-in rules"}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleGetAiStart}
            disabled={aiLoading}
          >
            {aiLoading ? "Generating…" : "Personalise start plan with AI"}
          </Button>
        </div>

        {aiError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-3 text-sm text-aqi-unhealthy-text"
          >
            <span>{aiError}</span>
            <Button variant="secondary" size="sm" onClick={handleGetAiStart}>
              Retry
            </Button>
          </div>
        )}

        {aiAdvice ? (
          <div className="space-y-2">
            <p className="text-base text-ink">{aiAdvice.summary}</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-secondary">
              {aiAdvice.items.slice(0, 4).map((item, idx) => (
                <li key={idx}>
                  <strong className="text-ink">{item.title}:</strong>{" "}
                  {item.action}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-base text-secondary">
            Pick one low-effort change from the top items below — for example{" "}
            <strong className="text-ink">
              {visible[0]?.title ?? "avoiding indoor smoke and open burning"}
            </strong>
            .
          </p>
        )}
      </Card>

      {/* Recommendations grid */}
      {visible.length === 0 ? (
        <Card>
          <p className="text-base text-secondary">
            No alternatives match the selected filters. Try choosing &ldquo;All
            areas&rdquo; or restoring hidden items.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visible.map((item) => (
            <Card
              key={item.id}
              id={item.id}
              as="article"
              className="flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-secondary">
                  <span className="rounded border border-rule bg-ground px-2 py-0.5 text-ink">
                    Area: {item.area}
                  </span>
                  <span className="rounded border border-rule bg-ground px-2 py-0.5">
                    Effort: {item.effort}
                  </span>
                  <span className="rounded border border-rule bg-ground px-2 py-0.5">
                    Cost: {item.costBand}
                  </span>
                </div>

                <h2 className="text-xl font-semibold text-ink">{item.title}</h2>
                <p className="text-base text-secondary">{item.description}</p>

                <div className="space-y-1 rounded-lg border border-rule bg-ground p-3 text-sm">
                  <p>
                    <strong className="text-ink">Why for you:</strong>{" "}
                    <span className="text-secondary">{item.whyForYou}</span>
                  </p>
                  <p>
                    <strong className="text-ink">Emissions:</strong>{" "}
                    <span className="text-secondary">
                      {item.emissionEffect}
                    </span>
                  </p>
                  <p>
                    <strong className="text-ink">Exposure effect:</strong>{" "}
                    <span className="text-secondary">{item.healthEffect}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                <Link
                  href={`/impact?alt=${encodeURIComponent(
                    item.impactKey ?? item.id,
                  )}`}
                  className="inline-flex min-h-[44px] items-center rounded-[0px] bg-primary px-3.5 py-2 text-sm font-semibold text-primary-ink transition-colors duration-fast hover:bg-primary-hover"
                >
                  Compare impact
                </Link>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => hideItem(item.id)}
                >
                  Not for me
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
