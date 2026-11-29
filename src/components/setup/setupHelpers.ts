import {
  BudgetBand,
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  HeatingType,
  HomeType,
  Profile,
} from "@/lib/domain";

export interface HomeFormValues {
  type: HomeType;
  floor: string;
  roomsCount: string;
  mainRoomAreaSqm: string;
  ceilingHeightM: string;
  windowsFacingRoad: boolean;
  hasPurifier: boolean;
  purifierCadr: string;
  hasExhaustFanInKitchen: boolean;
}

export interface LifestyleFormValues {
  commuteMode: CommuteMode;
  commuteKmOneWay: string;
  schoolRun: boolean;
  cookingFuel: CookingFuel;
  heating: HeatingType;
  outdoorExerciseHabit: ExerciseHabit;
  dailyOutdoorHours: string;
  budget: BudgetBand;
}

export function initialHomeForm(profile: Profile | null): HomeFormValues {
  return {
    type: profile?.home.type ?? "apartment",
    floor: String(profile?.home.floor ?? 2),
    roomsCount: String(profile?.home.roomsCount ?? 3),
    mainRoomAreaSqm: String(profile?.home.mainRoomAreaSqm ?? 20),
    ceilingHeightM: String(profile?.home.ceilingHeightM ?? 2.7),
    windowsFacingRoad: profile?.home.windowsFacingRoad ?? false,
    hasPurifier: profile?.home.hasPurifier ?? false,
    purifierCadr:
      profile?.home.purifierCadrM3h !== undefined
        ? String(profile.home.purifierCadrM3h)
        : "",
    hasExhaustFanInKitchen: profile?.home.hasExhaustFanInKitchen ?? true,
  };
}

export function initialLifestyleForm(
  profile: Profile | null,
): LifestyleFormValues {
  return {
    commuteMode: profile?.lifestyle.commuteMode ?? "metro",
    commuteKmOneWay: String(profile?.lifestyle.commuteKmOneWay ?? 8),
    schoolRun: profile?.lifestyle.schoolRun ?? false,
    cookingFuel: profile?.lifestyle.cookingFuel ?? "lpg",
    heating: profile?.lifestyle.heating ?? "none",
    outdoorExerciseHabit:
      profile?.lifestyle.outdoorExerciseHabit ?? "occasional",
    dailyOutdoorHours: String(profile?.lifestyle.dailyOutdoorHours ?? 1),
    budget: profile?.lifestyle.budget ?? "medium",
  };
}

/**
 * Converts numeric string inputs so empty fields trigger range validation
 * rather than coercing `Number("")` to `0`.
 */
export function parseStrictNumber(raw: string): number {
  return raw.trim() === "" ? NaN : Number(raw);
}

export function buildHomeInput(form: HomeFormValues) {
  return {
    type: form.type,
    floor: parseStrictNumber(form.floor),
    roomsCount: parseStrictNumber(form.roomsCount),
    mainRoomAreaSqm: parseStrictNumber(form.mainRoomAreaSqm),
    ceilingHeightM: parseStrictNumber(form.ceilingHeightM),
    windowsFacingRoad: form.windowsFacingRoad,
    hasPurifier: form.hasPurifier,
    purifierCadrM3h:
      form.hasPurifier && form.purifierCadr.trim() !== ""
        ? Number(form.purifierCadr)
        : undefined,
    hasExhaustFanInKitchen: form.hasExhaustFanInKitchen,
  };
}

export function buildLifestyleInput(form: LifestyleFormValues) {
  return {
    commuteMode: form.commuteMode,
    commuteKmOneWay: parseStrictNumber(form.commuteKmOneWay),
    schoolRun: form.schoolRun,
    cookingFuel: form.cookingFuel,
    heating: form.heating,
    outdoorExerciseHabit: form.outdoorExerciseHabit,
    dailyOutdoorHours: parseStrictNumber(form.dailyOutdoorHours),
    budget: form.budget,
  };
}
