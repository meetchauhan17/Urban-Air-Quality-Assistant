"use client";

import React, { useState } from "react";
import { Location, roundCoordinate } from "@/lib/domain";
import {
  GeocodeCandidate,
  requestBrowserLocation,
  searchGeocodeCities,
} from "@/lib/location";
import { Button, Field } from "@/components/ui";

const SAMPLE_CITIES: Location[] = [
  { label: "New Delhi, India", latitude: 28.61, longitude: 77.21 },
  { label: "Gurugram, Haryana, India", latitude: 28.46, longitude: 77.03 },
  { label: "Lucknow, Uttar Pradesh, India", latitude: 26.85, longitude: 80.95 },
  { label: "Mumbai, Maharashtra, India", latitude: 19.08, longitude: 72.88 },
  { label: "Bengaluru, Karnataka, India", latitude: 12.97, longitude: 77.59 },
];

interface LocationStepProps {
  location: Location;
  onChange: (next: Location) => void;
  labelError?: string;
  labelRef: React.RefObject<HTMLInputElement>;
  announce: (msg: string) => void;
}

export function LocationStep({
  location,
  onChange,
  labelError,
  labelRef,
  announce,
}: LocationStepProps) {
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<GeocodeCandidate[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [cityMsg, setCityMsg] = useState<string | null>(null);

  const handleCitySearch = async () => {
    setCitySearching(true);
    setCityMsg(null);
    const res = await searchGeocodeCities(cityQuery);
    setCitySearching(false);

    if (!res.ok) {
      setCityMsg(
        res.error === "Enter at least 2 characters to search."
          ? res.error
          : `${res.error} Pick a sample city below.`,
      );
      setCityResults([]);
      return;
    }
    setCityResults(res.results);
    if (res.message) setCityMsg(res.message);
  };

  const handleGeolocate = async () => {
    setCityMsg(null);
    const res = await requestBrowserLocation();
    if (!res.ok) {
      setCityMsg(res.error);
      return;
    }
    onChange(res.location);
    announce(`Location updated to ${res.location.label}.`);
  };

  return (
    <fieldset className="space-y-5">
      <legend className="text-xl font-semibold text-ink">
        Step 1 of 4: Your city or area
      </legend>

      <div className="space-y-2">
        <Field
          ref={labelRef}
          label="Selected city or area"
          value={location.label}
          onChange={(e) => onChange({ ...location, label: e.target.value })}
          error={labelError}
          helperText={`Coordinates saved rounded to ~1 km (${roundCoordinate(
            location.latitude,
          )}, ${roundCoordinate(location.longitude)}).`}
        />
      </div>

      <div className="space-y-2 border-t border-rule pt-4">
        <p className="text-sm font-medium text-ink">
          Search for a city (uses Open-Meteo geocoding)
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1">
            <Field
              label="Search city"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCitySearch();
                }
              }}
              placeholder="e.g. Noida, Patna, Ghaziabad"
            />
          </div>
          <Button
            variant="secondary"
            onClick={handleCitySearch}
            disabled={citySearching}
          >
            {citySearching ? "Searching…" : "Find city"}
          </Button>
        </div>
        {cityMsg && <p className="text-sm text-secondary">{cityMsg}</p>}
        {cityResults.length > 0 && (
          <ul className="space-y-1.5" aria-label="City search results">
            {cityResults.map((c, idx) => (
              <li key={`${c.label}-${idx}`}>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    onChange(c);
                    setCityResults([]);
                    announce(`Selected ${c.label}`);
                  }}
                >
                  {c.label}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-rule pt-4">
        <p className="text-sm text-secondary">
          Optional: use your device&apos;s location. Your browser will ask for
          permission; coordinates are rounded to 2 decimal places (about 1 km)
          before saving.
        </p>
        <Button variant="secondary" size="sm" onClick={handleGeolocate}>
          Use my location
        </Button>
      </div>

      <div className="space-y-2 border-t border-rule pt-4">
        <p className="text-sm font-medium text-ink">Or pick a sample city:</p>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_CITIES.map((c) => (
            <Button
              key={c.label}
              variant="secondary"
              size="sm"
              onClick={() => {
                onChange(c);
                announce(`Selected ${c.label}`);
              }}
            >
              {c.label.split(",")[0]}
            </Button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
