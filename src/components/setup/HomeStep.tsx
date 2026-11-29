"use client";

import React from "react";
import { HomeType } from "@/lib/domain";
import { Checkbox, NumberField, RadioGroup } from "@/components/ui";
import { HomeFormValues } from "@/components/setup/setupHelpers";

interface HomeStepProps {
  values: HomeFormValues;
  onChange: React.Dispatch<React.SetStateAction<HomeFormValues>>;
  errors: Record<string, string>;
  refs: {
    floorRef: React.RefObject<HTMLInputElement>;
    roomsRef: React.RefObject<HTMLInputElement>;
    areaRef: React.RefObject<HTMLInputElement>;
    ceilingRef: React.RefObject<HTMLInputElement>;
    cadrRef: React.RefObject<HTMLInputElement>;
  };
}

export function HomeStep({ values, onChange, errors, refs }: HomeStepProps) {
  const update = <K extends keyof HomeFormValues>(
    key: K,
    val: HomeFormValues[K],
  ) => onChange((prev) => ({ ...prev, [key]: val }));

  return (
    <fieldset className="space-y-4">
      <legend className="text-xl font-semibold text-ink">
        Step 3 of 4: Your home
      </legend>

      <RadioGroup
        name="home-type"
        legend="Home type"
        value={values.type}
        onChange={(v) => update("type", v as HomeType)}
        options={[
          { value: "apartment", label: "Apartment / flat" },
          { value: "independent-house", label: "Independent house" },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NumberField
          ref={refs.floorRef}
          label="Floor number"
          min={0}
          max={60}
          value={values.floor}
          onChange={(e) => update("floor", e.target.value)}
          error={errors.floor}
          helperText="0 for ground floor."
        />
        <NumberField
          ref={refs.roomsRef}
          label="Number of rooms"
          min={1}
          max={10}
          value={values.roomsCount}
          onChange={(e) => update("roomsCount", e.target.value)}
          error={errors.roomsCount}
        />
        <NumberField
          ref={refs.areaRef}
          label="Main bedroom or living area"
          unit="sqm"
          min={5}
          max={80}
          value={values.mainRoomAreaSqm}
          onChange={(e) => update("mainRoomAreaSqm", e.target.value)}
          error={errors.mainRoomAreaSqm}
          helperText="Used to calculate required purifier airflow."
        />
        <NumberField
          ref={refs.ceilingRef}
          label="Ceiling height"
          unit="m"
          step="0.1"
          min={2}
          max={4}
          value={values.ceilingHeightM}
          onChange={(e) => update("ceilingHeightM", e.target.value)}
          error={errors.ceilingHeightM}
          helperText="Typical urban ceiling is 2.7 to 3.0 m."
        />
      </div>

      <Checkbox
        label="Main windows face a busy road"
        checked={values.windowsFacingRoad}
        onChange={(e) => update("windowsFacingRoad", e.target.checked)}
      />
      <Checkbox
        label="Kitchen has a working exhaust fan or chimney"
        checked={values.hasExhaustFanInKitchen}
        onChange={(e) => update("hasExhaustFanInKitchen", e.target.checked)}
      />
      <Checkbox
        label="We own a HEPA air purifier"
        checked={values.hasPurifier}
        onChange={(e) => update("hasPurifier", e.target.checked)}
      />

      {values.hasPurifier && (
        <NumberField
          ref={refs.cadrRef}
          label="Purifier CADR (if known)"
          unit="m³/h"
          min={0}
          max={1000}
          value={values.purifierCadr}
          onChange={(e) => update("purifierCadr", e.target.value)}
          error={errors.purifierCadrM3h}
          helperText="CADR (Clean Air Delivery Rate) is how many cubic metres of filtered air a purifier delivers per hour. Leave blank if unsure."
        />
      )}
    </fieldset>
  );
}
