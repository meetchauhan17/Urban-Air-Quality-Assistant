"use client";

import React, { useRef, useState } from "react";
import { ProfileSchema } from "@/lib/domain";
import { saveProfile } from "@/lib/storage/profileStore";
import { generateRoutine } from "@/lib/engine/routines";
import { indoorHacks, sizePurifier } from "@/lib/engine/indoor";
import { recommendAlternatives } from "@/lib/engine/alternatives";
import { commuteEmissionChange, exposureReduction } from "@/lib/engine/impact";
import { RequireProfile, scenarioLabel, useAppState } from "@/components/shell";
import { AqiBadge, Button, Callout, Card } from "@/components/ui";

const MAX_IMPORT_BYTES = 200 * 1024; // 200 KB

export default function SummaryPage() {
  return (
    <RequireProfile>
      <SummaryContent />
    </RequireProfile>
  );
}

function SummaryContent() {
  const {
    profile,
    effectiveProfile,
    location,
    scenario,
    reading,
    risk,
    windows,
    clearUserKey,
    announce,
  } = useAppState();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeReading = reading ?? {
    aqi: risk.aqi,
    category: "moderate" as const,
    time: new Date().toISOString(),
    source: "scenario" as const,
  };

  const routine = generateRoutine(effectiveProfile, risk, windows);
  const allRoutineActions = [
    ...routine.sections.morning,
    ...routine.sections.daytime,
    ...routine.sections.evening,
    ...routine.sections.night,
  ];
  const fiveKeyActions = allRoutineActions.slice(0, 5);
  const topIndoor = indoorHacks(
    effectiveProfile,
    activeReading,
    risk,
    windows
  ).slice(0, 3);
  const topAlternatives = recommendAlternatives(
    effectiveProfile,
    risk,
    3
  );
  const purifierSizing = sizePurifier({
    areaSqm: effectiveProfile.home.mainRoomAreaSqm,
    ceilingHeightM: effectiveProfile.home.ceilingHeightM,
    aqi: activeReading.aqi,
    hasPurifier: effectiveProfile.home.hasPurifier,
    existingCadrM3h: effectiveProfile.home.purifierCadrM3h,
  });

  // Representative combined impact preview for summary
  const targetMode =
    effectiveProfile.lifestyle.commuteMode === "car" ||
    effectiveProfile.lifestyle.commuteMode === "two-wheeler"
      ? "metro"
      : effectiveProfile.lifestyle.commuteMode;
  const commuteEst = commuteEmissionChange(effectiveProfile, targetMode);
  const exposureEst = exposureReduction({
    dailyOutdoorHours: effectiveProfile.lifestyle.dailyOutdoorHours,
    shiftToBestWindow: true,
    wearFittedN95Outdoors: risk.level >= 2,
    runAdequatePurifierIndoors: true,
  });

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const buildPlainTextPlan = (): string => {
    const lines = [
      `Urban Air Quality Assistant — Family & Household Plan`,
      `Location: ${location.label} | Date: ${todayFormatted}`,
      `Current Air: AQI ${activeReading.aqi} (${risk.categoryLabel}) · ${scenarioLabel(scenario)}`,
      `Headline: ${risk.headline}`,
      "",
      "5 Key Actions Today:",
      ...fiveKeyActions.map((a, i) => `${i + 1}. ${a.action} (${a.whenToDo})`),
      "",
      "Top 3 Indoor Actions:",
      ...topIndoor.map((h, i) => `${i + 1}. ${h.title}: ${h.action}`),
      `Purifier sizing for ${effectiveProfile.home.mainRoomAreaSqm} sqm room: ~${purifierSizing.requiredCadrM3h} m3/h (${purifierSizing.targetAch} ACH)`,
      "",
      "Top 3 Sustainable Alternatives:",
      ...topAlternatives.map(
        (a, i) => `${i + 1}. ${a.title} (${a.costBand} cost, ${a.effort} effort)`
      ),
      "",
      "Estimated Combined Impact (rough estimates, not guarantees):",
      `- Commute shift estimate: ${commuteEst.rangeLow}–${commuteEst.rangeHigh} ${commuteEst.unit}`,
      `- Indoor + outdoor exposure steps estimate: ${exposureEst.rangeLow}–${exposureEst.rangeHigh}% lower estimated exposure`,
      "",
      `Seek-care note: ${risk.seekCareNote}`,
      "Attribution: Air quality data: Open-Meteo, CAMS (Copernicus Atmosphere Monitoring Service).",
      "General guidance only, not medical advice.",
    ];
    return lines.join("\n");
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextPlan());
      announce("Plan copied as plain text.");
    } catch {
      setImportError("Clipboard copy failed. Please use Print or Export instead.");
    }
  };

  const handleExportProfile = () => {
    const validated = ProfileSchema.safeParse(effectiveProfile);
    if (!validated.success) return;
    const blob = new Blob([JSON.stringify(validated.data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "air-quality-profile.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    announce("Profile exported as JSON.");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMPORT_BYTES) {
      setImportError(
        "File is larger than 200 KB. Choose a valid profile JSON file."
      );
      e.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      if (new Blob([text]).size > MAX_IMPORT_BYTES) {
        setImportError("File exceeds 200 KB limit.");
        return;
      }
      const rawJson: unknown = JSON.parse(text);
      const parsed = ProfileSchema.safeParse(rawJson);
      if (!parsed.success) {
        setImportError(
          `Invalid profile format: ${
            parsed.error.issues[0]?.message ?? "schema mismatch"
          }`
        );
        return;
      }
      const saved = saveProfile(parsed.data);
      if (!saved.ok) {
        setImportError(saved.error);
        return;
      }
      setImportSuccess("Profile imported and saved.");
      announce("Profile imported.");
    } catch {
      setImportError("Could not parse JSON file. Please upload a valid profile export.");
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteAll = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("air-assistant:")) keysToRemove.push(k);
      }
      for (const k of keysToRemove) {
        window.localStorage.removeItem(k);
      }
      window.sessionStorage.removeItem("air-assistant:scenario:v1");
      window.sessionStorage.removeItem("air-assistant:manual-aqi:v1");
    } catch {
      // ignore
    }
    clearUserKey();
    // Notify profileStore listeners by dispatching storage or calling clear
    // Calling window.location or using store clear: let's import clearProfile directly
    setConfirmDelete(false);
    announce("All local data and session key deleted.");
    window.location.href = "/";
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-ink">
            Printable family &amp; household plan
          </h1>
          <p className="text-secondary">
            Print a one-page summary, copy as plain text for family chat, or
            back up / erase your local profile.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => window.print()}>
            Print this plan
          </Button>
          <Button variant="secondary" onClick={handleCopyText}>
            Copy as text
          </Button>
        </div>
      </div>

      {/* Printable One-Page Plan */}
      <Card as="section" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
          <div>
            <h2 className="text-2xl font-bold text-ink">
              Urban Air Quality Plan — {location.label}
            </h2>
            <p className="text-sm text-secondary">
              {todayFormatted} · {scenarioLabel(scenario)}
            </p>
          </div>
          <AqiBadge aqi={activeReading.aqi} size="md" />
        </div>

        <p className="text-base font-semibold text-ink">{risk.headline}</p>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-ink">
              5 key actions today
            </h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink">
              {fiveKeyActions.map((a) => (
                <li key={a.id}>
                  <span className="font-medium">{a.action}</span>{" "}
                  <span className="text-secondary">({a.whenToDo})</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-ink">
              Weekly routine essentials
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-secondary">
              <li>
                <strong className="text-ink">Morning:</strong>{" "}
                {routine.sections.morning[0]?.action ??
                  "Keep road-facing windows closed during rush hour."}
              </li>
              <li>
                <strong className="text-ink">Daytime:</strong>{" "}
                {routine.sections.daytime[0]?.action ??
                  "Air home only during the cleanest afternoon window."}
              </li>
              <li>
                <strong className="text-ink">Evening:</strong>{" "}
                {routine.sections.evening[0]?.action ??
                  "Close outer windows before sunset inversion."}
              </li>
              <li>
                <strong className="text-ink">Night:</strong>{" "}
                {routine.sections.night[0]?.action ??
                  "Protect clean sleeping room air overnight."}
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-ink">
              Top 3 indoor actions
            </h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink">
              {topIndoor.map((h) => (
                <li key={h.id}>
                  <strong>{h.title}:</strong>{" "}
                  <span className="text-secondary">{h.action}</span>
                </li>
              ))}
            </ol>
            <p className="text-xs text-secondary">
              Purifier sizing for {effectiveProfile.home.mainRoomAreaSqm} sqm
              room: ~{purifierSizing.requiredCadrM3h} m³/h (
              {purifierSizing.targetAch} ACH).
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-ink">
              Top 3 sustainable alternatives
            </h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink">
              {topAlternatives.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong>{" "}
                  <span className="text-secondary">
                    ({a.costBand} cost, {a.effort} effort)
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="rounded-lg border border-rule bg-ground p-4 text-sm">
          <h3 className="font-semibold text-ink">
            Combined impact estimates (rough ranges, not guarantees)
          </h3>
          <p className="mt-1 text-secondary">
            {commuteEst.value > 0
              ? `Commute shift estimate: ${commuteEst.rangeLow}–${commuteEst.rangeHigh} ${commuteEst.unit}. `
              : ""}
            Protective exposure steps estimate: {exposureEst.rangeLow}–
            {exposureEst.rangeHigh}% lower estimated daily PM2.5 exposure.
          </p>
        </div>

        <Callout tone="caution" title="When to seek care">
          <p>{risk.seekCareNote}</p>
        </Callout>

        <div className="border-t border-rule pt-3 text-xs text-secondary">
          <p>
            Air quality data: Open-Meteo, CAMS (Copernicus Atmosphere Monitoring
            Service). General guidance only, not medical advice.
          </p>
        </div>
      </Card>

      {/* Export / Import / Delete controls (hidden when printing) */}
      <Card as="section" className="no-print space-y-4">
        <h2 className="text-xl font-semibold text-ink">
          Manage your local profile data
        </h2>
        <p className="text-sm text-secondary">
          {profile
            ? `Profile last updated ${new Date(
                profile.updatedAt
              ).toLocaleString()}.`
            : "Viewing default profile."}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={handleExportProfile}>
            Export profile as JSON
          </Button>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Import profile JSON file"
              onChange={handleImportFile}
              className="sr-only"
            />
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Import profile JSON
            </Button>
          </div>
          {!confirmDelete ? (
            <Button
              variant="quiet"
              onClick={() => setConfirmDelete(true)}
            >
              Delete all my data
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg px-3 py-2">
              <span className="text-sm font-medium text-aqi-unhealthy-text">
                Remove saved profile, checklist, and session key?
              </span>
              <Button variant="primary" size="sm" onClick={handleDeleteAll}>
                Confirm delete
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
            </div>
          )}
        </div>

        {importError && (
          <p role="alert" className="text-sm font-medium text-aqi-unhealthy-text">
            {importError}
          </p>
        )}
        {importSuccess && (
          <p role="status" className="text-sm font-medium text-primary">
            {importSuccess}
          </p>
        )}
      </Card>
    </div>
  );
}
