"use client";

import React from "react";
import { HealthCondition, HouseholdMember, MemberRole } from "@/lib/domain";
import { Button, Checkbox, Select } from "@/components/ui";

const ROLE_OPTIONS = [
  { value: "infant", label: "Infant (under 2)" },
  { value: "child", label: "Child (2–12)" },
  { value: "teen", label: "Teenager (13–17)" },
  { value: "adult", label: "Adult (18–59)" },
  { value: "senior", label: "Older adult (60+)" },
];

const CONDITION_OPTIONS: Array<{ value: HealthCondition; label: string }> = [
  { value: "asthma", label: "Asthma" },
  { value: "copd", label: "COPD / chronic lung condition" },
  { value: "heart", label: "Heart condition" },
  { value: "pregnancy", label: "Pregnancy" },
  { value: "allergy", label: "Respiratory allergies" },
];

interface HouseholdStepProps {
  members: HouseholdMember[];
  hasPets: boolean;
  onMembersChange: React.Dispatch<React.SetStateAction<HouseholdMember[]>>;
  onHasPetsChange: (next: boolean) => void;
  addMemberBtnRef: React.RefObject<HTMLButtonElement>;
}

export function HouseholdStep({
  members,
  hasPets,
  onMembersChange,
  onHasPetsChange,
  addMemberBtnRef,
}: HouseholdStepProps) {
  return (
    <fieldset className="space-y-5">
      <legend className="text-xl font-semibold text-ink">
        Step 2 of 4: Household members
      </legend>
      <p className="text-sm text-secondary">
        Include everyone living in your home so sensitive-group thresholds
        adjust automatically (no names needed).
      </p>

      <div className="space-y-4">
        {members.map((member, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-lg border border-rule bg-ground p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-ink">Member {idx + 1}</span>
              {members.length > 1 && (
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() =>
                    onMembersChange((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove member {idx + 1}
                </Button>
              )}
            </div>

            <Select
              label={`Age group for member ${idx + 1}`}
              value={member.role}
              options={ROLE_OPTIONS}
              onChange={(e) => {
                const role = e.target.value as MemberRole;
                onMembersChange((prev) =>
                  prev.map((m, i) => (i === idx ? { ...m, role } : m)),
                );
              }}
            />

            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">
                Health sensitivities (if any)
              </p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {CONDITION_OPTIONS.map((cond) => {
                  const checked = member.conditions.includes(cond.value);
                  return (
                    <Checkbox
                      key={cond.value}
                      label={cond.label}
                      checked={checked}
                      onChange={(e) => {
                        const nextChecked = e.target.checked;
                        onMembersChange((prev) =>
                          prev.map((m, i) => {
                            if (i !== idx) return m;
                            const nextConds = nextChecked
                              ? [...m.conditions, cond.value]
                              : m.conditions.filter((c) => c !== cond.value);
                            return { ...m, conditions: nextConds };
                          }),
                        );
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>

      {members.length < 12 && (
        <Button
          ref={addMemberBtnRef}
          variant="secondary"
          onClick={() =>
            onMembersChange((prev) => [
              ...prev,
              { role: "child", conditions: [] },
            ])
          }
        >
          Add another household member
        </Button>
      )}

      <Checkbox
        label="We have indoor pets (dogs, cats, or birds)"
        checked={hasPets}
        onChange={(e) => onHasPetsChange(e.target.checked)}
        helperText="Helps remind you about pet dander and floor dust."
      />
    </fieldset>
  );
}
