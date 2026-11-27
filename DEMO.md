# 2-Minute Demo Script — Urban Air Quality Assistant

1. **AI Status & Scenario Strip (0:00–0:20):**
   - Open the app (`http://localhost:3596` or the deployed URL).
   - Point out the always-visible top AI banner (`AI assistant: on` or `Add your own key` dialog, where keys stay strictly in tab memory).
   - Show the location & air quality strip with `AqiBadge` (number + category name + unique shape).

2. **Setup a Sensitive Household (0:20–0:45):**
   - Click **Setup** (`/setup`).
   - Pick **New Delhi** (Step 1), add an adult + a **child with asthma** (Step 2), set an **apartment with road-facing windows and 20 sqm main room** (Step 3), and **12 km car commute + school run** (Step 4). Save profile.

3. **Switch to Severe Smog & Inspect Today (0:45–1:05):**
   - Open **Change location or scenario** in the top strip and pick **Severe smog**.
   - On `/today`, highlight how the risk level shifted up for the child with asthma, the urgent protective Callout, the 36-hour inline SVG forecast chart + **Show as table** toggle, and honest empty-window guidance.

4. **Routines & Indoor Purifier Sizing (1:05–1:25):**
   - Open `/routines`: show Morning/Daytime/Evening/Night tailored steps, tick off an item, and click **Regenerate with AI** (showing `"Personalised by AI"` or honest rules fallback).
   - Open `/indoor`: show `"No — keep windows closed"`, the **270–324 m³/h CADR** calculation for the 20 sqm room, and free/low-cost hacks first.

5. **Impact, Community Notice, Assistant & Print (1:25–2:00):**
   - Open `/impact`: select switching from **Car → Metro** and **Fitted N95 + Purifier**, noting separated emissions (`kg CO2e/year`) and exposure (`% range`) charts plus expandable assumptions.
   - Open `/community`: generate a **friendly RWA/neighbours notice** with 2 selected actions and click **Copy**.
   - Open `/assistant`: click **"What is the single best change I can make?"** and show the concise, grounded plain-text reply.
   - Open `/summary`: click **Print this plan** (or **Copy as text**) to show the clean printable 1-page family takeaway.
