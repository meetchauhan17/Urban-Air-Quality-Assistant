<div align="center">

# AeroPure — Urban Air Quality Assistant

**Smog-ready daily routines, 36-hour clean outdoor windows, room CADR sizing, and grounded GenAI guidance built for urban households and communities.**

<p>
  <a href="https://urban-air-quality-assistant-chi.vercel.app">
    <img src="https://img.shields.io/badge/Live_App-Vercel_Production-0F766E?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App on Vercel" />
  </a>
  <a href="https://github.com/meetchauhan17/Urban-Air-Quality-Assistant">
    <img src="https://img.shields.io/badge/Repository-GitHub_Public-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Public Repository" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-14.2.35-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 14.2.35" />
  <img src="https://img.shields.io/badge/TypeScript-5_Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/React-18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Zod-Validated-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod Validation" />
  <img src="https://img.shields.io/badge/Vitest-24_Suites_%7C_75_Tests-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="24 Suites 75 Tests Passing" />
  <img src="https://img.shields.io/badge/Coverage-98.14%25-16A34A?style=flat-square" alt="98.14% Test Coverage" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG_AA_%7C_jest--axe-0D9488?style=flat-square" alt="WCAG AA Verified" />
</p>

[Live Demo](https://urban-air-quality-assistant-chi.vercel.app) · [Architecture](#system-architecture) · [How It Works](#how-the-solution-works) · [GenAI Layer](#genai-integration--modes) · [Security](#security--privacy) · [Local Setup](#local-development)

</div>

---

> [!IMPORTANT]
> **Disclaimer:** AeroPure provides general environmental and clean-air planning guidance, not medical advice. Seek medical care immediately if anyone experiences trouble breathing, chest pain, wheezing, or severe symptoms.

---

## Chosen Vertical

**`[Challenge 6]` Urban Air Quality Assistant** — An accessible, privacy-first web assistant that translates raw urban smog indices into household-calibrated routines, cleaner outdoor timing windows, indoor filtration sizing, lower-emission commute comparisons, and ready-to-share community notices.

---

## Live Deployment & Access

| Resource | Status | Location |
| :--- | :--- | :--- |
| **Production App** | `READY` (Public `200 OK`) | https://urban-air-quality-assistant-chi.vercel.app |
| **Source Repository** | Public (`< 1 MB`, single `main` branch) | https://github.com/meetchauhan17/Urban-Air-Quality-Assistant |
| **Live Air & Weather Feeds** | Keyless Free APIs | Open-Meteo (CAMS + Weather), OpenStreetMap Nominatim, BigDataCloud |
| **Run Locally (Optional AI)** | `NODE >= 22` | Copy `.env.example` to `.env`, set `GROQ_API_KEY`, run `npm install && npm run dev` |

> [!TIP]
> **Try every feature cleanly with zero setup:** If `GROQ_API_KEY` is not set, AeroPure automatically runs every page using deterministic built-in rules. Visitors can also supply a temporary tab-only key via the **Add your own key** button in the header banner or switch outdoor air modes with the global **Scenario switcher** (`Live`, `Moderate`, `Unhealthy`, `Severe smog`, `Hazardous`, `Manual AQI`).

---

## System Architecture

```mermaid
flowchart LR
  U["Browser UI (11 Next.js Pages)\nlocalStorage Profile + React Tab Memory"] -->|"Validated Queries / Context"| API["Next.js App Router APIs\nRate Limit + 20KB Cap + Strict Zod"]
  API -->|"/api/air & /api/weather\n20m Cache + 2h Stale Fallback"| OM["Open-Meteo CAMS Air Quality\n& Open-Meteo Weather Dispersion"]
  API -->|"/api/geocode\nForward & Reverse Lookup"| GEO["Open-Meteo Geocoding\n+ OSM Nominatim + BigDataCloud"]
  API -->|"/api/advice /api/assistant /api/notice"| GATE{"AI Mode Check\n& AI_DAILY_CAP"}
  GATE -->|"Server Key or\nx-user-groq-key"| GROQ["Groq API\nllama-3.3-70b-versatile"]
  GATE -->|"AI Off / Capped / Upstream Error"| DET["Deterministic TypeScript\nFallback Engine"]
  GROQ -->|"Secret Scrubbing + Zod Parse"| API
  DET --> API
```

---

## Approach and Logic

AeroPure separates **deterministic safety math** from **natural-language personalisation** so advice stays reproducible, grounded, and offline-resilient:

1. **Deterministic TypeScript Rule Engines (Always Active):**
   - `assessRisk`: Maps US AQI (`0–500`) and household sensitivity profiles (infants, children, older adults, asthma, COPD, heart disease, pregnancy, respiratory allergies) to Levels `0–5`, shifting vulnerable households one caution tier stricter at `AQI >= 101`.
   - `findOutdoorWindows`: Scans the 36-hour hourly forecast for up to 3 cleanest contiguous windows per activity (`walk-or-exercise`, `school-run`, `airing-the-home`), explicitly reporting when no window meets the safe threshold.
   - `generateRoutine` & `recommendAlternatives`: Build Morning/Daytime/Evening/Night checklists and select top 8 actions from a 28-item catalog matched to Indian urban winter smog and constrained strictly within the user's budget band.
   - `sizePurifier` & `indoorHacks`: Compute required room CADR (`area (m²) * ceiling height (m) * target ACH`) and prioritise zero-cost and low-cost sealing steps.
   - `compareScenarios`: Estimates annual greenhouse gas deltas (`kg CO2e/year`) and daily `PM2.5` exposure percentage ranges with explicit formulas and cited ranges.
2. **Privacy-Safe Context Bridge (`buildContext`):**
   - Strips raw user names, street addresses, and raw browser secrets. Sends only 2-decimal rounded coordinates (`~1 km` grid), normalized air/weather telemetry, sensitivity categories, and engine suggestions to GenAI routes.

### Household Calibration Examples

| Persona | Conditions | Automated System Behavior |
| :--- | :--- | :--- |
| **Metro Family (Infant + Asthma)** | Severe Smog (`AQI ~320`), apartment near road | Elevates risk to Level 5; omits outdoor airing windows; recommends fitted N95/FFP2 masks, window sealing, and bedroom purifier CADR (`20 sqm * 2.7 m * 6 ACH = 324 m³/h`). |
| **Senior Couple (Low Budget)** | Unhealthy air (`AQI ~175`), independent home, biomass fuel | Shifts caution tier up for seniors; hides medium/high-cost purifier hardware; prioritises solid-fuel replacement alternatives, draught strips, and exhaust ventilation. |
| **Remote Worker (Daily Runner)** | Moderate–Unhealthy air, `0 km` daily commute | Suppresses irrelevant vehicle-switch cards; reschedules outdoor runs to the lowest hourly forecast window or moves training indoors above `AQI 150`. |

---

## How the Solution Works

### Application Pages (11 Routes)

| Route | Title | Key Capabilities |
| :--- | :--- | :--- |
| `/` | **Home** | Current US AQI badge, headline guidance, why-this-advice bullets, top 3 actions, next clean window, and one-click Severe Smog toggle. |
| `/setup` | **Setup Wizard** | 4-step validated household wizard (Location, Household, Home, Lifestyle) + 1-click demo profile and keyboard focus management. |
| `/today` | **Today** | 36-hour inline SVG forecast chart with AQI bands + `Show as table` toggle, clean windows, pollutant breakdown, and live wind-dispersion brief. |
| `/routines` | **Daily Routines** | Tickable Morning, Daytime, Evening, and Night actions persisted per day with optional AI personalisation. |
| `/indoor` | **Indoor & CADR** | Live room CADR calculator, **Open windows now?** decision badge, cost-grouped indoor hacks, and clean-room checklist. |
| `/alternatives` | **Alternatives** | Top 8 budget-matched sustainable switches, area/cost filters, dismiss + undo state, impact deep-links, and AI quick-start guidance. |
| `/impact` | **Impact Calculator** | Interactive "What if" comparisons separating `kg CO2e/year` emissions and `%` PM2.5 exposure bars with cited source ranges. |
| `/community` | **Community** | Neighbourhood scaling calculator (`20` households default), notice generator (`Copy` / `.txt` export), reporting links, and school/workplace rules. |
| `/assistant` | **AI Assistant** | Context-grounded Q&A (`800`-char input limit, concise plain-text answers under `180` words, built-in fallback when AI is off). |
| `/learn` | **Learn** | US AQI vs India NAQI explanation cards, winter temperature inversion science, 8 Myths vs Facts disclosures, and factor references. |
| `/summary` | **Summary & Data** | Print-ready (`@media print`) plan, `Copy as text`, strict Zod JSON profile export/import (`<= 200 KB`), and one-click `Delete all my data`. |

### Live Data APIs & Fallback Stack

| Endpoint | Upstream Sources (Keyless & Free) | Caching & Resilience |
| :--- | :--- | :--- |
| `GET /api/air` | Open-Meteo Air Quality (`us_aqi`, `pm2_5`, `pm10`, `no2`, `o3`, `so2`, `co`, `dust`, `uv_index`, 36h forecast) | `20m` fresh cache + `2h` stale fallback on outage |
| `GET /api/weather` | Open-Meteo Weather (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `wind_direction_10m`, `precipitation`) | `20m` cache + wind-trapping dispersion summary |
| `GET /api/geocode` | Open-Meteo Geocoding -> OpenStreetMap Nominatim (`search` / `reverse`) -> BigDataCloud | Bounded coordinate rounding (`~1 km`), `20m` reverse cache |
| `GET /api/ai-status` | Server environment inspection (`GROQ_API_KEY`) | Never returns or exposes secret material |

---

## GenAI Integration & Modes

All AI endpoints use **Groq Cloud (`groq-sdk`)** running **`llama-3.3-70b-versatile`** (`src/lib/ai/groq.ts`), with deterministic fallback builders (`src/lib/ai/fallback.ts`):

| Route | Triggered From | Purpose & Strict Constraints |
| :--- | :--- | :--- |
| `POST /api/advice` | `/routines`, `/indoor`, `/alternatives` | Personalises rule-engine outputs into strict Zod-validated JSON (`summary` + `1–6 items`); never invents measurements, brands, or prices. |
| `POST /api/assistant` | `/assistant` | Household-grounded air-quality Q&A (`800`-char prompt limit, plain text under `180` words, off-topic polite refusal). |
| `POST /api/notice` | `/community` | Drafts ready-to-paste plain-text notices for `neighbours`, `school`, `workplace`, or `rwa` in `friendly` or `formal` tone. |

### Active AI Modes (Visible in Global Banner)

- **Server key (`AI assistant: on`):** Uses `GROQ_API_KEY` server-side only; protected by per-IP rate limits and `AI_DAILY_CAP` (configured at `500` in production).
- **User key (`AI assistant: on (using your key)`):** Held strictly in React component tab memory (never `localStorage`, `sessionStorage`, or cookies) and forwarded only via `x-user-groq-key` to `/api/advice`, `/api/assistant`, and `/api/notice`.
- **Fallback mode (`AI assistant: off`):** Runs deterministic rules cleanly across all 11 pages with explicit attribution labels.

---

## Impact & Exposure Methodology

- **Commute emission ranges (`kg CO2e / passenger-km`):**
  - Car: `0.08–0.15` (central `0.12`) — UK DESNZ/DEFRA GHG Conversion Factors & India GHG Program ranges.
  - Two-wheeler: `0.035–0.083` (central `0.05`, indicative) — Shakti/TERI India studies & UK DESNZ small motorbike factors.
  - Bus: `0.02–0.104` (central `0.04`, indicative) — CEEW/WRI India public bus & UK DESNZ local bus factors.
  - Metro: `0.008–0.031` (central `0.02`, indicative) — India MRTS grid-mix range & UK DESNZ rail/metro.
  - Walk / Cycle / Work from home: `0`.
- **Exposure model:** Transparent 24-hour time-weighted indoor/outdoor infiltration model (`0.55–0.75` closed-window I/O ratio, `0.20–0.38` with adequate purifier CADR, `65–88%` real-world well-fitted N95 reduction, `20–40%` afternoon window timing reduction).

---

## Assumptions & Limitations

- Uses the **US AQI** scale (`0–500`), which uses different breakpoints than India's National AQI (explained explicitly on `/learn`).
- Open-Meteo / CAMS operates on an `~11 km` atmospheric model grid and may under-represent street-canyon traffic spikes or indoor cooking fumes.
- Yearly commute figures assume `240` working commuting days/year (`5 days/week * 48 weeks`).
- Serverless rate limiting and `AI_DAILY_CAP` counters live in instance memory and reset across cold starts.

---

## Security & Privacy

> [!NOTE]
> Security headers and server guards are enforced at framework and route boundaries rather than relying only on client checks.

- **Server isolation (`import "server-only"`):** Enforced across `src/lib/ai/*`, `src/lib/air/*`, and `src/lib/server/*`; secrets never reach client JS bundles.
- **Transport & Document Headers (`next.config.mjs`):** Production CSP (`script-src 'self' 'unsafe-inline'` with `unsafe-eval` restricted strictly to local dev), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `no-store` cache controls on pages/APIs.
- **Input & Abuse Guards (`src/lib/server/requestGuard.ts`):** `20 KB` payload cap (header and byte-length verified), `.strict()` Zod schemas rejecting unexpected fields, `429` fixed-window IP rate limiting, `15s` Groq timeout + bounded retries, and `scrubSecret` output sanitization.
- **Data Minimization:** Zero accounts, zero analytics cookies, zero street addresses, and 2-decimal rounded coordinates (`~1 km`). Zero `dangerouslySetInnerHTML`, `eval`, or `innerHTML`.

---

## Accessibility

- High-contrast light calm palette verified against **WCAG AA** requirements for every AQI severity level.
- Every AQI badge combines **colour + category label + distinct geometric SVG shape**.
- Skip link (`#main-content`), semantic landmarks (`header`, `nav`, `main`, `footer`), single `<h1>` per page, keyboard-focus validation summaries on `/setup`, native `<dialog>` for key entry, `aria-live="polite"` status announcements, accessible SVG forecast chart with `"Show as table"` toggle, and `prefers-reduced-motion` CSS support.
- Zero violations verified with `jest-axe` across all interactive views.

---

## Project Structure

```text
src/
├── app/
│   ├── api/                 # API route handlers (air, weather, geocode, advice, assistant, notice, ai-status)
│   ├── setup/               # Modular 4-step household setup page
│   ├── today/               # 36h forecast, outdoor windows, pollutants & wind dispersion
│   ├── routines/ indoor/ alternatives/ impact/ community/ assistant/ learn/ summary/
├── components/
│   ├── landing/             # Home overview & scenario preview
│   ├── setup/               # Focused step components (LocationStep, HouseholdStep, HomeStep, LifestyleStep, ReviewStep)
│   ├── shell/               # AppShell, AirContextStrip, AppStateProvider, AiKeyDialog, RequireProfile
│   ├── today/               # Accessible SVG HourlyForecastChart & tabular toggle
│   └── ui/                  # Design-system primitives (Button, Card, Callout, AqiBadge, Field, Select, Table)
└── lib/
    ├── ai/                  # Groq completion client + deterministic fallbacks
    ├── air/                 # Modular HTTP/retry base, Open-Meteo Air, Weather, and Nominatim/BigDataCloud geocoder
    ├── data/                # 28-item alternatives catalog + cited emission/exposure factors
    ├── domain/              # Strict Zod schemas + privacy-safe AI context contract
    ├── engine/              # Pure deterministic risk, window, routine, CADR, impact & scenario engines
    ├── hooks/               # useAirQuality + coordinated weather fetch hook
    ├── server/              # Shared rateLimit + parseCoordinateQuery / parseAndValidateBody guards
    └── storage/             # SSR-safe localStorage profile store with corruption backup recovery
tests/                       # 24 Vitest suites (domain, engine, storage, location, server guards, API, UI + jest-axe)
```

---

## Testing & Verification

| Check | Command | Verified Result |
| :--- | :--- | :--- |
| **Test Suite & Coverage** | `npm run test:coverage` | **24 test files / 75 tests passing** · **98.14% statement/line coverage** across `src/lib` (`100%` on `domain`, `location`, `requestGuard`, `rateLimit`) |
| **Type Safety** | `npm run typecheck` | `0` TypeScript errors (`strict: true`) |
| **Static Linting** | `npm run lint` | `0` ESLint errors or warnings (`next/core-web-vitals`) |
| **Code Formatting** | `npx prettier --check "src/**/*.{ts,tsx}"` | Consistent formatting across all source files |
| **Production Build** | `npm run build` | `22 / 22` App Router static & dynamic routes compiled cleanly |

---

## Local Development

```bash
git clone https://github.com/meetchauhan17/Urban-Air-Quality-Assistant.git
cd Urban-Air-Quality-Assistant
npm install
cp .env.example .env   # Optional: add GROQ_API_KEY and AI_DAILY_CAP=500
npm run dev            # Runs at http://localhost:3000 (isolated .next-dev build dir)
```

### Environment Variables

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Optional | Unset (rules mode) | Enables server-side Groq completions (`llama-3.3-70b-versatile`) |
| `AI_DAILY_CAP` | Optional | `500` | Daily server-wide AI request cap across routes |

---

<div align="center">
  <sub>Data Attribution: Open-Meteo, CAMS (Copernicus Atmosphere Monitoring Service), OpenStreetMap Nominatim, and BigDataCloud.</sub>
</div>
