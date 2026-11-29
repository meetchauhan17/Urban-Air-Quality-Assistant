import { CommuteMode, CookingFuel, Profile } from "@/lib/domain";
import {
  ASSUMED_WORKING_DAYS_PER_YEAR,
  BIOMASS_TO_CLEAN_COOKING_ANNUAL,
  COMMUTE_EMISSION_FACTORS,
  EXPOSURE_MODEL,
  IDLING_FACTOR_PER_MIN,
  STOP_OPEN_BURNING_ANNUAL,
} from "@/lib/data/factors";

export type ImpactConfidence = "indicative" | "moderate";
export type ImpactUnitGroup = "emissions" | "exposure";

export interface ImpactEstimate {
  id: string;
  title: string;
  unitGroup: ImpactUnitGroup;
  value: number;
  unit: string;
  rangeLow: number;
  rangeHigh: number;
  assumptions: string[];
  sources: string[];
  confidence: ImpactConfidence;
  indicative: boolean;
  explain: string;
  qualitativeNote?: string;
}

export interface ExposureChoices {
  dailyOutdoorHours: number;
  shiftToBestWindow: boolean;
  wearFittedN95Outdoors: boolean;
  runAdequatePurifierIndoors: boolean;
}

function clampOrdered(
  a: number,
  b: number,
  c: number,
): [number, number, number] {
  const sorted = [a, b, c].sort((x, y) => x - y);
  return [sorted[0], sorted[1], sorted[2]];
}

/**
 * Estimates yearly kg CO2e change (positive = savings) when switching commute mode.
 */
export function commuteEmissionChange(
  profile: Profile,
  newMode: CommuteMode,
): ImpactEstimate {
  const currentMode = profile.lifestyle.commuteMode;
  const oneWayKm = profile.lifestyle.commuteKmOneWay;
  const roundTripKmYear = oneWayKm * 2 * ASSUMED_WORKING_DAYS_PER_YEAR;

  const curFactor = COMMUTE_EMISSION_FACTORS[currentMode];
  const nextFactor = COMMUTE_EMISSION_FACTORS[newMode];

  if (currentMode === newMode || oneWayKm === 0) {
    return {
      id: "commute-change",
      title: "Commute mode change",
      unitGroup: "emissions",
      value: 0,
      unit: "kg CO2e/year",
      rangeLow: 0,
      rangeHigh: 0,
      assumptions: [
        `No change from current commute (${currentMode}, ${oneWayKm} km one way).`,
      ],
      sources: [curFactor.source],
      confidence: "moderate",
      indicative: false,
      explain:
        "No commute change selected, so estimated yearly emissions change is 0 kg CO2e.",
    };
  }

  const rawMid = Math.round(
    (curFactor.value - nextFactor.value) * roundTripKmYear,
  );
  const rawLow = Math.round(
    (curFactor.low - nextFactor.high) * roundTripKmYear,
  );
  const rawHigh = Math.round(
    (curFactor.high - nextFactor.low) * roundTripKmYear,
  );

  // If moving to a lower-emission mode, ensure range stays sensible around positive savings
  const lowBound =
    rawMid >= 0
      ? Math.max(0, Math.min(rawLow, rawMid))
      : Math.min(rawLow, rawMid);
  const highBound = Math.max(rawHigh, rawMid);
  const [rangeLow, value, rangeHigh] = clampOrdered(
    lowBound,
    rawMid,
    highBound,
  );

  const indicative = curFactor.indicative || nextFactor.indicative;
  const actionVerb =
    value >= 0 ? "saves about" : "could increase emissions by about";

  return {
    id: "commute-change",
    title: `Switch commute from ${currentMode} to ${newMode}`,
    unitGroup: "emissions",
    value,
    unit: "kg CO2e/year",
    rangeLow,
    rangeHigh,
    assumptions: [
      `Round-trip distance: ${oneWayKm} km × 2 = ${oneWayKm * 2} km/day.`,
      `Assumed ${ASSUMED_WORKING_DAYS_PER_YEAR} commuting days per year (~5 days/week for 48 weeks).`,
      `${currentMode} factor: ${curFactor.low}–${curFactor.high} ${curFactor.unit}; ${newMode} factor: ${nextFactor.low}–${nextFactor.high} ${nextFactor.unit}.`,
    ],
    sources: Array.from(new Set([curFactor.source, nextFactor.source])),
    confidence: indicative ? "indicative" : "moderate",
    indicative,
    explain: `Switching from ${currentMode} to ${newMode} for your ${oneWayKm} km trip ${actionVerb} ${Math.abs(
      rangeLow,
    )} to ${Math.abs(rangeHigh)} kg CO2e a year (estimated).`,
  };
}

