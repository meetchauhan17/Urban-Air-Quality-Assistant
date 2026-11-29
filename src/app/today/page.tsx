"use client";

import React from "react";
import Link from "next/link";
import { AqiBadge, Callout, Card, Table } from "@/components/ui";
import { RequireProfile, scenarioLabel, useAppState } from "@/components/shell";
import { HourlyForecastChart } from "@/components/today/HourlyForecastChart";
import { HIGH_RISK_AQI_THRESHOLD } from "@/lib/engine/thresholds";

function formatClock(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const h = Number(m[1]);
  if (h === 0) return "12 am";
  if (h < 12) return `${h} am`;
  if (h === 12) return "12 pm";
  return `${h - 12} pm`;
}

export default function TodayPage() {
  return (
    <RequireProfile>
      <TodayContent />
    </RequireProfile>
  );
}

function TodayContent() {
  const { location, scenario, reading, weather, forecast, risk, windows } =
    useAppState();

  const pollutantRows: Array<Record<string, React.ReactNode>> = [];
  if (reading?.pm25 !== undefined) {
    pollutantRows.push({
      pollutant: "PM2.5 (Fine particles)",
      value: `${reading.pm25} µg/m³`,
      meaning:
        "Microscopic particles (<2.5 µm) from vehicle exhaust, biomass burning, and smog that reach deep into the lungs.",
    });
  }
  if (reading?.pm10 !== undefined) {
    pollutantRows.push({
      pollutant: "PM10 (Coarse particles)",
      value: `${reading.pm10} µg/m³`,
      meaning:
        "Dust and smoke particles (<10 µm) from road dust, construction, and soot that irritate nose and throat.",
    });
  }
  if (reading?.no2 !== undefined) {
    pollutantRows.push({
      pollutant: "NO₂ (Nitrogen dioxide)",
      value: `${reading.no2} µg/m³`,
      meaning:
        "Traffic and fuel-burning gas that is highest near busy roads and unvented gas stoves.",
    });
  }
  if (reading?.o3 !== undefined) {
    pollutantRows.push({
      pollutant: "O₃ (Ground-level ozone)",
      value: `${reading.o3} µg/m³`,
      meaning:
        "Forms when sunlight reacts with vehicle and industrial fumes; typically peaks on warm afternoons.",
    });
  }
  if (reading?.so2 !== undefined) {
    pollutantRows.push({
      pollutant: "SO₂ (Sulphur dioxide)",
      value: `${reading.so2} µg/m³`,
      meaning:
        "Industrial and diesel combustion gas that can tighten airways rapidly for people with asthma.",
    });
  }
  if (reading?.co !== undefined) {
    pollutantRows.push({
      pollutant: "CO (Carbon monoxide)",
      value: `${reading.co} µg/m³`,
      meaning:
        "Colorless gas from congested traffic idling and incomplete indoor fuel burning.",
    });
  }
  if (reading?.dust !== undefined) {
    pollutantRows.push({
      pollutant: "Mineral dust",
      value: `${reading.dust} µg/m³`,
      meaning:
        "Airborne soil and construction dust that adds to particulate haze during dry wind spells.",
    });
  }

  const windowGroups = [
    {
      key: "walk-or-exercise" as const,
      title: "Walk or exercise",
      verb: "walk or exercise outdoors",
    },
    {
      key: "school-run" as const,
      title: "School run",
      verb: "make the school run",
    },
    {
      key: "airing-the-home" as const,
      title: "Airing the home",
      verb: "air the home",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero */}
      <Card as="section" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-secondary">
              {location.label} · {scenarioLabel(scenario)}
            </p>
            <h1 className="text-3xl font-bold text-ink">{risk.headline}</h1>
          </div>
          <AqiBadge aqi={reading?.aqi ?? risk.aqi} size="lg" />
        </div>
        <ul className="prose-width list-disc space-y-1 pl-5 text-base text-secondary">
          {risk.whyThisAdvice.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
        {weather && (
          <div className="rounded-lg border border-rule bg-ground px-4 py-3 text-sm text-ink">
            <p className="font-medium">
              Weather &amp; smog dispersion: {weather.temperatureC}°C · Wind{" "}
              {weather.windSpeedKmh} km/h {weather.windDirectionLabel} ·
              Humidity {weather.humidityPct}%
              {weather.precipitationMm > 0
                ? ` · Rain ${weather.precipitationMm} mm`
                : ""}
            </p>
            <p className="mt-0.5 text-secondary">{weather.dispersionSummary}</p>
          </div>
        )}
      </Card>

      {/* Urgent callout when unhealthy or worse */}
      {(reading?.aqi ?? risk.aqi) >= HIGH_RISK_AQI_THRESHOLD && (
        <Callout tone="warning" title="Protective steps for unhealthy air">
          <p>
            {risk.outdoorGuidance} {risk.maskGuidance} {risk.seekCareNote}
          </p>
        </Callout>
      )}

      {/* Guidance Cards */}
      <section
        aria-label="Guidance breakdown"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold text-ink">Outdoor activity</h2>
          <p className="text-base text-ink">{risk.outdoorGuidance}</p>
          <p className="text-sm text-secondary">
            {risk.whyThisAdvice.join(" ")}
          </p>
        </Card>

        <Card className="space-y-2">
          <h2 className="text-lg font-semibold text-ink">Mask guidance</h2>
          <p className="text-base text-ink">{risk.maskGuidance}</p>
          <p className="text-sm text-secondary">
            {risk.whyThisAdvice.join(" ")}
          </p>
        </Card>

        <Card className="space-y-2">
          <h2 className="text-lg font-semibold text-ink">Exercise</h2>
          <p className="text-base text-ink">{risk.exerciseGuidance}</p>
          <p className="text-sm text-secondary">
            {risk.whyThisAdvice.join(" ")}
          </p>
        </Card>

        {risk.schoolGuidance && (
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">
              Children &amp; school
            </h2>
            <p className="text-base text-ink">{risk.schoolGuidance}</p>
            <p className="text-sm text-secondary">
              {risk.whyThisAdvice.join(" ")}
            </p>
          </Card>
        )}
      </section>

      {/* Hourly Forecast SVG + Table toggle */}
      <Card as="section" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-ink">
            36-hour air quality forecast
          </h2>
          <p className="text-sm text-secondary">
            Shaded bands show US AQI categories. Highlighted teal bars show the
            cleanest walk/exercise windows.
          </p>
        </div>
        <HourlyForecastChart
          forecast={forecast}
          bestWindows={windows["walk-or-exercise"].windows}
        />
      </Card>

      {/* Best times today */}
      <Card as="section" className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">Best times today</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {windowGroups.map((g) => {
            const info = windows[g.key];
            return (
              <div
                key={g.key}
                className="space-y-2 rounded-lg border border-rule bg-ground p-4"
              >
                <h3 className="font-semibold text-ink">{g.title}</h3>
                <p className="text-xs text-secondary">
                  Threshold: AQI {info.thresholdAqi} or lower
                </p>
                {info.windows.length > 0 ? (
                  <ul className="space-y-2 text-sm text-ink">
                    {info.windows.map((w, idx) => (
                      <li key={idx}>
                        <span className="font-medium">
                          Best time to {g.verb}: {formatClock(w.startTime)} to{" "}
                          {formatClock(w.endTime)}, AQI about {w.averageAqi}
                        </span>
                        <span className="block text-secondary">{w.reason}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-secondary">
                    {info.emptyMessage ??
                      "No clearly better time today; keep outdoor time short."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Pollutant breakdown if available */}
      {pollutantRows.length > 0 && (
        <section className="space-y-2">
          <Table
            caption="Current pollutant measurements"
            columns={[
              { key: "pollutant", header: "Pollutant" },
              { key: "value", header: "Level", align: "right" },
              { key: "meaning", header: "What it is & where it comes from" },
            ]}
            rows={pollutantRows}
          />
        </section>
      )}

      {/* Next steps links */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/routines"
          className="inline-flex min-h-[44px] items-center rounded-[0px] bg-primary px-5 py-2.5 text-base font-semibold text-primary-ink transition-colors duration-fast hover:bg-primary-hover"
        >
          Go to Today&apos;s Routine
        </Link>
        <Link
          href="/indoor"
          className="inline-flex min-h-[44px] items-center rounded-[0px] border border-rule bg-alt-surface px-5 py-2.5 text-base font-semibold text-ink transition-colors duration-fast hover:bg-[#dec8bc]"
        >
          Indoor Air &amp; Purifier Sizing
        </Link>
      </div>
    </div>
  );
}
