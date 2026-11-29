"use client";

import React, { useState } from "react";
import { AqiBadge, Button, Field, NumberField, Select } from "@/components/ui";
import {
  scenarioLabel,
  useAppState,
} from "@/components/shell/AppStateProvider";
import { AirDataMode } from "@/lib/hooks/useAirQuality";
import {
  GeocodeCandidate,
  requestBrowserLocation,
  searchGeocodeCities,
} from "@/lib/location";

const SCENARIO_OPTIONS: Array<{ value: AirDataMode; label: string }> = [
  { value: "live", label: "Live data (Open-Meteo / CAMS)" },
  { value: "moderate", label: "Moderate (peak ~85 AQI)" },
  { value: "unhealthy", label: "Unhealthy (peak ~175 AQI)" },
  { value: "severe-smog", label: "Severe smog (peak ~320 AQI)" },
  { value: "hazardous", label: "Hazardous (peak ~420 AQI)" },
  { value: "manual", label: "Manual AQI entry" },
];

/**
 * Global status strip displaying current location, AQI badge, offline recovery
 * options, and an expandable city/scenario switcher.
 */
export function AirContextStrip() {
  const {
    location,
    setLocation,
    scenario,
    setScenario,
    manualAqi,
    setManualAqi,
    reading,
    airStatus,
    refreshAir,
    announce,
  } = useAppState();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<GeocodeCandidate[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState(String(manualAqi));

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCitySearching(true);
    setCityError(null);
    const res = await searchGeocodeCities(cityQuery);
    setCitySearching(false);

    if (!res.ok) {
      setCityError(res.error);
      setCityResults([]);
      return;
    }
    setCityResults(res.results);
    if (res.message) setCityError(res.message);
  };

  const handleUseGeolocation = async () => {
    setCityError(null);
    const res = await requestBrowserLocation();
    if (!res.ok) {
      setCityError(res.error);
      return;
    }
    setLocation(res.location);
    setScenario("live");
    announce(`Updated location to ${res.location.label}.`);
    setSwitcherOpen(false);
  };

  return (
    <div className="air-strip border-b border-rule bg-alt-surface/40 px-4 py-3 sm:px-6">
      <div className="mx-auto max-w-[1376px] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-ink">{location.label}</span>
            {reading ? (
              <AqiBadge aqi={reading.aqi} size="sm" />
            ) : (
              <span className="rounded-lg border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-secondary">
                {airStatus === "loading" ? "Loading AQI…" : "AQI unavailable"}
              </span>
            )}
            <span className="text-sm text-secondary">
              {scenarioLabel(scenario)}
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            aria-expanded={switcherOpen}
            onClick={() => setSwitcherOpen((o) => !o)}
          >
            {switcherOpen ? "Close panel" : "Change location or scenario"}
          </Button>
        </div>

        {scenario === "live" && airStatus === "offline" && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aqi-moderate-border bg-aqi-moderate-bg px-3 py-2 text-sm text-aqi-moderate-text"
          >
            <span>
              Live data is unavailable. Pick a scenario or enter the AQI you
              see.
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  refreshAir();
                  announce("Retrying live air quality fetch.");
                }}
              >
                Retry live data
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setScenario("severe-smog")}
              >
                Use Severe smog
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setScenario("manual")}
              >
                Enter manual AQI
              </Button>
            </div>
          </div>
        )}

        {switcherOpen && (
          <div className="rounded-card border border-rule bg-surface p-4">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-ink">
                  Change city or location
                </h2>
                <form
                  onSubmit={handleCitySearch}
                  className="flex flex-wrap items-end gap-2"
                >
                  <div className="min-w-[180px] flex-1">
                    <Field
                      label="City name"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder="e.g. Delhi, Gurugram, Lucknow"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={citySearching}
                  >
                    {citySearching ? "Searching…" : "Search"}
                  </Button>
                </form>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleUseGeolocation}
                >
                  Use my location
                </Button>

                {cityError && (
                  <p role="alert" className="text-sm text-aqi-unhealthy-text">
                    {cityError}
                  </p>
                )}

                {cityResults.length > 0 && (
                  <ul className="space-y-1.5" aria-label="Matching cities">
                    {cityResults.map((c, idx) => (
                      <li key={`${c.label}-${idx}`}>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full justify-start text-left"
                          onClick={() => {
                            setLocation(c);
                            setScenario("live");
                            setCityResults([]);
                            setCityQuery("");
                            setSwitcherOpen(false);
                            announce(`Location changed to ${c.label}.`);
                          }}
                        >
                          {c.label} ({c.latitude}, {c.longitude})
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-4">
                <Select
                  label="Air quality scenario"
                  value={scenario}
                  onChange={(e) => {
                    const next = e.target.value as AirDataMode;
                    setScenario(next);
                    announce(`Air mode changed to ${scenarioLabel(next)}.`);
                  }}
                  options={SCENARIO_OPTIONS}
                  helperText="Switch scenarios to preview how advice adapts during winter smog."
                />

                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[140px] flex-1">
                    <NumberField
                      label="Manual AQI"
                      min={0}
                      max={500}
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      helperText="Enter 0–500 from a local monitor."
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const val = Number(manualInput);
                      if (Number.isFinite(val)) {
                        setManualAqi(val);
                        setScenario("manual");
                        announce(`Manual AQI set to ${Math.round(val)}.`);
                      }
                    }}
                  >
                    Apply manual AQI
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
