"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  Callout,
  Card,
  Checkbox,
  Disclosure,
  NumberField,
  Stat,
} from "@/components/ui";
import { RequireProfile, useAppState } from "@/components/shell";
import { indoorHacks, sizePurifier } from "@/lib/engine/indoor";
import { buildContext } from "@/lib/engine/context";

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

function formatClock(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const h = Number(m[1]);
  if (h === 0) return "12 am";
  if (h < 12) return `${h} am`;
  if (h === 12) return "12 pm";
  return `${h - 12} pm`;
}

export default function IndoorPage() {
  return (
    <RequireProfile>
      <IndoorContent />
    </RequireProfile>
  );
}

function IndoorContent() {
  const { effectiveProfile, reading, forecast, risk, windows, callAiApi } =
    useAppState();

  const [areaStr, setAreaStr] = useState(
    String(effectiveProfile.home.mainRoomAreaSqm),
  );
  const [heightStr, setHeightStr] = useState(
    String(effectiveProfile.home.ceilingHeightM),
  );
  const [existingCadrStr, setExistingCadrStr] = useState(
    effectiveProfile.home.purifierCadrM3h !== undefined
      ? String(effectiveProfile.home.purifierCadrM3h)
      : "",
  );

  // Keep calculator inputs in sync if profile is saved, imported, or loaded via 1-click demo
  useEffect(() => {
    setAreaStr(String(effectiveProfile.home.mainRoomAreaSqm));
    setHeightStr(String(effectiveProfile.home.ceilingHeightM));
    setExistingCadrStr(
      effectiveProfile.home.purifierCadrM3h !== undefined
        ? String(effectiveProfile.home.purifierCadrM3h)
        : "",
    );
  }, [
    effectiveProfile.updatedAt,
    effectiveProfile.home.mainRoomAreaSqm,
    effectiveProfile.home.ceilingHeightM,
    effectiveProfile.home.purifierCadrM3h,
  ]);

  const [cleanRoomChecks, setCleanRoomChecks] = useState<string[]>([]);
  const [aiAdvice, setAiAdvice] = useState<AdviceResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const currentAqi = reading?.aqi ?? risk.aqi;
  const parsedArea = areaStr.trim() === "" ? NaN : Number(areaStr);
  const parsedHeight = heightStr.trim() === "" ? NaN : Number(heightStr);
  const parsedExisting =
    existingCadrStr.trim() === "" ? NaN : Number(existingCadrStr);
  const areaOutOfRange =
    !Number.isFinite(parsedArea) || parsedArea < 5 || parsedArea > 80;
  const heightOutOfRange =
    !Number.isFinite(parsedHeight) || parsedHeight < 2 || parsedHeight > 4;

  const sizing = sizePurifier({
    areaSqm: !areaOutOfRange ? parsedArea : 20,
    ceilingHeightM: !heightOutOfRange ? parsedHeight : 2.7,
    aqi: currentAqi,
    hasPurifier: effectiveProfile.home.hasPurifier,
    existingCadrM3h:
      Number.isFinite(parsedExisting) && parsedExisting > 0
        ? parsedExisting
        : undefined,
  });

  const activeReading = reading ?? {
    aqi: risk.aqi,
    category: "moderate" as const,
    time: new Date().toISOString(),
    source: "scenario" as const,
  };

  const hacks = indoorHacks(effectiveProfile, activeReading, risk, windows);
  const freeHacks = hacks.filter((h) => h.costGroup === "free");
  const lowCostHacks = hacks.filter((h) => h.costGroup === "low");
  const higherCostHacks = hacks.filter((h) => h.costGroup === "higher");

  // Ventilation check
  const airInfo = windows["airing-the-home"];
  const bestAirWindow = airInfo.windows[0];
  const currentIso = forecast[0]?.time;
  const openNow =
    Boolean(bestAirWindow && currentIso) &&
    currentIso >= bestAirWindow.startTime &&
    currentIso < bestAirWindow.endTime &&
    currentAqi <= airInfo.thresholdAqi;

  const ventilationAnswer = openNow
    ? `Yes, briefly now: outdoor AQI is ${currentAqi}, within your ${airInfo.thresholdAqi} AQI airing limit.`
    : bestAirWindow
      ? `Not now: outdoor AQI ${currentAqi}. Better at about ${formatClock(
          bestAirWindow.startTime,
        )} (around AQI ${bestAirWindow.averageAqi}).`
      : `Not now: outdoor AQI ${currentAqi}. No forecast hour today drops below your ${airInfo.thresholdAqi} AQI airing limit.`;

  const cleanRoomSteps = [
    "Choose one bedroom (prioritise children or seniors) as your clean room.",
    "Latch windows and close the bedroom door while indoors.",
    "Place a rolled towel or draught strip along the bottom door gap.",
    "Keep incense, coils, candles, and sprays out of this room.",
    "Run your HEPA purifier continuously if you have one, and replace filters per manual.",
  ];

  const handleFetchAiIndoor = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiLoading(true);
    setAiError(null);

    const ctx = buildContext(
      effectiveProfile,
      activeReading,
      risk,
      windows,
      forecast,
    );

    const res = await callAiApi<AdviceResponse>(
      "/api/advice",
      { context: ctx, focus: "indoor" },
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

  const groups = [
    { label: "Free actions", items: freeHacks },
    { label: "Low-cost actions", items: lowCostHacks },
    { label: "Higher-cost options", items: higherCostHacks },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">Indoor air today</h1>
        <p className="prose-width text-secondary">
          Outdoor air gets indoors through gaps and open windows. The goal is to
          keep outdoor smog out while it is bad, remove particles that get in,
          and avoid making more smoke indoors.
        </p>
      </div>

      {/* Ventilation decision card */}
      <Card as="section" className="space-y-2">
        <h2 className="text-xl font-semibold text-ink">Open windows now?</h2>
        <p className="text-lg font-bold text-ink">
          {openNow
            ? "Yes — open briefly for airing"
            : "No — keep windows closed"}
        </p>
        <p className="text-base text-secondary">{ventilationAnswer}</p>
      </Card>

      {/* Purifier calculator */}
      <Card as="section" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-ink">
            Room purifier size calculator (CADR)
          </h2>
          <p className="text-sm text-secondary">
            Pre-filled from your profile. No brands or prices are recommended —
            use this airflow figure (m³/h) to compare any true-HEPA purifier.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <NumberField
            label="Room area"
            unit="sqm"
            min={5}
            max={80}
            value={areaStr}
            onChange={(e) => setAreaStr(e.target.value)}
            error={
              areaOutOfRange ? "Enter 5–80 sqm (defaulting to 20)." : undefined
            }
          />
          <NumberField
            label="Ceiling height"
            unit="m"
            step="0.1"
            min={2}
            max={4}
            value={heightStr}
            onChange={(e) => setHeightStr(e.target.value)}
            error={
              heightOutOfRange ? "Enter 2–4 m (defaulting to 2.7)." : undefined
            }
          />
          <NumberField
            label="Your purifier CADR (optional)"
            unit="m³/h"
            min={0}
            max={1000}
            value={existingCadrStr}
            onChange={(e) => setExistingCadrStr(e.target.value)}
            placeholder="e.g. 280"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat
            label="Required CADR"
            value={sizing.requiredCadrM3h}
            unit="m³/h"
            note={`Good-enough range: ${sizing.goodEnoughRange[0]}–${sizing.goodEnoughRange[1]} m³/h`}
          />
          <Stat
            label="Target air changes"
            value={sizing.targetAch}
            unit="ACH"
            note={sizing.targetReason}
          />
          <Stat
            label="Existing purifier check"
            value={
              sizing.isAdequate === undefined
                ? "Not entered"
                : sizing.isAdequate
                  ? "Adequate"
                  : "Below target"
            }
            note={
              sizing.achievedAch !== undefined
                ? `Delivers ~${sizing.achievedAch} ACH`
                : "Enter CADR above to check"
            }
          />
        </div>

        <p className="text-sm text-ink">{sizing.adequacySummary}</p>

        <Disclosure summary="Purifier sizing assumptions & filter maintenance">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {sizing.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
            <li>{sizing.maintenanceNote}</li>
          </ul>
        </Disclosure>
      </Card>

      {/* Safety warning on unvented heaters and indoor burning */}
      <Callout
        tone="warning"
        title="Unvented heaters and indoor burning are hazardous"
      >
        <p>
          Never burn wood, charcoal, coal, or unvented fuel heaters inside a
          closed room. Keep incense, mosquito coils, and tobacco smoke out of
          indoor spaces.
        </p>
      </Callout>

      {/* Room-by-room hacks grouped by cost */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-ink">
          Room-by-room indoor air actions
        </h2>
        {groups.map((group) => (
          <div key={group.label} className="space-y-3">
            <h3 className="text-lg font-semibold text-ink">{group.label}</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {group.items.map((hack) => (
                <Card key={hack.id} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-secondary">
                    <span className="rounded border border-rule bg-ground px-2 py-0.5 text-ink">
                      {hack.room}
                    </span>
                    <span className="rounded border border-rule bg-ground px-2 py-0.5 text-primary">
                      {hack.impact}
                    </span>
                    <span className="rounded border border-rule bg-ground px-2 py-0.5">
                      Effort: {hack.effort}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-ink">
                    {hack.title}
                  </h4>
                  <p className="text-sm text-ink">{hack.action}</p>
                  <p className="text-sm text-secondary">Why: {hack.why}</p>
                  {hack.safetyNote && (
                    <p className="rounded border border-aqi-moderate-border bg-aqi-moderate-bg p-2 text-xs font-medium text-aqi-moderate-text">
                      {hack.safetyNote}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Clean room setup checklist */}
      <Card as="section" className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">
          Clean room setup checklist
        </h2>
        <p className="text-sm text-secondary">
          Completed {cleanRoomChecks.length} of {cleanRoomSteps.length} steps
        </p>
        <ul className="space-y-1.5">
          {cleanRoomSteps.map((label, idx) => {
            const key = `clean-${idx}`;
            return (
              <li key={key}>
                <Checkbox
                  label={label}
                  checked={cleanRoomChecks.includes(key)}
                  onChange={() =>
                    setCleanRoomChecks((prev) =>
                      prev.includes(key)
                        ? prev.filter((x) => x !== key)
                        : [...prev, key],
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      </Card>

      {/* AI Tailored Indoor Tips */}
      <Card as="section" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              Tailored indoor tips
            </h2>
            <p className="text-sm font-semibold text-primary">
              {isAiActive
                ? "Personalised by AI"
                : "Built from your profile with built-in rules"}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleFetchAiIndoor}
            disabled={aiLoading}
          >
            {aiLoading ? "Generating…" : "Personalise indoor tips with AI"}
          </Button>
        </div>

        {aiError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-3 text-sm text-aqi-unhealthy-text"
          >
            <span>{aiError}</span>
            <Button variant="secondary" size="sm" onClick={handleFetchAiIndoor}>
              Retry
            </Button>
          </div>
        )}

        {aiAdvice ? (
          <div className="space-y-2">
            <p className="text-base text-ink">{aiAdvice.summary}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
              {aiAdvice.items.map((item, i) => (
                <li key={i}>
                  <strong className="text-ink">{item.title}:</strong>{" "}
                  {item.action}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-secondary">
            Click the button above if AI is enabled to get a tailored indoor
            walkthrough for your {effectiveProfile.home.roomsCount}-room{" "}
            {effectiveProfile.home.type.replace("-", " ")}.
          </p>
        )}
      </Card>
    </div>
  );
}
