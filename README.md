# SnowInfo

A static, frontend-only website for Japan's ski resorts: season dates, snow status, trail maps and a short intro. Built with Vite, TypeScript and Preact.

- Design: [doc/design-doc.en.md](doc/design-doc.en.md) · [繁體中文](doc/design-doc.zh-tw.md)
- Plan: [doc/plan.en.md](doc/plan.en.md) · [繁體中文](doc/plan.zh-tw.md)
- What to build next, with priorities: [doc/improve-list.en.md](doc/improve-list.en.md) · [繁體中文](doc/improve-list.zh-tw.md) (the older [roadmap](doc/roadmap.en.md) is archived)
- Design notes for a 3D resort view and route planner, Hokkaido only (not built yet): [doc/3d-route-planner.en.md](doc/3d-route-planner.en.md) · [繁體中文](doc/3d-route-planner.zh-tw.md); the order of work: [doc/3d-route-planner-plan.en.md](doc/3d-route-planner-plan.en.md) · [繁體中文](doc/3d-route-planner-plan.zh-tw.md)
- Resort data: [data/resort-list.csv](data/resort-list.csv) ([how to maintain it](data/README.md))
- Ask an AI assistant (Claude, Codex, Gemini) to plan a ski trip from this data: [doc/llm-skills.en.md](doc/llm-skills.en.md) · [繁體中文](doc/llm-skills.zh-tw.md) · on the site: [AI planner](https://yennj12.js.org/SnowInfo/#/ai) and [trip plans](https://yennj12.js.org/SnowInfo/#/plans) made with it (`public/plans/`, listed in `public/data/plans.json`)

## Develop

```sh
npm install
npm run dev            # builds public/data/resorts.json from the CSV, then starts Vite
npm test               # unit tests (Vitest)
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run validate-data  # checks data/resort-list.csv and status-overrides.json
npm run e2e            # Playwright smoke + accessibility tests (desktop and mobile)
npm run build          # production build in dist/, plus resort share pages (resort/<id>/) and sitemap.xml
npm run og-image       # re-renders public/og-image.jpg (the link preview) from scripts/og/og-image.html
npm run normals        # saves 10-season weather normals (public/data/normals/), 25 resorts a run
npm run check-links    # checks every official link in the data; lists what is gone (404) or moved to another site
npm run cross-check    # compares our data with other sources: weather vs JMA AMeDAS, resort data vs OpenStreetMap and terrain models, tickets vs the official pages (with an LLM)
```

`public/data/resorts.json` is generated from `data/resort-list.csv` before every `dev` and `build`; do not edit it by hand.

CI runs data validation, typecheck, lint, unit tests, build and the Playwright tests on every pull request. Every Monday the "Check links" workflow checks the official links and files the ones that are gone or moved as one issue. "Update weather data" is scheduled twice an hour, because GitHub runs schedules late or drops them when busy, and skips the run while the saved weather is less than 2 h 45 min old, so the weather is refreshed about every 3 hours (`scripts/syncPlan.ts`). After it pushes new weather it starts the deploy and the "Data cross-check" workflow, which compares the weather and resort data with independent sources once a Japan day, the lift tickets once a week from Wednesday, and files the disagreements as one issue (two daily schedules catch days without a weather run); on pull requests CI runs its offline part (resort locations against OpenStreetMap). The Playwright tests mock Open-Meteo and the map tiles, so they never depend on live services.

## Data cross-check

`npm run cross-check` checks the same facts from two sources and reports where they disagree:

| Data | Source A (ours) | Source B |
|---|---|---|
| Snow depth, temperature | Open-Meteo model (`public/data/conditions.json`) | JMA AMeDAS stations within 20 km and 300 m of height, at the same 10 minutes |
| Resort location | `data/resort-list.csv` | Middle of the OpenStreetMap runs and lifts |
| Elevations | Official base and top; Open-Meteo 90 m terrain at the lift stations | GSI 標高API (5-10 m terrain) at the same lift stations |
| Lift ticket prices and season | `public/data/details` | The official ticket page fetched now; an LLM reads it when the numbers alone don't match |

Each finding is an error (fix the data) or a warning (worth a look). The LLM is Gemini when `GEMINI_API_KEY` is set, else OpenAI with `OPENAI_API_KEY` (`LLM_PROVIDER` and `LLM_MODEL` override); without a key the ticket differences are listed unread. Locally: `node --env-file=<your .env> --import tsx scripts/cross-check.ts`. For the workflow, add the key as a repository secret.

## Google Maps (optional)

Maps are drawn with MapLibre GL. By default they use the free OpenFreeMap vector map (OpenStreetMap data, no key, labels in English or Japanese kanji, a dark version for dark mode), aerial photos from Japan's GSI (地理院タイル), and hill shading and 3D terrain from the Mapzen terrain tiles on AWS Open Data. If OpenFreeMap is unreachable, the GSI pale map is used. To use Google Maps instead, set a Google Maps Platform key with the **Map Tiles API** enabled:

1. In Google Cloud, create an API key, enable the Map Tiles API, and restrict the key to HTTP referrer `https://yennj12.js.org/*` and to the Map Tiles API. A billing account is required; check Google's current free monthly quota.
2. In the GitHub repo: Settings → Secrets and variables → Actions → New repository secret, named `GOOGLE_MAPS_API_KEY`.
3. Re-run the "Deploy to GitHub Pages" workflow.

The key is built into the page as `VITE_GOOGLE_MAPS_KEY`, so it is visible to visitors; the referrer restriction is what protects it. Locally, put `VITE_GOOGLE_MAPS_KEY=...` in `.env.local`. When the key is missing or Google refuses it, the maps keep the free OpenFreeMap map. Aerial photos always come from GSI. Runs, lifts and flags are drawn the same way on either base map.

## Weather warnings and closures

Resorts with serious weather or a closure are flagged on their card and at the top of their page, and the list can be narrowed to them.

- **Weather warnings** come from JMA (気象庁): blizzard (暴風雪), heavy snow (大雪) and storm (暴風) warnings and special warnings for the resort's municipality. The "Update weather data" workflow saves them in `public/data/alerts.json` every 3 hours; the site ignores the file when it is more than 6 hours old. Advisories (注意報) are left out. Most resorts match their municipality by name; for municipalities JMA splits into parts, `JMA_AREA_PICKS` in `src/data/alerts.ts` names the part. The job warns about resorts it can't place. It reads JMA's current warning files (`warning/data/r8/`, used since JMA changed its warning system in May 2026; the older `warning/data/warning/` files stopped updating). When no office file can be read, or the newest JMA report is more than 2 days old, the job still saves the weather but keeps the old warnings file and fails the run, so a broken source gets noticed.
- **Closures** are entered by hand from official resort news in `public/data/closures.json`: `resortId`, `kind` (`closed` or `partly_closed`), `from` and optionally `until` (YYYY-MM-DD, Japan time), `sourceUrl` (https) and optionally `note: { en, zhTW }`. A closure shows only on its days. `npm run validate-data` checks the file.

## Status overrides

`public/data/status-overrides.json` holds statuses confirmed from official resort news. Each entry needs `resortId`, `status`, `sourceUrl` (https) and `updatedAt` (YYYY-MM-DD), and optionally `note: { en, zhTW }`. An entry older than 7 days is ignored. `npm run validate-data` checks the file. Pushes to `main` deploy to GitHub Pages.
