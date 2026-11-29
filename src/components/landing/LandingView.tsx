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

export function LandingView() {
  const {
    effectiveProfile,
    hasProfile,
    location,
    reading,
    weather,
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
  const displayAqi = reading?.aqi ?? risk.aqi;

  const handleToggleSevereScenario = () => {
    const next = scenario === "severe-smog" ? "live" : "severe-smog";
    setScenario(next);
    announce(`Switched air scenario to ${scenarioLabel(next)}.`);
  };

  return (
    <div className="space-y-8">
      {/* Opening Split Hero + Live Status Card */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card as="div" padding="lg" className="min-w-0 space-y-5 lg:col-span-7">
          <p className="text-sm font-medium text-secondary">
            {location.label} · {scenarioLabel(scenario)}
          </p>

          <div className="space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl lg:leading-[1.08]">
              Breathe cleaner with less exposure
            </h1>
            <p className="text-lg font-semibold text-ink">{risk.headline}</p>
            <p className="prose-width text-base leading-relaxed text-secondary">
              36-hour outdoor clean windows, room CADR purifier sizing, and
              low-emission daily routines tailored to your household&apos;s
              respiratory needs — free and stored only on your device.
            </p>
          </div>

          <ul className="prose-width list-disc space-y-1.5 pl-5 text-sm text-secondary sm:text-base">
            {risk.whyThisAdvice.slice(0, 3).map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={hasProfile ? "/today" : "/setup"}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[0px] bg-primary px-5 py-2.5 text-base font-semibold text-primary-ink transition-colors duration-fast hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {hasProfile
                ? "Open Today's Plan"
                : "Personalise this for your family"}
            </Link>
            <Button variant="secondary" onClick={handleToggleSevereScenario}>
              {scenario === "severe-smog"
                ? "Return to Live data"
                : "Try Severe smog scenario"}
            </Button>
            {!hasProfile && (
              <Link
                href="/today"
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                Explore 36h forecast →
              </Link>
            )}
          </div>
        </Card>

        {/* Live Snapshot + Next-Best Window */}
        <Card as="div" padding="md" className="min-w-0 space-y-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
                Current air reading
              </p>
              <p className="text-sm font-medium text-ink">
                {reading?.pm25 !== undefined
                  ? `PM2.5: ${reading.pm25} µg/m³`
                  : location.label}
              </p>
              {weather && (
                <p className="text-xs text-secondary">
                  {weather.temperatureC}°C · Wind {weather.windSpeedKmh} km/h{" "}
                  {weather.windDirectionLabel} · Humidity {weather.humidityPct}%
                </p>
              )}
            </div>
            <AqiBadge aqi={displayAqi} size="lg" />
          </div>

          <div className="space-y-2 border-b border-rule pb-4">
            <h2 className="text-lg font-semibold text-ink">
              Next-best outdoor window
            </h2>
            {firstWindow ? (
              <div className="space-y-1">
                <p className="text-base font-semibold text-accent">
                  {formatWindowTime(firstWindow.startTime)} to{" "}
                  {formatWindowTime(firstWindow.endTime)} (avg AQI ~
                  {firstWindow.averageAqi})
                </p>
                <p className="text-sm text-secondary">{firstWindow.reason}</p>
              </div>
            ) : (
              <p className="text-sm text-secondary">
                {bestWalk.emptyMessage ??
                  "No clearly better time today; keep outdoor time short."}
              </p>
            )}
            <div>
              <Link
                href="/today"
                className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                See 36-hour chart &amp; all windows →
              </Link>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-lg font-semibold text-ink">
              Three top actions for today
            </h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
              {topThreeActions.map((item) => (
                <li key={item.id}>
                  <span className="font-medium">{item.action}</span>
                  <span className="block text-xs text-secondary">
                    {item.whenToDo}
                  </span>
                </li>
              ))}
            </ol>
            <div>
              <Link
                href="/routines"
                className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                View full daily routine →
              </Link>
            </div>
          </div>
        </Card>
      </section>

      {/* Core Tools */}
      <section aria-labelledby="core-tools-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2
            id="core-tools-heading"
            className="text-2xl font-bold tracking-tight text-ink"
          >
            Built for daily air decisions
          </h2>
          <Link
            href="/summary"
            className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            View printable summary →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Card
            as="article"
            className="flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-ink">
                36-Hour Clean Windows
              </h3>
              <p className="text-sm leading-relaxed text-secondary">
                Spot the cleanest contiguous hours for walks, school runs, and
                opening windows from live Open-Meteo / CAMS hourly forecasts.
              </p>
            </div>
            <Link
              href="/today"
              className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              Open Today&apos;s Forecast →
            </Link>
          </Card>

          <Card
            as="article"
            className="flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-ink">
                CADR Purifier &amp; Indoor Air
              </h3>
              <p className="text-sm leading-relaxed text-secondary">
                Calculate required purifier CADR for your room volume and target
                air changes per hour, plus free and low-cost sealing steps.
              </p>
            </div>
            <Link
              href="/indoor"
              className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              Open Indoor Calculator →
            </Link>
          </Card>

          <Card
            as="article"
            className="flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-ink">
                Commute Switches &amp; Impact
              </h3>
              <p className="text-sm leading-relaxed text-secondary">
                Compare lower-exposure commute and fuel switches matched to your
                budget with transparent CO2e and exposure ranges.
              </p>
            </div>
            <Link
              href="/alternatives"
              className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              Compare Alternatives →
            </Link>
          </Card>
        </div>
      </section>

      {/* How It Works */}
      <Card as="section" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-ink">How it works</h2>
          <Link
            href="/setup"
            className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            Start setup →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-ink">
              1. Set household &amp; home profile
            </p>
            <p className="text-sm text-secondary">
              Add children, asthma or senior sensitivities, room dimensions, and
              daily commute. Saved locally in your browser only.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-ink">
              2. Track cleaner outdoor windows
            </p>
            <p className="text-sm text-secondary">
              Deterministic rules combine live CAMS air data (or smog scenarios)
              with sensitive-group safety thresholds.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-ink">
              3. Act indoors, commute cleaner &amp; share
            </p>
            <p className="text-sm text-secondary">
              Follow morning-to-night checklists, size purifiers, ask the
              Q&amp;A assistant, or generate neighbour and school smog notices.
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
