import { Profile } from "@/lib/domain";

export type AlternativeArea =
  | "commute"
  | "cooking"
  | "heating"
  | "school-run"
  | "household"
  | "waste"
  | "community";

export type EffortLevel = "low" | "medium" | "high";
export type CostBand = "free" | "low" | "medium" | "high";
export type CommunityActor = "resident" | "rwa" | "school" | "workplace";

export interface AlternativeItem {
  id: string;
  area: AlternativeArea;
  title: string;
  description: string;
  appliesWhen: (profile: Profile) => boolean;
  effort: EffortLevel;
  costBand: CostBand;
  emissionEffect: string;
  healthEffect: string;
  whyItMatters: string;
  /** Heuristic relevance weight (1-10) used to rank options matching user habits. */
  baseImpact: number;
  whoCanDoIt?: CommunityActor[];
  /** Optional link target key for /impact preselection */
  impactKey?:
    | "commute-metro"
    | "commute-bus"
    | "commute-walk-cycle"
    | "no-idling"
    | "cooking-clean"
    | "community-carpool"
    | "community-no-burning";
}

/**
 * Static catalog of 28 practical actions for Indian urban winter smog.
 * Purely deterministic; no invented numeric statistics.
 */
export const ALTERNATIVES_CATALOG: readonly AlternativeItem[] = [
  // COMMUTE (6)
  {
    id: "commute-walk-cycle-short",
    area: "commute",
    title: "Walk or cycle for short trips under 5 km",
    description:
      "Replace short car or two-wheeler errands with walking or cycling during cleaner afternoon hours, wearing a fitted N95/FFP2 mask on poor-air days.",
    appliesWhen: (p) =>
      (p.lifestyle.commuteMode === "car" ||
        p.lifestyle.commuteMode === "two-wheeler") &&
      p.lifestyle.commuteKmOneWay > 0 &&
      p.lifestyle.commuteKmOneWay <= 5,
    effort: "medium",
    costBand: "free",
    emissionEffect:
      "Eliminates tailpipe exhaust and cold-start emissions on short trips.",
    healthEffect:
      "Lowers local street-level PM2.5 and NO2 around your neighbourhood.",
    whyItMatters:
      "Short cold-engine trips emit disproportionately high pollution per kilometre.",
    baseImpact: 9,
    impactKey: "commute-walk-cycle",
  },
  {
    id: "commute-shift-to-metro",
    area: "commute",
    title: "Switch regular car or two-wheeler commute to metro",
    description:
      "Take the metro for daily commutes where stations are accessible, combining with a short walk or feeder ride.",
    appliesWhen: (p) =>
      (p.lifestyle.commuteMode === "car" ||
        p.lifestyle.commuteMode === "two-wheeler") &&
      p.lifestyle.commuteKmOneWay >= 3,
    effort: "medium",
    costBand: "low",
    emissionEffect:
      "Substantially cuts per-passenger CO2e and tailpipe particulates.",
    healthEffect:
      "Reduces roadside NO2 and brake/tyre dust exposure compared with open two-wheelers.",
    whyItMatters:
      "Moving solo vehicles off peak roads reduces traffic congestion and idling for everyone.",
    baseImpact: 10,
    whoCanDoIt: ["resident", "workplace"],
    impactKey: "commute-metro",
  },
  {
    id: "commute-shift-to-bus",
    area: "commute",
    title: "Use city bus or electric shuttle instead of driving",
    description:
      "Replace private car or two-wheeler commutes with a bus or office shuttle.",
    appliesWhen: (p) =>
      (p.lifestyle.commuteMode === "car" ||
        p.lifestyle.commuteMode === "two-wheeler") &&
      p.lifestyle.commuteKmOneWay >= 2,
    effort: "medium",
    costBand: "low",
    emissionEffect:
      "Cuts per-person tailpipe and CO2e emissions versus solo driving.",
    healthEffect: "Lowers urban exhaust along main arterial corridors.",
    whyItMatters:
      "One shared bus replaces dozens of individual two-wheelers and cars.",
    baseImpact: 8,
    whoCanDoIt: ["resident", "workplace"],
    impactKey: "commute-bus",
  },
  {
    id: "commute-stop-idling",
    area: "commute",
    title: "Switch off engine at long signals and waiting zones",
    description:
      "Turn off the ignition when stopped for more than 20–30 seconds at red lights, railway crossings, or pickup gates.",
    appliesWhen: (p) =>
      p.lifestyle.commuteMode === "car" ||
      p.lifestyle.commuteMode === "two-wheeler" ||
      p.lifestyle.schoolRun,
    effort: "low",
    costBand: "free",
    emissionEffect: "Cuts wasted fuel burn and zero-speed exhaust plumes.",
    healthEffect:
      "Directly reduces concentrated fumes breathed by pedestrians and waiting children.",
    whyItMatters:
      "Idling vehicles create hotspots of NO2 and fine particles right at breathing height.",
    baseImpact: 7,
    whoCanDoIt: ["resident", "school", "workplace"],
    impactKey: "no-idling",
  },
  {
    id: "commute-vehicle-maintenance",
    area: "commute",
    title: "Keep vehicle serviced and tyres inflated properly",
    description:
      "Follow timely air-filter, engine-oil, and PUC checks, and maintain recommended tyre pressure.",
    appliesWhen: (p) =>
      p.lifestyle.commuteMode === "car" ||
      p.lifestyle.commuteMode === "two-wheeler",
    effort: "low",
    costBand: "low",
    emissionEffect:
      "Prevents incomplete combustion and keeps fuel efficiency steady.",
    healthEffect: "Reduces visible smoke, unburned hydrocarbons, and soot.",
    whyItMatters:
      "Poorly tuned engines emit far more particulate matter per kilometre than serviced ones.",
    baseImpact: 6,
  },
  {
    id: "commute-wfh-errand-batch",
    area: "commute",
    title: "Batch errands into one trip during cleaner afternoon hours",
    description:
      "Combine grocery, pharmacy, and bank visits into a single mid-afternoon trip instead of multiple morning or evening runs.",
    appliesWhen: (p) =>
      p.lifestyle.commuteMode === "work-from-home" ||
      p.lifestyle.commuteMode === "car" ||
      p.lifestyle.commuteMode === "two-wheeler",
    effort: "low",
    costBand: "free",
    emissionEffect: "Cuts cold-start trips and overall distance travelled.",
    healthEffect:
      "Shifts your outdoor exposure away from morning/evening inversion peaks.",
    whyItMatters:
      "Fewer short trips during stagnant hours lowers both emissions and personal exposure.",
    baseImpact: 6,
  },

  // SCHOOL RUN (3)
  {
    id: "school-bus-or-carpool",
    area: "school-run",
    title: "Use school bus or parent carpool instead of solo drop-offs",
    description:
      "Coordinate with 2–4 families nearby or switch to the school bus to cut daily gate congestion.",
    appliesWhen: (p) => p.lifestyle.schoolRun,
    effort: "medium",
    costBand: "low",
    emissionEffect:
      "Cuts multiple daily car trips down to a single shared vehicle.",
    healthEffect:
      "Reduces exhaust buildup outside school gates where children gather.",
    whyItMatters:
      "School drop-off queues are a major local source of morning exhaust around children.",
    baseImpact: 9,
    whoCanDoIt: ["resident", "school"],
    impactKey: "community-carpool",
  },
  {
    id: "school-no-idling-zone",
    area: "school-run",
    title: "Wait with engines off outside school gates",
    description:
      "Park a short walk away or switch off the engine while waiting for pickup.",
    appliesWhen: (p) => p.lifestyle.schoolRun,
    effort: "low",
    costBand: "free",
    emissionEffect:
      "Removes concentrated stationary tailpipe exhaust near children.",
    healthEffect:
      "Lowers immediate PM2.5 and NO2 spikes for students and parents.",
    whyItMatters:
      "Children breathe faster per body weight and stand closer to tailpipe height.",
    baseImpact: 8,
    whoCanDoIt: ["resident", "school"],
    impactKey: "no-idling",
  },
  {
    id: "school-walk-masked-clean-route",
    area: "school-run",
    title: "Choose side lanes away from main traffic on school walks",
    description:
      "When walking children to school or bus stops, take quieter residential lanes and use a fitted mask on unhealthy days.",
    appliesWhen: (p) => p.lifestyle.schoolRun,
    effort: "low",
    costBand: "free",
    emissionEffect: "Zero direct tailpipe emissions.",
    healthEffect:
      "Even one street back from heavy traffic noticeably lowers particulate exposure.",
    whyItMatters:
      "Tailpipe concentrations drop sharply within 50–100 metres of arterial roads.",
    baseImpact: 7,
    whoCanDoIt: ["resident", "school"],
  },

  // COOKING (4)
  {
    id: "cooking-biomass-to-lpg-induction",
    area: "cooking",
    title: "Switch from biomass/chulha cooking to LPG, piped gas, or induction",
    description:
      "Replace wood, dung, or crop-residue cooking with LPG, piped natural gas, or an electric induction cooktop.",
    appliesWhen: (p) => p.lifestyle.cookingFuel === "biomass",
    effort: "high",
    costBand: "medium",
    emissionEffect: "Eliminates heavy black carbon and indoor smoke emissions.",
    healthEffect:
      "Dramatically cuts indoor PM2.5 exposure for the whole family, especially cooks and children.",
    whyItMatters:
      "Biomass smoke is one of the largest preventable sources of severe indoor pollution.",
    baseImpact: 10,
    impactKey: "cooking-clean",
  },
  {
    id: "cooking-gas-to-induction",
    area: "cooking",
    title: "Use an electric induction stove for boiling and daily cooking",
    description:
      "Shift tea, boiling, and everyday simmering from gas burners to an induction plate where electricity is reliable.",
    appliesWhen: (p) =>
      p.lifestyle.cookingFuel === "lpg" ||
      p.lifestyle.cookingFuel === "piped-gas",
    effort: "medium",
    costBand: "medium",
    emissionEffect:
      "Removes indoor NO2 and combustion moisture from gas flames.",
    healthEffect:
      "Keeps kitchen air cleaner when windows must stay closed during winter smog.",
    whyItMatters:
      "Gas flames emit nitrogen dioxide indoors, which adds up when winter windows stay shut.",
    baseImpact: 7,
    impactKey: "cooking-clean",
  },
  {
    id: "cooking-exhaust-and-lids",
    area: "cooking",
    title: "Run kitchen exhaust fan and cover pans while cooking",
    description:
      "Switch on the kitchen exhaust (or crack a kitchen window briefly) during cooking and leave it running 10–15 minutes after.",
    appliesWhen: (p) => p.home.hasExhaustFanInKitchen,
    effort: "low",
    costBand: "free",
    emissionEffect:
      "Does not change outdoor emissions, but clears indoor cooking fumes rapidly.",
    healthEffect:
      "Cuts indoor PM2.5 spikes from frying, tadka, and gas flames.",
    whyItMatters:
      "Frying and high-heat tempering spike indoor fine particles even on clean-air days.",
    baseImpact: 9,
  },
  {
    id: "cooking-low-smoke-methods",
    area: "cooking",
    title: "Favour steaming, pressure cooking, and lids on poor-air days",
    description:
      "Use lids, pressure cookers, and lower-oil cooking when outdoor air is unhealthy so fumes don't linger indoors.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect: "Saves cooking fuel and reduces indoor oil aerosols.",
    healthEffect:
      "Prevents indoor PM2.5 buildup when outdoor smog prevents opening windows.",
    whyItMatters:
      "High-heat frying releases ultrafine oil droplets that stay suspended indoors for hours.",
    baseImpact: 7,
  },

  // HEATING (3)
  {
    id: "heating-replace-wood-coal",
    area: "heating",
    title: "Stop burning wood or coal indoors; switch to electric warmth",
    description:
      "Replace wood, charcoal, or coal braziers (angithi/sigri) with an oil-filled electric radiator or warm bedding and layers.",
    appliesWhen: (p) => p.lifestyle.heating === "wood-or-coal",
    effort: "medium",
    costBand: "medium",
    emissionEffect: "Stops heavy soot, CO, and PM2.5 from solid-fuel burning.",
    healthEffect: "Removes dangerous indoor carbon monoxide and smoke peaks.",
    whyItMatters:
      "Solid-fuel heating indoors can raise indoor particles and carbon monoxide to hazardous levels.",
    baseImpact: 10,
  },
  {
    id: "heating-layer-and-insulate",
    area: "heating",
    title: "Use warm layers, rugs, and draught seals before turning up heaters",
    description:
      "Wear thermal layers, lay carpets on cold floors, and seal window gaps to stay warm without burning fuel.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect: "Cuts heating electricity or gas demand.",
    healthEffect: "Keeps warm air inside while keeping outdoor smog out.",
    whyItMatters:
      "Blocking cold air leaks serves double duty: warmer rooms and less outdoor smog entering.",
    baseImpact: 8,
  },
  {
    id: "heating-avoid-unvented-gas",
    area: "heating",
    title: "Ensure gas heaters are vented and never run in closed bedrooms",
    description:
      "Never sleep with an unvented gas or fuel heater running in a sealed room; prefer electric heaters or warm blankets.",
    appliesWhen: (p) =>
      p.lifestyle.heating === "gas" || p.lifestyle.heating === "wood-or-coal",
    effort: "low",
    costBand: "free",
    emissionEffect: "Prevents indoor combustion byproducts.",
    healthEffect: "Protects against NO2 and carbon monoxide buildup overnight.",
    whyItMatters: "Closed winter bedrooms trap combustion gases quickly.",
    baseImpact: 9,
  },

  // HOUSEHOLD (6)
  {
    id: "household-wet-mop",
    area: "household",
    title: "Wet-mop floors and damp-dust instead of dry sweeping",
    description:
      "Use a damp mop or cloth daily so settled fine dust is removed rather than kicked back into breathing air.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect: "No fuel used.",
    healthEffect: "Keeps settled dust and tracked-in soot out of indoor air.",
    whyItMatters: "Dry brooms stir up fine dust that stays airborne for hours.",
    baseImpact: 8,
  },
  {
    id: "household-seal-gaps",
    area: "household",
    title: "Seal door and window gaps with foam or rubber draught strips",
    description:
      "Add low-cost weather-stripping around bedroom doors and road-facing windows to slow smog infiltration.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "low",
    emissionEffect: "Reduces heat loss in winter.",
    healthEffect: "Slows outdoor PM2.5 sneaking indoors when air is severe.",
    whyItMatters:
      "Road-facing and older window frames often leak outdoor smoke even when latched.",
    baseImpact: 9,
  },
  {
    id: "household-avoid-incense-coils",
    area: "household",
    title: "Skip incense sticks, dhoop, mosquito coils, and indoor smoking",
    description:
      "Replace burning coils with window screens or electric/liquid repellents, and move any smoking outdoors away from windows.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect: "Stops indoor smoke generation.",
    healthEffect: "Removes concentrated indoor PM2.5 and volatile irritants.",
    whyItMatters:
      "One mosquito coil or incense stick in a closed room produces smoke comparable to heavy traffic air.",
    baseImpact: 9,
  },
  {
    id: "household-clean-bedroom",
    area: "household",
    title: "Set up one clean sleeping room with a HEPA air purifier",
    description:
      "Keep windows and door shut in the main bedroom and run a suitably sized HEPA purifier continuously on unhealthy days.",
    appliesWhen: (p) => p.home.hasPurifier || p.lifestyle.budget !== "low",
    effort: "medium",
    costBand: "high",
    emissionEffect:
      "Uses modest electricity; does not reduce outdoor pollution.",
    healthEffect:
      "Provides 8+ hours of cleaner sleeping air when outdoor smog peaks overnight.",
    whyItMatters:
      "You spend roughly a third of your day sleeping, often during worst nighttime smog.",
    baseImpact: 9,
  },
  {
    id: "household-indoor-exercise",
    area: "household",
    title: "Move daily workouts indoors when AQI exceeds 150",
    description:
      "Swap outdoor runs or cycling for indoor yoga, bodyweight workouts, stair walks, or home exercises during polluted mornings.",
    appliesWhen: (p) => p.lifestyle.outdoorExerciseHabit !== "none",
    effort: "low",
    costBand: "free",
    emissionEffect: "No change to emissions.",
    healthEffect:
      "Avoids heavy breathing of polluted air during peak winter inversion.",
    whyItMatters:
      "Exercise increases breathing volume several-fold, drawing more fine particles deep into the lungs.",
    baseImpact: 9,
  },
  {
    id: "household-contain-construction-dust",
    area: "household",
    title: "Keep entrances wiped and cover bare soil or repair dust near home",
    description:
      "Place damp doormats at entryways, wash outdoor shoes/mats, and ask local builders to cover sand and debris.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect: "Reduces resuspended road and construction dust.",
    healthEffect: "Lowers coarse PM10 irritation inside and outside the home.",
    whyItMatters:
      "Uncovered construction material and dry roadside soil are major winter PM10 sources.",
    baseImpact: 6,
    whoCanDoIt: ["resident", "rwa"],
  },

  // WASTE & SEASONAL (3)
  {
    id: "waste-no-leaf-trash-burning",
    area: "waste",
    title: "Never burn dry leaves, garden trimmings, or household waste",
    description:
      "Compost dry leaves or send segregated garden waste through municipal collection instead of lighting bonfires.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect:
      "Eliminates toxic open-burning smoke, dioxins, and black carbon.",
    healthEffect:
      "Prevents dense neighbourhood smoke plumes on stagnant winter nights.",
    whyItMatters:
      "Open trash and leaf fires burn at low temperatures, releasing far more smoke than engines.",
    baseImpact: 10,
    whoCanDoIt: ["resident", "rwa"],
    impactKey: "community-no-burning",
  },
  {
    id: "waste-avoid-firecrackers",
    area: "waste",
    title: "Celebrate festivals without firecrackers or sparklers",
    description:
      "Choose lights, music, and shared meals instead of fireworks during winter festivals and weddings.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect:
      "Avoids acute spikes of metal-rich fine particles and sulphur dioxide.",
    healthEffect:
      "Prevents overnight hazardous air surges that hit children and seniors hardest.",
    whyItMatters:
      "Winter calm winds trap firework smoke close to the ground for days.",
    baseImpact: 9,
    whoCanDoIt: ["resident", "rwa", "school"],
  },
  {
    id: "waste-avoid-bonfires-for-warmth",
    area: "waste",
    title:
      "Discourage night-watch outdoor bonfires using scrap wood or plastic",
    description:
      "Provide warm jackets, thermals, and safe electric warmers for security staff instead of scrap-wood or rubber fires.",
    appliesWhen: () => true,
    effort: "medium",
    costBand: "low",
    emissionEffect:
      "Eliminates toxic smoke around apartment gates and street corners.",
    healthEffect:
      "Protects both guards and ground-floor residents from direct smoke.",
    whyItMatters:
      "Scrap-wood and waste fires near building gates drift straight into lower floors.",
    baseImpact: 9,
    whoCanDoIt: ["resident", "rwa", "workplace"],
    impactKey: "community-no-burning",
  },

  // COMMUNITY (3)
  {
    id: "community-start-carpool",
    area: "community",
    title: "Organize a building or office carpool group",
    description:
      "Pair neighbours heading to similar business hubs or school routes via a shared building message group.",
    appliesWhen: () => true,
    effort: "medium",
    costBand: "free",
    emissionEffect:
      "Multiplies individual commute emission savings across households.",
    healthEffect: "Cuts peak-hour tailpipe exhaust across your neighbourhood.",
    whyItMatters:
      "Coordinated carpools take multiple cars off the road every single weekday.",
    baseImpact: 8,
    whoCanDoIt: ["resident", "rwa", "workplace"],
    impactKey: "community-carpool",
  },
  {
    id: "community-report-burning-dust",
    area: "community",
    title: "Report open garbage burning and uncovered construction dust",
    description:
      "Use your city's official municipal grievance portal or pollution helpline when you spot open waste burning or unwatered demolition dust.",
    appliesWhen: () => true,
    effort: "low",
    costBand: "free",
    emissionEffect:
      "Helps stop repeated high-smoke point sources in your ward.",
    healthEffect:
      "Protects nearby homes and schools from acute smoke episodes.",
    whyItMatters:
      "Local enforcement often relies on resident reports to locate repeat burning spots.",
    baseImpact: 8,
    whoCanDoIt: ["resident", "rwa"],
    impactKey: "community-no-burning",
  },
  {
    id: "community-plant-and-protect-trees",
    area: "community",
    title:
      "Protect neighbourhood trees and plant native shrubs along dust edges",
    description:
      "Water street saplings, protect mature trees, and cover bare soil patches with ground cover. Note: trees help locally with shade and coarse dust over years, but are not a quick fix for winter smog.",
    appliesWhen: () => true,
    effort: "medium",
    costBand: "low",
    emissionEffect:
      "Traps some local dust and reduces urban heat over the long term.",
    healthEffect:
      "Improves street shade and soil stability around homes and schools.",
    whyItMatters:
      "Green cover stabilizes bare dust, though cutting fuel and waste burning remains essential for winter smog.",
    baseImpact: 5,
    whoCanDoIt: ["resident", "rwa", "school"],
  },
] as const;
