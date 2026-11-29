"use client";

import React from "react";
import {
  BudgetBand,
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  HeatingType,
} from "@/lib/domain";
import { Checkbox, NumberField, RadioGroup, Select } from "@/components/ui";
import { LifestyleFormValues } from "@/components/setup/setupHelpers";

interface LifestyleStepProps {
  values: LifestyleFormValues;
  onChange: React.Dispatch<React.SetStateAction<LifestyleFormValues>>;
  errors: Record<string, string>;
  refs: {
    commuteKmRef: React.RefObject<HTMLInputElement>;
    outdoorHrsRef: React.RefObject<HTMLInputElement>;
  };
}

export function LifestyleStep({
  values,
  onChange,
  errors,
  refs,
}: LifestyleStepProps) {
  const update = <K extends keyof LifestyleFormValues>(
    key: K,
    val: LifestyleFormValues[K],
  ) => onChange((prev) => ({ ...prev, [key]: val }));

  return (
    <fieldset className="space-y-4">
      <legend className="text-xl font-semibold text-ink">
        Step 4 of 4: Daily lifestyle
      </legend>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Main commute mode"
          value={values.commuteMode}
          onChange={(e) => update("commuteMode", e.target.value as CommuteMode)}
          options={[
            { value: "metro", label: "Metro / local train" },
            { value: "bus", label: "City bus" },
            { value: "car", label: "Private car" },
            { value: "two-wheeler", label: "Two-wheeler / scooter" },
            { value: "walk", label: "Walk" },
            { value: "cycle", label: "Cycle" },
            { value: "work-from-home", label: "Work from home" },
          ]}
        />
        <NumberField
          ref={refs.commuteKmRef}
          label="One-way commute distance"
          unit="km"
          min={0}
          max={100}
          value={values.commuteKmOneWay}
          onChange={(e) => update("commuteKmOneWay", e.target.value)}
          error={errors.commuteKmOneWay}
          helperText="Enter 0 if you work from home."
        />
        <Select
          label="Main cooking fuel"
          value={values.cookingFuel}
          onChange={(e) => update("cookingFuel", e.target.value as CookingFuel)}
          options={[
            { value: "lpg", label: "LPG cylinder" },
            { value: "piped-gas", label: "Piped natural gas" },
            { value: "induction", label: "Electric induction" },
            { value: "biomass", label: "Wood, dung, or crop biomass" },
          ]}
        />
        <Select
          label="Winter home heating"
          value={values.heating}
          onChange={(e) => update("heating", e.target.value as HeatingType)}
          options={[
            { value: "none", label: "No heater used" },
            { value: "electric", label: "Electric heater / blower" },
            { value: "gas", label: "Gas heater" },
            { value: "wood-or-coal", label: "Wood or coal brazier" },
          ]}
        />
        <Select
          label="Outdoor exercise habit"
          value={values.outdoorExerciseHabit}
          onChange={(e) =>
            update("outdoorExerciseHabit", e.target.value as ExerciseHabit)
          }
          options={[
            { value: "none", label: "Rarely / indoors only" },
            { value: "occasional", label: "Occasional outdoor walks" },
            { value: "daily", label: "Daily outdoor walk or run" },
          ]}
        />
        <NumberField
          ref={refs.outdoorHrsRef}
          label="Average time outdoors per day"
          unit="hours"
          step="0.5"
          min={0}
          max={12}
          value={values.dailyOutdoorHours}
          onChange={(e) => update("dailyOutdoorHours", e.target.value)}
          error={errors.dailyOutdoorHours}
        />
      </div>

      <Checkbox
        label="Someone in our home travels to school daily"
        checked={values.schoolRun}
        onChange={(e) => update("schoolRun", e.target.checked)}
      />

      <RadioGroup
        name="budget"
        legend="Budget comfort for air improvements"
        value={values.budget}
        onChange={(v) => update("budget", v as BudgetBand)}
        helperText="We never suggest purchases outside your comfort band."
        options={[
          {
            value: "low",
            label: "Low / zero-cost focus",
            helperText: "Prioritises free habits and low-cost sealing.",
          },
          {
            value: "medium",
            label: "Medium",
            helperText:
              "Includes draught sealing, masks, or mid-cost upgrades.",
          },
          {
            value: "high",
            label: "Flexible",
            helperText: "Includes HEPA purifiers or appliance switches.",
          },
        ]}
      />
    </fieldset>
  );
}