/**
 * Estimates yearly kg CO2e saved by cutting daily vehicle engine idling.
 */
export function idlingSavings(minutesPerDay: number): ImpactEstimate {
  const mins = Math.max(0, Math.min(120, minutesPerDay));
  if (mins === 0) {
    return {
      id: "idling-savings",
      title: "Engine idling reduction",
      unitGroup: "emissions",
      value: 0,
      unit: "kg CO2e/year",
      rangeLow: 0,
      rangeHigh: 0,
      assumptions: ["0 minutes of daily idling reduction selected."],
      sources: [IDLING_FACTOR_PER_MIN.source],
      confidence: "indicative",
      indicative: true,
      explain:
        "No idling reduction selected, so estimated savings are 0 kg CO2e per year.",
    };
  }

  const days = ASSUMED_WORKING_DAYS_PER_YEAR;
  const mid = Math.round(mins * days * IDLING_FACTOR_PER_MIN.value);
  const low = Math.round(mins * days * IDLING_FACTOR_PER_MIN.low);
  const high = Math.round(mins * days * IDLING_FACTOR_PER_MIN.high);
  const [rangeLow, value, rangeHigh] = clampOrdered(low, mid, high);

  return {
    id: "idling-savings",
    title: `Avoid ${mins} min/day engine idling`,
    unitGroup: "emissions",
    value,
    unit: "kg CO2e/year",
    rangeLow,
    rangeHigh,
    assumptions: [
      `${mins} minutes avoided per day across ${days} driving days/year.`,
      `Rough petrol-car idling fuel burn rate of ${IDLING_FACTOR_PER_MIN.low}–${IDLING_FACTOR_PER_MIN.high} kg CO2e/minute.`,
    ],
    sources: [IDLING_FACTOR_PER_MIN.source],
    confidence: "indicative",
    indicative: true,
    explain: `Switching off the engine for ${mins} minutes a day saves an estimated ${rangeLow} to ${rangeHigh} kg CO2e a year and cuts roadside fumes.`,
  };
}

/**
 * Estimates qualitative + indicative impact of switching cooking fuel.
 */
