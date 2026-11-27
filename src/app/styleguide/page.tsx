"use client";

import React, { useState } from "react";
import {
  AqiBadge,
  Button,
  Callout,
  Card,
  Checkbox,
  Disclosure,
  Field,
  NumberField,
  RadioGroup,
  Select,
  Stat,
  Table,
} from "@/components/ui";

export default function StyleguidePage() {
  const [radioVal, setRadioVal] = useState("apartment");
  const [checked, setChecked] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-6">
      <header className="space-y-2 border-b border-rule pb-4">
        <h1 className="text-3xl font-bold text-ink">
          Design System Styleguide (Temporary)
        </h1>
        <p className="prose-width text-secondary">
          Light theme only, WCAG AA verified shades, 150ms colour transitions,
          and colour + text + shape encoding for all AQI levels.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">AQI Badges (6 bands)</h2>
        <div className="flex flex-wrap gap-3">
          <AqiBadge aqi={35} />
          <AqiBadge aqi={80} />
          <AqiBadge aqi={130} />
          <AqiBadge aqi={175} />
          <AqiBadge aqi={250} />
          <AqiBadge aqi={380} />
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <AqiBadge aqi={320} size="lg" />
          <AqiBadge aqi={45} size="sm" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Buttons</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary Action</Button>
          <Button variant="quiet">Quiet Action</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Callouts</h2>
        <div className="space-y-3">
          <Callout tone="info" title="Air Quality Data">
            Modelled data helps you plan your day; check local monitors when
            available.
          </Callout>
          <Callout tone="caution" title="Sensitive Groups">
            Children and older adults should reduce intense outdoor activity.
          </Callout>
          <Callout tone="warning" title="Severe Smog">
            Stay indoors where possible and wear a well-fitted N95/FFP2 if going
            outside.
          </Callout>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Form Controls</h2>
        <Card className="space-y-4">
          <Field
            label="City or neighbourhood"
            placeholder="e.g. Delhi, Gurugram"
            helperText="Stored at rounded city level only."
          />
          <Field
            label="Input with error"
            defaultValue="x"
            error="Please enter at least 2 characters."
          />
          <NumberField
            label="Room area"
            unit="sqm"
            defaultValue={20}
            helperText="Width multiplied by length."
          />
          <Select
            label="Commute mode"
            options={[
              { value: "metro", label: "Metro" },
              { value: "car", label: "Car" },
              { value: "walk", label: "Walk" },
            ]}
          />
          <Checkbox
            label="Windows face a busy road"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            helperText="Helps us advise when to keep windows closed."
          />
          <RadioGroup
            name="home-type"
            legend="Home type"
            value={radioVal}
            onChange={setRadioVal}
            options={[
              { value: "apartment", label: "Apartment" },
              { value: "independent-house", label: "Independent house" },
            ]}
          />
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Required CADR" value={270} unit="m³/h" note="5 ACH target" />
        <Stat label="Best window" value="2–4 pm" note="Lowest hourly AQI" />
        <Stat label="Estimated savings" value="420–680" unit="kg CO2e/yr" />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Disclosure & Table</h2>
        <Disclosure summary="Assumptions used for purifier sizing">
          Room volume = area × ceiling height. Unhealthy days target 5 air
          changes per hour.
        </Disclosure>
        <Table
          caption="US AQI Categories"
          columns={[
            { key: "range", header: "AQI Range" },
            { key: "category", header: "Category" },
            { key: "meaning", header: "Meaning" },
          ]}
          rows={[
            { range: "0–50", category: "Good", meaning: "Minimal risk" },
            { range: "51–100", category: "Moderate", meaning: "Acceptable" },
          ]}
        />
      </section>
    </div>
  );
}
