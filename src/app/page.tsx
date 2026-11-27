"use client";

import React from "react";
import Link from "next/link";
import { AqiBadge, Button, Callout, Card } from "@/components/ui";
import { scenarioLabel, useAppState } from "@/components/shell";
import { generateRoutine } from "@/lib/engine/routines";

function formatWindowTime(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const h = Number(m[1]);
  if (h === 0) return "12 am";
  if (h < 12) return `${h} am`;
  if (h === 12) return "12 pm";
  return `${h - 12} pm`;
}

export default function HomePage() {
  const {
    effectiveProfile,
    hasProfile,
    location,
    reading,
    scenario,
    setScenario,
    risk,
    windows,
    announce,
  } = useAppState();

  const routine = generateRoutine(effectiveProfile, risk, windows);
  const topThreeActions = [
    ...routine.sections.morning,
    ...routine.sections.daytime,
    ...routine.sections.evening,
    ...routine.sections.night,
  ].slice(0, 3);

  const bestWalk = windows["walk-or-exercise"];
  const firstWindow = bestWalk.windows[0];

  const handleToggleSevereScenario = () => {
    const next = scenario === "severe-smog" ? "live" : "severe-smog";
    setScenario(next);
    announce(`Switched air scenario to ${scenarioLabel(next)}.`);
  };

  return (
    <div className="space-y-6">
      {/* Landing Page Feature Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-primary/30 bg-primary/10 p-4">
        <div className="space-y-1">
          <span className="inline-block rounded bg-primary px-2 py-0.5 text-xs font-bold text-primary-ink">
            NEW
          </span>
          <h2 className="text-base font-bold text-ink">
            AeroPure Official Landing Page &amp; Product Overview
          </h2>
          <p className="text-sm text-secondary">
            View the complete 10-section presentation of our 36-hour exposure engine, CADR room calculator, and clinical evidence.
          </p>
        </div>
        <Link
          href="/landing"
          className="inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
        >
          Explore Landing Page →
        </Link>
      </div>

      {/* Hero */}
      <Card as="section" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-secondary">
              {location.label} · {scenarioLabel(scenario)}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-ink">
              {risk.headline}
            </h1>
          </div>
          {reading && <AqiBadge aqi={reading.aqi} size="lg" />}
        </div>

        <ul className="prose-width list-disc space-y-1 pl-5 text-base text-secondary">
          {risk.whyThisAdvice.map((reason, idx) => (
            <li key={idx}>{reason}</li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href={hasProfile ? "/today" : "/setup"}
            className="inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 py-2.5 text-base font-medium text-primary-ink hover:bg-primary-hover"
          >
            {hasProfile ? "Open Today's Plan" : "Personalise for your family"}
          </Link>
          <Button
            variant="secondary"
            onClick={handleToggleSevereScenario}
          >
            {scenario === "severe-smog"
              ? "Return to Live data"
              : "Try Severe smog scenario"}
          </Button>
        </div>

        <p className="text-sm text-secondary">
          Try the Severe smog scenario to see how the advice, outdoor windows,
          and indoor actions adapt immediately.
        </p>
      </Card>

      {/* Personalise callout when no profile yet */}
      {!hasProfile && (
        <Callout tone="info" title="Personalise this for your family">
          <p>
            You are currently viewing general guidance for a healthy adult.{" "}
            <Link href="/setup" className="font-semibold underline">
              Set up your household, home, and daily commute
            </Link>{" "}
            (takes about 1 minute, stored only on this device) to tailor every
            recommendation.
          </p>
        </Callout>
      )}

      {/* Top 3 actions & Next-best outdoor window */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card as="section" className="space-y-3">
          <h2 className="text-xl font-semibold text-ink">
            Three top actions for today
          </h2>
          <ol className="list-decimal space-y-2.5 pl-5 text-base text-ink">
            {topThreeActions.map((item) => (
              <li key={item.id}>
                <span className="font-medium">{item.action}</span>
                <span className="block text-sm text-secondary">
                  {item.whenToDo} — {item.why}
                </span>
              </li>
            ))}
          </ol>
          <div className="pt-1">
            <Link
              href="/routines"
              className="text-sm font-semibold text-primary underline underline-offset-4"
            >
              View full daily routine
            </Link>
          </div>
        </Card>

        <Card as="section" className="space-y-3">
          <h2 className="text-xl font-semibold text-ink">
            Next-best outdoor window
          </h2>
          {firstWindow ? (
            <div className="space-y-2">
              <p className="text-lg font-semibold text-ink">
                {formatWindowTime(firstWindow.startTime)} to{" "}
                {formatWindowTime(firstWindow.endTime)} (average AQI about{" "}
                {firstWindow.averageAqi})
              </p>
              <p className="text-base text-secondary">{firstWindow.reason}</p>
            </div>
          ) : (
            <p className="text-base text-secondary">
              {bestWalk.emptyMessage ??
                "No clearly better time today; keep outdoor time short."}
            </p>
          )}
          <div className="pt-1">
            <Link
              href="/today"
              className="text-sm font-semibold text-primary underline underline-offset-4"
            >
              See hourly chart and all windows
            </Link>
          </div>
        </Card>
      </div>

      {/* How it works */}
      <Card as="section" className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">How it works</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <h3 className="font-semibold text-ink">
              1. Share household &amp; habits
            </h3>
            <p className="text-sm text-secondary">
              Tell us who lives with you, your room size, cooking fuel, and
              commute. Stored locally on your device.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-ink">
              2. See today&apos;s cleaner windows
            </h3>
            <p className="text-sm text-secondary">
              Built-in rules combine live CAMS air data (or smog scenarios) with
              sensitive-group safety thresholds.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-ink">
              3. Act indoors, daily &amp; together
            </h3>
            <p className="text-sm text-secondary">
              Get low-emission routines, purifier sizing, honest impact ranges,
              and community notices.
            </p>
          </div>
        </div>
      </Card>

      <Callout tone="caution" title="General guidance, not medical advice">
        <p>{risk.seekCareNote}</p>
      </Callout>
    </div>
  );
}
