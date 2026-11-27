Live demo: https://urban-air-quality-assistant.vercel.app (connect `https://github.com/meetchauhan17/Urban-Air-Quality-Assistant` on Vercel with `GROQ_API_KEY` set in host environment variables, or update this URL once deployed)
Run locally with AI: copy `.env.example` to `.env`, set `GROQ_API_KEY`, run `npm install` and `npm run dev`. Or run without a key and paste your own key into the in-app AI dialog.

# Urban Air Quality Assistant

## Chosen Vertical

**[Challenge 6] Urban Air Quality Assistant** — A GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution with low-emission daily routines, indoor air quality hacks, sustainable alternatives, and transparent explanations of the direct impact of their choices.

---

## Approach and Logic

The application pairs **deterministic, unit-tested TypeScript rule engines** with **grounded GenAI personalisation (Groq `llama-3.3-70b-versatile`)**:

1. **Pure Rule Engines (Always Available, Offline-Ready):**
   - `assessRisk`: maps US AQI and household sensitivity (infants, children, older adults, asthma, COPD, heart disease, pregnancy, allergies) to a 0–5 risk level, shifting vulnerable households one step more cautious at AQI ≥ 101.
   - `findOutdoorWindows`: identifies up to 3 cleanest contiguous hours per activity (`walk-or-exercise`, `school-run`, `airing-the-home`) from the 36-hour forecast, returning an honest message if no hour meets the household threshold.
   - `generateRoutine` & `recommendAlternatives`: produce a Morning/Daytime/Evening/Night routine and top 8 budget-matched actions from a 28-item catalog tailored to Indian urban winter smog.
   - `sizePurifier` & `indoorHacks`: compute room CADR (`area × ceiling height × target ACH`) and prioritise free/low-cost indoor steps.
   - `compareScenarios`: estimates yearly kg CO2e and daily PM2.5 exposure percent ranges using published factors and explicit assumptions.
2. **GenAI Layer (Personalisation & Natural-Language Q&A):**
   - Uses ONLY a compact, privacy-safe context object (`buildContext`) containing rounded city coordinates, current readings, and engine recommendations—never raw names, street addresses, or ungrounded medical claims.

### Three Concrete Profile Examples

1. **Family with an infant and a child with asthma in a metro apartment under Severe Smog (AQI ~320):**
   - Risk shifts to Level 5 (maximum caution); school-run guidance advises fitted N95/FFP2 masks and avoiding idling vehicles outside gates.
   - Windows to air the home are empty ("No clearly better time today"); indoor hacks prioritise sealing road-facing windows and running a purifier in the child's bedroom (e.g., 20 sqm × 2.7 m × 6 ACH = 324 m³/h).
2. **Senior couple in an independent house using wood heating and biomass cooking on a low budget:**
   - Risk shifts one step higher due to age/respiratory sensitivity; alternatives strictly exclude unaffordable purchases (`medium`/`high` cost bands) and prioritise replacing solid-fuel burning indoors, draught-proofing with low-cost strips, and supervised DIY filtration notes.
3. **Work-from-home adult with a daily outdoor exercise habit:**
   - Commute alternatives are not forced when commute distance is 0 km; routines suggest shifting daily runs to the cleanest mid-afternoon window or moving workouts indoors whenever AQI exceeds 150.

---

## How the Solution Works

The app guides users across **11 accessible pages**:

