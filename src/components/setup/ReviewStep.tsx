"use client";

import React from "react";
import { HouseholdMember, Location, roundCoordinate } from "@/lib/domain";
import {
  HomeFormValues,
  LifestyleFormValues,
} from "@/components/setup/setupHelpers";

interface ReviewStepProps {
  location: Location;
  members: HouseholdMember[];
  hasPets: boolean;
  home: HomeFormValues;
  lifestyle: LifestyleFormValues;
}

export function ReviewStep({
  location,
  members,
  hasPets,
  home,
  lifestyle,
}: ReviewStepProps) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-ink">
        Review your profile before saving
      </h2>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-lg border border-rule bg-ground p-3">
          <dt className="font-semibold text-ink">Location</dt>
          <dd className="text-secondary">
            {location.label} ({roundCoordinate(location.latitude)},{" "}
            {roundCoordinate(location.longitude)})
          </dd>
        </div>
        <div className="rounded-lg border border-rule bg-ground p-3">
          <dt className="font-semibold text-ink">Household</dt>
          <dd className="text-secondary">
            {members.length} member(s): {members.map((m) => m.role).join(", ")}
            {hasPets ? " · with pets" : ""}
          </dd>
        </div>
        <div className="rounded-lg border border-rule bg-ground p-3">
          <dt className="font-semibold text-ink">Home</dt>
          <dd className="text-secondary">
            {home.type}, floor {home.floor}, {home.roomsCount} rooms, main room{" "}
            {home.mainRoomAreaSqm} sqm × {home.ceilingHeightM} m
          </dd>
        </div>
        <div className="rounded-lg border border-rule bg-ground p-3">
          <dt className="font-semibold text-ink">Lifestyle</dt>
          <dd className="text-secondary">
            Commute: {lifestyle.commuteMode} ({lifestyle.commuteKmOneWay} km),
            cooking: {lifestyle.cookingFuel}, heating: {lifestyle.heating},
            budget: {lifestyle.budget}
          </dd>
        </div>
      </dl>
    </div>
  );
}