export function cookingFuelChange(
  currentFuel: CookingFuel,
  newFuel: CookingFuel,
): ImpactEstimate {
  if (currentFuel === newFuel) {
    return {
      id: "cooking-change",
      title: "Cooking fuel change",
      unitGroup: "emissions",
      value: 0,
      unit: "kg CO2e/year",
      rangeLow: 0,
      rangeHigh: 0,
      assumptions: [`No change from current cooking fuel (${currentFuel}).`],
      sources: [BIOMASS_TO_CLEAN_COOKING_ANNUAL.source],
      confidence: "indicative",
      indicative: true,
      explain:
        "No cooking fuel change selected, so estimated change is 0 kg CO2e per year.",
    };
  }

  if (currentFuel === "biomass") {
    const f = BIOMASS_TO_CLEAN_COOKING_ANNUAL;
    return {
      id: "cooking-change",
      title: `Switch cooking from biomass to ${newFuel}`,
      unitGroup: "emissions",
      value: f.value,
      unit: f.unit,
      rangeLow: f.low,
      rangeHigh: f.high,
      assumptions: [
        "Assumes replacing solid wood/dung cooking with cleaner gas or electric cooking.",
        "Biggest benefit is a major reduction in indoor PM2.5 smoke exposure inside the kitchen and home (qualitative; exact household reduction depends on stove and ventilation).",
      ],
      sources: [f.source],
      confidence: "indicative",
      indicative: true,
      qualitativeNote:
        "Largest health-protective benefit is sharply lower indoor smoke and PM2.5 inside the home.",
      explain: `Moving from biomass to ${newFuel} cuts estimated outdoor CO2e by roughly ${f.low} to ${f.high} kg/year, and its biggest benefit is lowering indoor smoke exposure.`,
    };
  }

  // Gas -> induction
  const gasToInduction = newFuel === "induction";
  return {
    id: "cooking-change",
    title: `Switch cooking from ${currentFuel} to ${newFuel}`,
    unitGroup: "emissions",
    value: gasToInduction ? 45 : 0,
    unit: "kg CO2e/year",
    rangeLow: gasToInduction ? 10 : 0,
    rangeHigh: gasToInduction ? 90 : 0,
    assumptions: [
      "Grid electricity carbon intensity varies by state and time of day; CO2e difference between LPG/piped gas and induction is modest.",
      "Primary practical benefit of induction is removing indoor NO2 and combustion moisture when windows are closed.",
    ],
    sources: [BIOMASS_TO_CLEAN_COOKING_ANNUAL.source],
    confidence: "indicative",
    indicative: true,
    qualitativeNote:
      "Switching from gas flames to induction removes indoor combustion NO2 during closed-window winter days.",
    explain: gasToInduction
      ? "Shifting from gas to induction yields a small estimated 10 to 90 kg CO2e/year difference depending on grid electricity, while eliminating indoor flame NO2."
      : `Switching between ${currentFuel} and ${newFuel} has minimal estimated CO2e difference (0 kg CO2e/year).`,
  };
}

/**
 * Estimates relative daily PM2.5 exposure reduction (%) using a transparent
 * 24-hour time-weighted indoor/outdoor model.
 */
