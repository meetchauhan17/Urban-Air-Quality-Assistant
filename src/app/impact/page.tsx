"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CommuteMode, CookingFuel } from "@/lib/domain";
import { ALTERNATIVES_CATALOG } from "@/lib/data/alternatives";
import { compareScenarios } from "@/lib/engine/impact";
import { RequireProfile, useAppState } from "@/components/shell";
import {
  Callout,
  Card,
  Checkbox,
  Disclosure,
  RadioGroup,
  Select,
} from "@/components/ui";

const VALID_ALT_IDS = new Set(ALTERNATIVES_CATALOG.map((a) => a.id));

export default function ImpactPage() {
  return (
    <RequireProfile>
      <Suspense
        fallback={
          <div className="p-4 text-secondary">Loading impact comparison…</div>
        }
      >
        <ImpactContent />
      </Suspense>
    </RequireProfile>
  );
}

function ImpactContent() {
  const { effectiveProfile } = useAppState();
  const searchParams = useSearchParams();
  const altParam = searchParams.get("alt");

  const [newCommuteMode, setNewCommuteMode] = useState<CommuteMode>(
    effectiveProfile.lifestyle.commuteMode
  );
  const [idlingMinutes, setIdlingMinutes] = useState<string>("0");
  const [newCookingFuel, setNewCookingFuel] = useState<CookingFuel>(
    effectiveProfile.lifestyle.cookingFuel
  );
  const [shiftToWindow, setShiftToWindow] = useState<boolean>(false);
  const [wearN95, setWearN95] = useState<boolean>(false);
  const [runPurifier, setRunPurifier] = useState<boolean>(false);
  const [communityAction, setCommunityAction] = useState<
    "carpool" | "no-burning"
  >("carpool");
  const [communityParticipants, setCommunityParticipants] =
    useState<string>("0");

  // Sync baseline commute/fuel when profile updates (e.g. Load Demo Family) without ?alt= override
  useEffect(() => {
    if (altParam) return;
    setNewCommuteMode(effectiveProfile.lifestyle.commuteMode);
    setNewCookingFuel(effectiveProfile.lifestyle.cookingFuel);
  }, [
    altParam,
    effectiveProfile.updatedAt,
    effectiveProfile.lifestyle.commuteMode,
    effectiveProfile.lifestyle.cookingFuel,
  ]);

  // Apply ?alt= query param if it matches a valid catalog ID or impactKey
  useEffect(() => {
    if (!altParam) return;
    const item = VALID_ALT_IDS.has(altParam)
      ? ALTERNATIVES_CATALOG.find((a) => a.id === altParam)
      : ALTERNATIVES_CATALOG.find((a) => a.impactKey === altParam);
    const key = item?.impactKey ?? altParam;

    if (key === "commute-metro") setNewCommuteMode("metro");
    else if (key === "commute-bus") setNewCommuteMode("bus");
    else if (key === "commute-walk-cycle") setNewCommuteMode("cycle");
    else if (key === "no-idling") setIdlingMinutes("10");
    else if (key === "cooking-clean") setNewCookingFuel("induction");
    else if (key === "community-carpool") {
      setCommunityAction("carpool");
      setCommunityParticipants("20");
    } else if (key === "community-no-burning") {
      setCommunityAction("no-burning");
      setCommunityParticipants("20");
    } else if (altParam === "household-indoor-exercise") {
      setShiftToWindow(true);
    } else if (altParam === "household-clean-bedroom") {
      setRunPurifier(true);
    }
  }, [altParam]);

  const items = compareScenarios(effectiveProfile, {
    newCommuteMode,
    idlingMinutesSavedPerDay: Number(idlingMinutes),
    newCookingFuel,
    exposureChoices: {
      dailyOutdoorHours: effectiveProfile.lifestyle.dailyOutdoorHours,
      shiftToBestWindow: shiftToWindow,
      wearFittedN95Outdoors: wearN95,
      runAdequatePurifierIndoors: runPurifier,
    },
    communityAction,
    communityParticipants: Number(communityParticipants),
  });

  const emissionItems = items.filter((i) => i.unitGroup === "emissions");
  const exposureItems = items.filter((i) => i.unitGroup === "exposure");

  const maxEmission = Math.max(
    1,
    ...emissionItems.map((i) => Math.max(0, i.rangeHigh))
  );

  // Combined personal emissions plan:
  // If user switches away from car/two-wheeler to zero-tailpipe or transit, don't double-count idling savings.
  const commuteItem = emissionItems.find((i) => i.id === "commute-change");
  const idlingItem = emissionItems.find((i) => i.id === "idling-savings");
  const cookingItem = emissionItems.find((i) => i.id === "cooking-change");

  const switchedOffPrivateVehicle =
    (effectiveProfile.lifestyle.commuteMode === "car" ||
      effectiveProfile.lifestyle.commuteMode === "two-wheeler") &&
    newCommuteMode !== effectiveProfile.lifestyle.commuteMode;

  const personalEmissionLow =
    Math.max(0, commuteItem?.rangeLow ?? 0) +
    (switchedOffPrivateVehicle ? 0 : Math.max(0, idlingItem?.rangeLow ?? 0)) +
    Math.max(0, cookingItem?.rangeLow ?? 0);

  const personalEmissionHigh =
    Math.max(0, commuteItem?.rangeHigh ?? 0) +
    (switchedOffPrivateVehicle ? 0 : Math.max(0, idlingItem?.rangeHigh ?? 0)) +
    Math.max(0, cookingItem?.rangeHigh ?? 0);

  const exposureSummary = exposureItems[0];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">
          See what a change would do
        </h1>
        <p className="prose-width text-secondary">
          These figures are estimated ranges rather than exact measurements, so
          you can compare choices honestly. Every assumption and published
          emission source is shown beneath each result.
        </p>
      </div>

      {/* What-if Picker */}
      <Card as="section" className="space-y-6">
        <h2 className="text-xl font-semibold text-ink">
          Pick changes to test
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label={`Commute mode (currently ${effectiveProfile.lifestyle.commuteMode}, ${effectiveProfile.lifestyle.commuteKmOneWay} km)`}
            value={newCommuteMode}
            onChange={(e) => setNewCommuteMode(e.target.value as CommuteMode)}
            options={[
              { value: "car", label: "Private car" },
              { value: "two-wheeler", label: "Two-wheeler" },
              { value: "bus", label: "City bus" },
              { value: "metro", label: "Metro / local rail" },
              { value: "walk", label: "Walk" },
              { value: "cycle", label: "Cycle" },
              { value: "work-from-home", label: "Work from home" },
            ]}
          />

          <Select
            label="Cut daily engine idling"
            value={idlingMinutes}
            onChange={(e) => setIdlingMinutes(e.target.value)}
            options={[
              { value: "0", label: "No change (0 min/day)" },
              { value: "5", label: "5 minutes less/day" },
              { value: "10", label: "10 minutes less/day" },
              { value: "15", label: "15 minutes less/day" },
              { value: "20", label: "20 minutes less/day" },
            ]}
          />

          <Select
            label={`Cooking fuel (currently ${effectiveProfile.lifestyle.cookingFuel})`}
            value={newCookingFuel}
            onChange={(e) => setNewCookingFuel(e.target.value as CookingFuel)}
            options={[
              { value: "lpg", label: "LPG cylinder" },
              { value: "piped-gas", label: "Piped natural gas" },
              { value: "induction", label: "Electric induction" },
              { value: "biomass", label: "Biomass (wood / dung)" },
            ]}
          />

          <Select
            label="Neighbours joining a community action"
            value={communityParticipants}
            onChange={(e) => setCommunityParticipants(e.target.value)}
            options={[
              { value: "0", label: "0 households (just my home)" },
              { value: "10", label: "10 households" },
              { value: "20", label: "20 households" },
              { value: "50", label: "50 households" },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-rule pt-4 md:grid-cols-2">
          <div className="space-y-1">
            <p className="text-base font-medium text-ink">
              Personal exposure protection steps
            </p>
            <Checkbox
              label="Shift outdoor errands/exercise to the cleanest window"
              checked={shiftToWindow}
              onChange={(e) => setShiftToWindow(e.target.checked)}
            />
            <Checkbox
              label="Wear a well-fitted N95/FFP2 mask outdoors"
              checked={wearN95}
              onChange={(e) => setWearN95(e.target.checked)}
            />
            <Checkbox
              label="Run an adequately sized HEPA purifier in a closed room"
              checked={runPurifier}
              onChange={(e) => setRunPurifier(e.target.checked)}
            />
          </div>

          <RadioGroup
            name="community-action"
            legend="Community action type"
            value={communityAction}
            onChange={(v) =>
              setCommunityAction(v as "carpool" | "no-burning")
            }
            options={[
              {
                value: "carpool",
                label: "Shared neighbourhood carpool",
                helperText: "Assumes households share rides on daily commutes.",
              },
              {
                value: "no-burning",
                label: "Stop open leaf and waste burning",
                helperText:
                  "Removes dense local smoke plumes across the ward.",
              },
            ]}
          />
        </div>
      </Card>

      {/* Combined Plan Summary */}
      <Card as="section" className="space-y-3 border-primary">
        <h2 className="text-xl font-semibold text-ink">Your combined plan</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-rule bg-ground p-4">
            <p className="text-sm font-medium text-secondary">
              Estimated household emissions reduction
            </p>
            <p className="mt-1 text-2xl font-bold text-ink">
              {personalEmissionLow.toLocaleString()}–
              {personalEmissionHigh.toLocaleString()} kg CO2e/year
            </p>
            <p className="mt-1 text-xs text-secondary">
              {switchedOffPrivateVehicle
                ? "Note: idling savings are excluded from the total because switching your vehicle mode already removes your driving idling."
                : "Sum of independent personal commute, idling, and cooking estimates (community savings are shown separately below)."}
            </p>
          </div>
          <div className="rounded-lg border border-rule bg-ground p-4">
            <p className="text-sm font-medium text-secondary">
              Estimated daily PM2.5 exposure reduction
            </p>
            <p className="mt-1 text-2xl font-bold text-ink">
              {exposureSummary
                ? `${exposureSummary.rangeLow}–${exposureSummary.rangeHigh}%`
                : "0%"}
            </p>
            <p className="mt-1 text-xs text-secondary">
              Time-weighted 24-hour estimate; individual exposure varies with
              mask seal and room airtightness.
            </p>
          </div>
        </div>
      </Card>

      {/* Separate visual bar charts (never mix units) */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card as="section" className="space-y-4">
          <h2 className="text-lg font-semibold text-ink">
            Cuts emissions (kg CO2e per year)
          </h2>
          <div className="space-y-3">
            {emissionItems.map((item) => {
              const pct = Math.max(
                0,
                Math.min(100, (Math.max(0, item.value) / maxEmission) * 100)
              );
              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{item.title}</span>
                    <span className="text-secondary">
                      {item.rangeLow.toLocaleString()}–
                      {item.rangeHigh.toLocaleString()} kg CO2e/yr
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-3 w-full overflow-hidden rounded bg-ground border border-rule"
                  >
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card as="section" className="space-y-4">
          <h2 className="text-lg font-semibold text-ink">
            Cuts your exposure (percent range)
          </h2>
          <div className="space-y-3">
            {exposureItems.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="font-medium text-ink">{item.title}</span>
                  <span className="text-secondary">
                    {item.rangeLow}–{item.rangeHigh}% lower (estimated)
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-3 w-full overflow-hidden rounded bg-ground border border-rule"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${Math.min(100, item.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Detailed cards sorted by size */}
      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-ink">
          Detailed estimates &amp; assumptions
        </h2>
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id} as="article" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                <span className="rounded border border-rule bg-ground px-2.5 py-0.5 text-xs font-semibold text-secondary">
                  Confidence:{" "}
                  {item.indicative ? "rough estimate" : "moderate estimate"}
                </span>
              </div>

              <p className="text-xl font-bold text-primary">
                Estimated: {item.rangeLow.toLocaleString()}–
                {item.rangeHigh.toLocaleString()} {item.unit}
              </p>
              <p className="prose-width text-base text-ink">{item.explain}</p>
              {item.qualitativeNote && (
                <p className="text-sm font-medium text-secondary">
                  {item.qualitativeNote}
                </p>
              )}

              <Disclosure summary="Assumptions and sources">
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {item.assumptions.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                  <li>
                    <strong>Sources:</strong> {item.sources.join("; ")}
                  </li>
                </ul>
              </Disclosure>
            </Card>
          ))}
        </div>
      </section>

      <Callout tone="info" title="Honest estimates, not medical promises">
        <p>
          Lower exposure reduces particle intake, which supports respiratory
          comfort, but we cannot predict or promise individual health outcomes.{" "}
          <Link href="/learn" className="font-semibold underline">
            Learn how AQI and our emission factors work
          </Link>
          .
        </p>
      </Callout>
    </div>
  );
}
