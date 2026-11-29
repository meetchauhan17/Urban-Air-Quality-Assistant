"use client";

import React from "react";
import { AQI_CATEGORIES } from "@/lib/engine/aqi";
import { MYTHS_AND_FACTS } from "@/lib/engine/indoor";
import {
  BIOMASS_TO_CLEAN_COOKING_ANNUAL,
  COMMUTE_EMISSION_FACTORS,
  EXPOSURE_MODEL,
  IDLING_FACTOR_PER_MIN,
} from "@/lib/data/factors";
import { AqiBadge, Callout, Card, Disclosure, Table } from "@/components/ui";

export default function LearnPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">
          How AQI, winter smog &amp; our estimates work
        </h1>
        <p className="prose-width text-secondary">
          Plain-language explanations of air quality categories, why winter smog
          traps pollution near the ground, common myths vs evidence, and the
          exact sources behind this app.
        </p>
      </div>

      {/* How AQI works */}
      <Card as="section" className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">How US AQI works</h2>
        <p className="prose-width text-base text-secondary">
          This app uses the <strong className="text-ink">US AQI</strong> scale
          provided by Open-Meteo and CAMS. Note that US AQI bands differ
          slightly from{" "}
          <strong className="text-ink">India&apos;s National AQI (NAQI)</strong>{" "}
          categories, and a nearby street-level pollution monitor may show a
          different reading than 11 km modelled satellite/weather data.
        </p>

        <Table
          caption="US Air Quality Index (AQI) categories used in this app"
          columns={[
            { key: "badge", header: "Category" },
            { key: "range", header: "US AQI Range" },
            { key: "meaning", header: "What it means" },
          ]}
          rows={AQI_CATEGORIES.map((c) => ({
            badge: (
              <AqiBadge
                aqi={c.minAqi === 0 ? 25 : c.minAqi + 10}
                size="sm"
                showNumber={false}
              />
            ),
            range:
              c.maxAqi !== null ? `${c.minAqi}–${c.maxAqi}` : `${c.minAqi}+`,
            meaning: c.shortMeaning,
          }))}
        />
      </Card>

      {/* Why winter smog is worse */}
      <Card as="section" className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">
          Why winter smog is worse
        </h2>
        <div className="prose-width space-y-2 text-base text-secondary">
          <p>
            During warmer months, sun-heated ground air rises and carries smoke
            and vehicle exhaust high into the atmosphere where winds scatter it.
          </p>
          <p>
            On cold winter nights and mornings, the ground cools rapidly while a
            layer of slightly warmer air sits above it — a{" "}
            <strong className="text-ink">temperature inversion</strong>. This
            warm lid traps cold, dense air at street level, holding tailpipe
            fumes, construction dust, wood/coal heating smoke, and open waste
            burning close to where families breathe.
          </p>
          <p>
            Because sunshine warms the ground by mid-afternoon, mixing often
            improves briefly between roughly 1 pm and 4 pm before cooling traps
            emissions again after sunset.
          </p>
        </div>
      </Card>

      {/* Myths and facts */}
      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-ink">Myths vs facts</h2>
        <div className="space-y-2.5">
          {MYTHS_AND_FACTS.map((item) => (
            <Disclosure key={item.id} summary={`Myth: "${item.myth}"`}>
              <div className="space-y-1.5">
                <p className="font-semibold text-ink">Fact: {item.fact}</p>
                <p className="text-sm text-secondary">{item.explanation}</p>
                <p className="text-xs text-secondary">
                  Basis: {item.sourceNote}
                </p>
              </div>
            </Disclosure>
          ))}
        </div>
      </section>

      {/* Sources and limits */}
      <Card as="section" className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Sources and limits</h2>
        <ul className="prose-width list-disc space-y-2 pl-5 text-sm text-secondary">
          <li>
            <strong className="text-ink">
              Air quality &amp; forecast data:
            </strong>{" "}
            Open-Meteo Air Quality API powered by Copernicus Atmosphere
            Monitoring Service (CAMS) global/regional models (~11 km grid
            resolution). Modelled grid averages cannot capture hyper-local
            roadside smoke or construction next door.
          </li>
          <li>
            <strong className="text-ink">Commute emission factors:</strong>{" "}
            {COMMUTE_EMISSION_FACTORS.car.source};{" "}
            {COMMUTE_EMISSION_FACTORS.metro.source}. Marked as rough estimates
            where fleet occupancy and electricity grid mixes vary.
          </li>
          <li>
            <strong className="text-ink">
              Idling &amp; cooking estimates:
            </strong>{" "}
            {IDLING_FACTOR_PER_MIN.source};{" "}
            {BIOMASS_TO_CLEAN_COOKING_ANNUAL.source}.
          </li>
          <li>
            <strong className="text-ink">Exposure model:</strong>{" "}
            {EXPOSURE_MODEL.source}.
          </li>
        </ul>
      </Card>

      <Callout tone="caution" title="General guidance, not medical advice">
        <p>
          This assistant provides general environmental and household exposure
          information. It is not a medical device or medical diagnosis. If
          anyone experiences breathing difficulty, chest pain, or worsening
          asthma/heart symptoms, seek medical care promptly.
        </p>
      </Callout>
    </div>
  );
}