export function exposureReduction(choices: ExposureChoices): ImpactEstimate {
  const outdoorHrs = Math.max(0, Math.min(12, choices.dailyOutdoorHours));
  const indoorHrs = 24 - outdoorHrs;

  // Baseline exposure in arbitrary outdoor-AQI-equivalent hour units (outdoor = 1.0/hr, indoor = ioRatio/hr)
  const ioBase = EXPOSURE_MODEL.closedWindowIoRatio;
  const baselineMid = outdoorHrs * 1.0 + indoorHrs * ioBase.value;
  const baselineLow = outdoorHrs * 1.0 + indoorHrs * ioBase.low;
  const baselineHigh = outdoorHrs * 1.0 + indoorHrs * ioBase.high;

  const outdoorFactorMid =
    (choices.shiftToBestWindow
      ? 1 - EXPOSURE_MODEL.afternoonWindowReduction.value
      : 1) *
    (choices.wearFittedN95Outdoors
      ? 1 - EXPOSURE_MODEL.fittedN95Reduction.value
      : 1);

  const outdoorFactorBest =
    (choices.shiftToBestWindow
      ? 1 - EXPOSURE_MODEL.afternoonWindowReduction.high
      : 1) *
    (choices.wearFittedN95Outdoors
      ? 1 - EXPOSURE_MODEL.fittedN95Reduction.high
      : 1);

  const outdoorFactorConservative =
    (choices.shiftToBestWindow
      ? 1 - EXPOSURE_MODEL.afternoonWindowReduction.low
      : 1) *
    (choices.wearFittedN95Outdoors
      ? 1 - EXPOSURE_MODEL.fittedN95Reduction.low
      : 1);

  const ioNewMid = choices.runAdequatePurifierIndoors
    ? EXPOSURE_MODEL.purifierIoRatio.value
    : ioBase.value;
  const ioNewBest = choices.runAdequatePurifierIndoors
    ? EXPOSURE_MODEL.purifierIoRatio.low
    : ioBase.low;
  const ioNewConservative = choices.runAdequatePurifierIndoors
    ? EXPOSURE_MODEL.purifierIoRatio.high
    : ioBase.high;

  const newMid = outdoorHrs * outdoorFactorMid + indoorHrs * ioNewMid;
  const newBest = outdoorHrs * outdoorFactorBest + indoorHrs * ioNewBest;
  const newConservative =
    outdoorHrs * outdoorFactorConservative + indoorHrs * ioNewConservative;

  const pctMid = Math.round(((baselineMid - newMid) / baselineMid) * 100);
  const pctLow = Math.max(
    0,
    Math.round(((baselineLow - newConservative) / baselineLow) * 100),
  );
  const pctHigh = Math.min(
    95,
    Math.round(((baselineHigh - newBest) / baselineHigh) * 100),
  );

  const anySelected =
    choices.shiftToBestWindow ||
    choices.wearFittedN95Outdoors ||
    choices.runAdequatePurifierIndoors;

  if (!anySelected) {
    return {
      id: "exposure-reduction",
      title: "Daily PM2.5 exposure reduction",
      unitGroup: "exposure",
      value: 0,
      unit: "% lower estimated exposure",
      rangeLow: 0,
      rangeHigh: 0,
      assumptions: [
        `Time-weighted 24h model with ${outdoorHrs}h outdoors and ${indoorHrs}h indoors.`,
        "No exposure-reduction steps selected.",
      ],
      sources: [EXPOSURE_MODEL.source],
      confidence: "indicative",
      indicative: true,
      explain:
        "No exposure-reduction actions selected, so estimated daily PM2.5 exposure change is 0%.",
    };
  }

  const [rangeLow, value, rangeHigh] = clampOrdered(pctLow, pctMid, pctHigh);

  const assumptions = [
    `24-hour time weighting: ${outdoorHrs} hours outdoors and ${indoorHrs} hours indoors.`,
    `Baseline indoor/outdoor PM2.5 ratio with closed windows: ${ioBase.low}–${ioBase.high}.`,
  ];
  if (choices.shiftToBestWindow) {
    assumptions.push(
      `Shifting outdoor time to cleaner afternoon hours assumes ${Math.round(
        EXPOSURE_MODEL.afternoonWindowReduction.low * 100,
      )}–${Math.round(
        EXPOSURE_MODEL.afternoonWindowReduction.high * 100,
      )}% lower outdoor AQI during that window.`,
    );
  }
  if (choices.wearFittedN95Outdoors) {
    assumptions.push(
      `Well-fitted N95/FFP2 respirator outdoors assumes ${Math.round(
        EXPOSURE_MODEL.fittedN95Reduction.low * 100,
      )}–${Math.round(
        EXPOSURE_MODEL.fittedN95Reduction.high * 100,
      )}% particle reduction (depends heavily on face seal).`,
    );
  }
  if (choices.runAdequatePurifierIndoors) {
    assumptions.push(
      `Adequately sized HEPA purifier in closed rooms assumes indoor/outdoor ratio drops to ${EXPOSURE_MODEL.purifierIoRatio.low}–${EXPOSURE_MODEL.purifierIoRatio.high}.`,
    );
  }

  return {
    id: "exposure-reduction",
    title: "Combined indoor & outdoor exposure steps",
    unitGroup: "exposure",
    value,
    unit: "% lower estimated exposure",
    rangeLow,
    rangeHigh,
    assumptions,
    sources: [EXPOSURE_MODEL.source],
    confidence: "indicative",
    indicative: true,
    explain: `Together, these steps give roughly ${rangeLow} to ${rangeHigh}% lower estimated daily PM2.5 exposure (rough estimate; individual results depend on mask fit and room sealing).`,
  };
}

/**
 * Scales an individual community action across multiple participating households.
 */
