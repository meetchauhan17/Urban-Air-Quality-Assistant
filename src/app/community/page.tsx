"use client";

import React, { useEffect, useRef, useState } from "react";
import { ALTERNATIVES_CATALOG } from "@/lib/data/alternatives";
import { communityEffect } from "@/lib/engine/impact";
import { buildContext } from "@/lib/engine/context";
import { RequireProfile, useAppState } from "@/components/shell";
import {
  Button,
  Callout,
  Card,
  Checkbox,
  Disclosure,
  NumberField,
  RadioGroup,
  Select,
  Table,
} from "@/components/ui";

interface NoticeResponse {
  notice: string;
  source: "ai-server" | "ai-user" | "fallback";
}

const COMMUNITY_CATALOG_ITEMS = ALTERNATIVES_CATALOG.filter(
  (a) =>
    a.area === "community" ||
    a.area === "waste" ||
    (a.whoCanDoIt && a.whoCanDoIt.length > 0),
);

export default function CommunityPage() {
  return (
    <RequireProfile>
      <CommunityContent />
    </RequireProfile>
  );
}

function CommunityContent() {
  const {
    effectiveProfile,
    reading,
    forecast,
    risk,
    windows,
    callAiApi,
    announce,
  } = useAppState();

  const [participantsStr, setParticipantsStr] = useState("20");
  const [audience, setAudience] = useState<
    "neighbours" | "school" | "workplace" | "rwa"
  >("neighbours");
  const [tone, setTone] = useState<"friendly" | "formal">("friendly");
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([
    "waste-no-leaf-trash-burning",
    "commute-stop-idling",
  ]);
  const [noticeText, setNoticeText] = useState<string>("");
  const [noticeSource, setNoticeSource] = useState<
    "ai-server" | "ai-user" | "fallback" | null
  >(null);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const parsedParticipants = Number(participantsStr);
  const participants =
    Number.isFinite(parsedParticipants) && parsedParticipants >= 1
      ? Math.min(500, Math.round(parsedParticipants))
      : 20;

  const carpoolEst = communityEffect(
    participants,
    "carpool",
    Math.max(5, effectiveProfile.lifestyle.commuteKmOneWay),
  );
  const noBurnEst = communityEffect(participants, "no-burning");

  const toggleAction = (id: string) => {
    setSelectedActionIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  const handleGenerate = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setGenerating(true);
    setErrorMsg(null);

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

    const res = await callAiApi<NoticeResponse>(
      "/api/notice",
      {
        audience,
        tone,
        actions: selectedActionIds,
        context: ctx,
      },
      controller.signal,
    );

    if (controller.signal.aborted) return;
    setGenerating(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setNoticeText(res.data.notice);
    setNoticeSource(res.data.source);
    announce("Community notice generated.");
  };

  const handleCopy = async () => {
    if (!noticeText) return;
    try {
      await navigator.clipboard.writeText(noticeText);
      announce("Copied");
    } catch {
      setErrorMsg(
        "Clipboard copy was blocked; select the text and copy manually.",
      );
    }
  };

  const handleDownload = () => {
    if (!noticeText) return;
    const blob = new Blob([noticeText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clean-air-notice-${audience}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    announce("Notice downloaded as text file.");
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">
          Community actions &amp; notices
        </h1>
        <p className="prose-width text-secondary">
          Urban smog comes from shared sources — vehicle traffic, open waste and
          leaf burning, roadside dust, and solid-fuel heating. Coordinating even
          a handful of households in an apartment block, school, or office cuts
          local smoke and peak-hour exhaust noticeably.
        </p>
      </div>

      {/* Participant scaling & community impact */}
      <Card as="section" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-ink">
              What {participants} households together can cut
            </h2>
            <p className="text-sm text-secondary">
              Adjust the number of participating neighbours, colleagues, or
              school families.
            </p>
          </div>
          <div className="w-48">
            <NumberField
              label="Participating households"
              min={1}
              max={500}
              value={participantsStr}
              onChange={(e) => setParticipantsStr(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-rule bg-ground p-4">
            <h3 className="font-semibold text-ink">{carpoolEst.title}</h3>
            <p className="text-lg font-bold text-primary">
              Estimated: {carpoolEst.rangeLow.toLocaleString()}–
              {carpoolEst.rangeHigh.toLocaleString()} {carpoolEst.unit}
            </p>
            <p className="text-sm text-secondary">{carpoolEst.explain}</p>
            <Disclosure summary="Assumptions & source">
              <ul className="list-disc space-y-1 pl-5 text-xs">
                {carpoolEst.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
                <li>{carpoolEst.sources.join("; ")}</li>
              </ul>
            </Disclosure>
          </div>

          <div className="space-y-2 rounded-lg border border-rule bg-ground p-4">
            <h3 className="font-semibold text-ink">{noBurnEst.title}</h3>
            <p className="text-lg font-bold text-primary">
              Estimated: {noBurnEst.rangeLow.toLocaleString()}–
              {noBurnEst.rangeHigh.toLocaleString()} {noBurnEst.unit}
            </p>
            <p className="text-sm text-secondary">{noBurnEst.explain}</p>
            <Disclosure summary="Assumptions & source">
              <ul className="list-disc space-y-1 pl-5 text-xs">
                {noBurnEst.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
                <li>{noBurnEst.sources.join("; ")}</li>
              </ul>
            </Disclosure>
          </div>
        </div>
      </Card>

      {/* Notice Generator */}
      <Card as="section" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-ink">
            Community notice generator
          </h2>
          <p className="text-sm text-secondary">
            Tick up to 6 actions (currently {selectedActionIds.length} of 6) to
            create a ready-to-send plain-text message for your group.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label="Audience"
            value={audience}
            onChange={(e) =>
              setAudience(
                e.target.value as "neighbours" | "school" | "workplace" | "rwa",
              )
            }
            options={[
              { value: "neighbours", label: "Neighbours / Apartment group" },
              { value: "rwa", label: "Resident Welfare Association (RWA)" },
              { value: "school", label: "School & parents" },
              { value: "workplace", label: "Workplace / office team" },
            ]}
          />

          <RadioGroup
            name="notice-tone"
            legend="Tone"
            value={tone}
            onChange={(v) => setTone(v as "friendly" | "formal")}
            options={[
              { value: "friendly", label: "Friendly" },
              { value: "formal", label: "Formal notice" },
            ]}
          />
        </div>

        <fieldset className="space-y-2 border-t border-rule pt-4">
          <legend className="text-base font-medium text-ink">
            Select actions to include (max 6)
          </legend>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {COMMUNITY_CATALOG_ITEMS.map((item) => {
              const checked = selectedActionIds.includes(item.id);
              const disabled = !checked && selectedActionIds.length >= 6;
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-rule bg-ground p-3"
                >
                  <Checkbox
                    label={item.title}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggleAction(item.id)}
                    helperText={`Effort: ${item.effort} · Who: ${(
                      item.whoCanDoIt ?? ["resident"]
                    ).join(", ")}`}
                  />
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? "Generating…" : "Generate notice"}
          </Button>
          {noticeSource && (
            <span className="text-sm font-semibold text-primary">
              {noticeSource === "fallback"
                ? "Built from built-in notice template (AI is off)"
                : "Written by AI"}
            </span>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-3 text-sm text-aqi-unhealthy-text"
          >
            {errorMsg}
          </div>
        )}

        {noticeText && (
          <div className="space-y-3 border-t border-rule pt-4">
            <label
              htmlFor="generated-notice"
              className="block text-base font-medium text-ink"
            >
              Ready-to-send notice (plain text)
            </label>
            <textarea
              id="generated-notice"
              readOnly
              rows={9}
              value={noticeText}
              className="w-full rounded-lg border border-rule bg-ground p-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleCopy}>
                Copy
              </Button>
              <Button variant="secondary" onClick={handleDownload}>
                Download as .txt
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Report open burning callout */}
      <Callout tone="caution" title="Report open burning or uncovered dust">
        <p>
          If you see repeated open burning of garbage, dry leaves, or plastic,
          or uncovered demolition and sand piles, contact your local municipal
          corporation&apos;s sanitation wing or state pollution control board
          through their official city grievance portal or helpline.
        </p>
      </Callout>

      {/* School & Workplace guidance by AQI band */}
      <section className="space-y-2">
        <Table
          caption="Simple school and workplace rules by US AQI band"
          columns={[
            { key: "band", header: "US AQI Band" },
            { key: "school", header: "School guidance" },
            { key: "workplace", header: "Workplace guidance" },
          ]}
          rows={[
            {
              band: "0–100 (Good / Moderate)",
              school:
                "Normal outdoor play and assemblies; keep bus engines off while parked.",
              workplace:
                "Normal commute and site work; encourage carpools and transit.",
            },
            {
              band: "101–150 (Sensitive Groups)",
              school:
                "Allow breaks for children with asthma; avoid idling at pickup gates.",
              workplace:
                "Encourage carpooling/transit; offer indoor options for sensitive staff.",
            },
            {
              band: "151–200 (Unhealthy)",
              school:
                "Move sports and long recess indoors; consider fitted N95/FFP2 masks during transit.",
              workplace:
                "Shift outdoor errands to midday; stop on-site dust or leaf burning.",
            },
            {
              band: "201+ (Very Unhealthy / Hazardous)",
              school:
                "Keep all physical education indoors with doors and windows closed.",
              workplace:
                "Support work-from-home or staggered shifts where possible; provide fitted N95/FFP2 masks for outdoor staff.",
            },
          ]}
        />
      </section>
    </div>
  );
}