1. `/` (**Home**): Current AQI badge, headline guidance, why-this-advice explanation, top 3 daily actions, next-best outdoor window, and a one-click Severe Smog scenario preview.
2. `/setup` (**Setup**): 4-step accessible wizard (Location, Household, Home, Lifestyle) with Zod validation and localStorage persistence.
3. `/today` (**Today**): Risk breakdown cards, 36-hour inline SVG forecast chart with AQI bands + `"Show as table"` toggle, best time windows, and pollutant explanations.
4. `/routines` (**Routines**): Tickable Morning/Daytime/Evening/Night routine with daily progress persistence and `"Regenerate with AI"`.
5. `/indoor` (**Indoor**): Live CADR purifier sizing calculator, `"Open windows now?"` decision, room-by-room hacks grouped by cost, clean-room checklist, and safety warnings.
6. `/alternatives` (**Alternatives**): Top 8 personalised sustainable switches with area/cost filters, `"Not for me"` + `"Undo"`, `"Compare impact"` deep links, and AI weekly start tips.
7. `/impact` (**Impact**): `"What if"` calculator showing emissions (kg CO2e/year) and exposure (% range) in separate bar groups, combined plan totals, and expandable assumptions/sources.
8. `/community` (**Community**): Neighbourhood scaling calculator (default 20 households), plain-text notice generator (Copy / `.txt` download), open-burning reporting callout, and school/workplace AQI rules.
9. `/assistant` (**Assistant**): Grounded Q&A chat (max 800 chars, Enter to send, 180-word concise replies, suggested prompts).
10. `/learn` (**Learn**): US AQI table (noting differences from India's NAQI), why winter inversions trap smog, 8 Myths vs Facts disclosures, and data/factor sources.
11. `/summary` (**Summary**): Printable one-page plan (`@media print`), `"Copy as text"`, JSON profile export/import (validated, max 200 KB), and `"Delete all my data"`.

A global **Scenario switcher** (`Live`, `Moderate`, `Unhealthy`, `Severe smog`, `Hazardous`, `Manual AQI 0–500`) in the header strip allows demonstrating every feature even when local outdoor air is clean or offline.

---

## AI Modes

An always-visible banner at the top of every page shows the active AI state:

- **Server key (`AI assistant: on`):** `GROQ_API_KEY` is configured on the server.
- **User key (`AI assistant: on (using your key)`):** A user enters their own Groq key in the in-app `<dialog>`. The key is kept strictly in React tab memory (never `localStorage`, `sessionStorage`, or cookies) and attached via `x-user-groq-key` only to `/api/advice`, `/api/assistant`, and `/api/notice`.
- **Off (`AI assistant: off...`):** All pages, routines, indoor tips, community notices, and Q&A continue working seamlessly using deterministic built-in rules and honest `"Built from your profile with built-in rules"` / `"Answered from your profile with built-in rules (AI is off)"` labels.

---

## Impact Explanation

- **Commute factors (kg CO2e / passenger-km):**
  - Car: 0.08–0.15 (central 0.12) — UK DESNZ/DEFRA GHG Conversion Factors (2024/2025) & India GHG Program ranges.
  - Two-wheeler: 0.035–0.083 (central 0.05, indicative) — India two-wheeler studies (Shakti/TERI) & UK DESNZ small motorbike.
  - Bus: 0.02–0.104 (central 0.04, indicative) — CEEW/WRI India public bus & UK DESNZ local bus.
  - Metro: 0.008–0.031 (central 0.02, indicative) — India MRTS grid-mix range & UK DESNZ Underground/Metro.
  - Walk / Cycle / Work from home: 0.
- **Idling & cooking:** US DOE / Natural Resources Canada idling burn rates (indicative); WHO Household Air Pollution notes on biomass-to-LPG/induction indoor PM2.5 reductions (indicative).
- **Exposure model:** Transparent 24-hour time-weighted indoor/outdoor infiltration model with stated ranges (`0.55–0.75` closed-window I/O ratio, `0.20–0.38` with adequate purifier, `65–88%` real-world well-fitted N95 reduction, `20–40%` afternoon window reduction).

---

## Assumptions

- Uses the **US AQI** scale (which differs from India's National AQI categories).
- Live air quality uses **Open-Meteo / CAMS modelled data** (~11 km grid resolution), which may differ from a street-level monitor.
- Assumes 240 commuting working days/year (~5 days/week for 48 weeks) for yearly estimates.
- Provides general environmental guidance only, **not medical advice** or health-outcome guarantees.

---

## Security and Privacy

- `import "server-only"` on all `/src/lib/ai/*` and `/src/lib/air/*` modules; `GROQ_API_KEY` is never exposed to the client bundle.
- User-supplied keys stay in React state memory only, are never logged or returned in errors, and are scrubbed from outgoing AI text.
- No personal names or street addresses collected; coordinates are rounded to 2 decimal places (~1 km).
- Strict Zod validation (`.strict()` rejects unknown fields), 20 KB API body cap, per-IP rate limiting, global daily AI request cap (`AI_DAILY_CAP`), 20-minute air cache, and CSP (`default-src 'self'; connect-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers.
- Zero `dangerouslySetInnerHTML`, `eval`, or `innerHTML`.

---

## Accessibility

- Light, calm palette verified for WCAG AA contrast across all 6 AQI categories.
- AQI categories always combine **colour + text name + distinct SVG shape**.
- Skip link, semantic landmarks (`header`, `nav`, `main`, `footer`), one `<h1>` per page, native `<dialog>` for key entry, `aria-live="polite"` announcements, `role="img"` SVG chart with a `"Show as table"` toggle, and `prefers-reduced-motion` support.
- Tested with `jest-axe` across all 11 pages and app shell (zero violations).

---

## Testing

- **Vitest + Testing Library + `jest-axe`**: 21 test suites covering domain schemas, coordinate rounding, corrupted localStorage recovery, AQI boundaries, risk monotonicity (0–500), outdoor window finder, routines/alternatives differentiation & budget guards, impact math, indoor CADR sizing, mocked Open-Meteo & Groq API routes (rate limit, daily cap, oversized body, unknown fields, secret scrubbing), UI accessibility, and end-to-end scenario integration.
- Commands: `npm test`, `npm run test:coverage`, `npm run typecheck`, `npm run lint`, `npm run build`.

---

## Tech Stack

Next.js 14 (App Router), TypeScript, Tailwind CSS, Zod, `groq-sdk`, Open-Meteo Geocoding & Air Quality APIs (CAMS), Vitest, Testing Library, `jest-axe`.

---

## Limitations

- Modelled 11 km CAMS grids can underestimate localized roadside hotspots or indoor cooking spikes.
- Emission factors are indicative ranges; local fuel mix, occupancy, and regional electricity grids vary.
- In-memory rate limits and daily AI caps reset when serverless instances recycle.

---

## Data Attribution

Air quality data: **Open-Meteo**, **CAMS (Copernicus Atmosphere Monitoring Service)**.