export function communityEffect(
  participants: number,
  action: "carpool" | "no-burning",
  commuteKmOneWay = 10,
): ImpactEstimate {
  const count = Math.max(0, Math.min(500, Math.round(participants)));
  if (count === 0) {
    return {
      id: `community-${action}`,
      title:
        action === "carpool"
          ? "Neighbourhood carpool"
          : "Stop open waste burning",
      unitGroup: "emissions",
      value: 0,
      unit: "kg CO2e/year",
      rangeLow: 0,
      rangeHigh: 0,
      assumptions: ["0 participating households selected."],
      sources: [COMMUTE_EMISSION_FACTORS.car.source],
      confidence: "indicative",
      indicative: true,
      explain:
        "With 0 participants, estimated community emissions savings are 0 kg CO2e/year.",
    };
  }

  if (action === "carpool") {
    // Assume carpool cuts solo car distance per participant roughly in half (share 2-3 per car)
    const carFactor = COMMUTE_EMISSION_FACTORS.car;
    const annualKm = commuteKmOneWay * 2 * ASSUMED_WORKING_DAYS_PER_YEAR;
    const savedFraction = 0.5;
    const perHouseMid = annualKm * carFactor.value * savedFraction;
    const perHouseLow = annualKm * carFactor.low * 0.4;
    const perHouseHigh = annualKm * carFactor.high * 0.65;

    const [rangeLow, value, rangeHigh] = clampOrdered(
      Math.round(perHouseLow * count),
      Math.round(perHouseMid * count),
      Math.round(perHouseHigh * count),
    );

    return {
      id: "community-carpool",
      title: `Neighbourhood carpool (${count} households)`,
      unitGroup: "emissions",
      value,
      unit: "kg CO2e/year",
      rangeLow,
      rangeHigh,
      assumptions: [
        `${count} households sharing rides over ${commuteKmOneWay} km one way (${ASSUMED_WORKING_DAYS_PER_YEAR} days/year).`,
        "Assumes carpooling cuts solo car-km by 40–65% per participating household.",
      ],
      sources: [carFactor.source],
      confidence: "indicative",
      indicative: true,
      explain: `If ${count} households share rides on a ${commuteKmOneWay} km commute, estimated combined savings are ${rangeLow.toLocaleString()} to ${rangeHigh.toLocaleString()} kg CO2e a year.`,
    };
  }

  const f = STOP_OPEN_BURNING_ANNUAL;
  const [rangeLow, value, rangeHigh] = clampOrdered(
    f.low * count,
    f.value * count,
    f.high * count,
  );

  return {
    id: "community-no-burning",
    title: `Stop open waste & leaf burning (${count} households)`,
    unitGroup: "emissions",
    value,
    unit: "kg CO2e/year",
    rangeLow,
    rangeHigh,
    assumptions: [
      `${count} households composting or using municipal collection instead of open burning.`,
      "Assumes 1–3 kg/week of dry waste/leaves avoided per household; local smoke reduction is even more immediate than CO2e.",
    ],
    sources: [f.source],
    confidence: "indicative",
    indicative: true,
    explain: `Across ${count} households, stopping open waste and leaf burning prevents an estimated ${rangeLow.toLocaleString()} to ${rangeHigh.toLocaleString()} kg CO2e a year and removes dense local smoke.`,
  };
}

export interface ScenarioComparisonInput {
  newCommuteMode: CommuteMode;
  idlingMinutesSavedPerDay: number;
  newCookingFuel: CookingFuel;
  exposureChoices: ExposureChoices;
  communityAction: "carpool" | "no-burning";
  communityParticipants: number;
}

/**
 * Computes and sorts all impact items for the /impact "what if" page.
 */
export function compareScenarios(
  profile: Profile,
  choices: ScenarioComparisonInput,
): ImpactEstimate[] {
  const items: ImpactEstimate[] = [
    commuteEmissionChange(profile, choices.newCommuteMode),
    idlingSavings(choices.idlingMinutesSavedPerDay),
    cookingFuelChange(profile.lifestyle.cookingFuel, choices.newCookingFuel),
    exposureReduction(choices.exposureChoices),
    communityEffect(
      choices.communityParticipants,
      choices.communityAction,
      Math.max(5, profile.lifestyle.commuteKmOneWay),
    ),
  ];

  // Sort by magnitude within each unit group (largest absolute value first)
  return items.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}
