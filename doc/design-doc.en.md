# SnowInfo — Japan Ski Resort Info Site: Design Doc

As of 2026-12-07 · [繁體中文版](design-doc.zh-tw.md) · [Implementation plan](plan.en.md)

## Overview

SnowInfo is a static, frontend-only website for browsing Japan's ski resorts in one place. For each resort it shows the season dates, a snow-condition status, the trail map and a short introduction. It needs no backend: resort data ships as JSON with the site, and live weather comes straight from Open-Meteo's free API in the browser.

### Goals

- One page that lists every covered resort, filterable by region, prefecture and snow status.
- A detail page per resort: season dates, current snow status, trail map, basic intro, official links.
- A clear status for each resort: **Off-season**, **No snow yet**, **Snowing / base building**, **Ready to open**, **Open**, **Season ended**.
- Fast and simple: static hosting, no login, no server, first load under 200 KB of JS.
- Bilingual UI: English and Traditional Chinese (zh-TW), with resort names also shown in Japanese.

### Scope: which resorts (v1)

v1 covers the union of these lists, with duplicates merged:

1. Every resort on NAVITIME Japan Travel's ski and snowboard page: <https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard>.
2. Every operating ski area in Hokkaido. SnowJapan counts 126 for the 2026–27 season ([source](https://www.snowjapan.com/ski-areas-in-japan/hokkaido)).
3. The main resorts in the rest of Japan (added 2026-12-08, 162 resorts): every ski area with at least 3 lifts and 300 m of vertical, plus the best-known smaller ones, so each region with skiing is covered. `data/README.md` gives the exact rule.

The NAVITIME count is not known yet: the site refuses automated fetches, so its list is copied by hand (see the plan). Expect roughly 200–250 resorts in total.

### Non-goals (v1)

- No backend, database or user accounts.
- No lift-by-lift or run-by-run live open/closed status.
- No booking, lift tickets or accommodation.
- No ads or paid subscriptions (this keeps the site within Open-Meteo's free, non-commercial terms).
- No scraping of resort websites from the browser (CORS and terms of use rule it out).

## Data sources and data strategy

Japan has no public, CORS-enabled API for ski resort operating status, so the site combines three layers: a curated static dataset, live weather from Open-Meteo, and a small manual override file. Static data changes a few times a season; weather changes hourly.

| Data | Source | How the site gets it | Update frequency |
| --- | --- | --- | --- |
| Name (JA/EN/zh-TW), prefecture, coordinates, elevation, number of runs and lifts, intro | NAVITIME and SnowJapan lists for scope; details from official resort sites | `public/data/resorts.json`, bundled with the site | Once a season |
| Season dates (planned opening and closing) | Official resort announcements | Same file, `season` field | Once a season, when resorts announce |
| Snow depth, recent snowfall, temperature | [Open-Meteo](https://open-meteo.com/) forecast API, free tier | `fetch` from the browser, batched coordinates, cached in `localStorage` for 1 hour | Hourly |
| Confirmed status ("opened today", "delayed") | Official resort news, entered by hand | `public/data/status-overrides.json` | As needed, by a pull request |
| Weather warnings (blizzard, heavy snow, storm) | [JMA](https://www.jma.go.jp/bosai/warning/) (気象庁) warnings and special warnings for the resort's municipality | The weather job fetches them into `public/data/alerts.json`; not shown when the file is over 6 hours old | Every 3 hours |
| Closures ("closed today", "lifts stopped") | Official resort news, entered by hand | `public/data/closures.json`, with the day or days it applies | As needed, by a pull request |
| Trail map | Official trail map image or PDF, plus OpenStreetMap piste data | Link or image URL in `resorts.json`; piste overlay tiles from [OpenSnowMap](https://www.opensnowmap.org/) on the map | Once a season |

Rules for the data:

- Every resort record carries a `sourceUrl` and an `updatedAt` date, shown in the UI.
- Weather-model snow depth is an estimate for the resort's coordinates, not a measured base. The UI labels it "estimated".
- Official trail maps are linked, not rehosted, unless the resort allows it. OpenSnowMap data is ODbL and needs attribution.
- With 200+ resorts, manual overrides cover only the larger resorts; the rest rely on the estimated status.

### Open-Meteo free tier (decided)

The site uses Open-Meteo's free tier. Terms as of 2026-12-07 ([terms](https://open-meteo.com/en/terms), [pricing](https://open-meteo.com/en/pricing)):

| Item | Free tier |
| --- | --- |
| Limits | Under 10,000 calls a day, 5,000 an hour, 600 a minute; 300,000 a month |
| How limits apply | By IP address and application |
| Use | Non-commercial only: no ads, no subscriptions. Donations are allowed |
| Licence | CC BY 4.0: attribution required, and any changes to the data must be stated |
| API key | Not needed |
| Uptime | No guarantee |

What this means for the design:

- The footer shows "Weather data by Open-Meteo.com (CC BY 4.0)" with a link, and notes that snow status is derived from that data.
- Calls run from each visitor's browser, so limits apply per visitor IP, not to the site as a whole.
- Coordinates are sent in chunks of up to 100 per request, so 250 resorts take 3 requests per visitor per hour.
- Budget is safe even if Open-Meteo counts each location as one call: 250 per visitor per hour, under 5,000 an hour. A single shared hourly fetch (a scheduled GitHub Action) would use 24 × 250 = 6,000 a day, under 10,000.

## Architecture and tech stack

The app is a single-page app built with Vite, TypeScript and Preact, served as static files. The browser loads the bundled resort JSON, fetches weather for all resorts from Open-Meteo in a few batched calls, merges in manual overrides, and computes each resort's status on the client.

```mermaid
flowchart LR
  subgraph Host["Static host (GitHub Pages)"]
    R["resorts.json<br/>names, seasons, maps"]
    O["status-overrides.json<br/>official status by hand"]
  end
  subgraph Browser["Browser (Preact SPA)"]
    L["Load resort data"]
    W["Weather client<br/>batched calls, 1 h cache"]
    C["computeStatus()"]
    U["UI: list, map, detail"]
  end
  subgraph Public["Public services"]
    M["Open-Meteo API (free tier)"]
    T["Map servers<br/>OpenFreeMap or Google, GSI photos,<br/>terrain tiles, OpenSnowMap"]
  end
  R --> L
  L -- coordinates --> W
  W --> C
  O --> C
  C --> U
  M --> W
  T --> U
```

The static host only serves files; the browser loads them, pulls weather and map tiles from public services, and computes every status itself.

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite + TypeScript | Fast dev server, typed data model, static output |
| UI | Preact (about 4 KB) + Preact Signals | Components and state without React's size; plain JSX |
| Routing | Hash router (`#/`, `#/resort/:id`) | Works on any static host with no rewrite rules |
| Map | MapLibre GL with the OpenFreeMap vector map (liberty, or dark in dark mode; labels in English, or Japanese kanji for zh-TW since the tiles have no Traditional Chinese names); Google Map Tiles API tiles instead when a key is set at build time (`VITE_GOOGLE_MAPS_KEY`); a Standard / Aerial photo (GSI) / Terrain (hill shading from Mapzen terrain tiles) switch on every map and a 3D toggle on resort pages; runs and lifts drawn from saved OSM data, else the OpenSnowMap overlay; one HTML flag marker per resort in its status colour | No API key needed; vector labels follow the page language and theme; the same flags and runs on every base map. MapLibre (~300 kB gzipped) loads only when a map is shown. Flags shrink when zoomed out (no clustering). If OpenFreeMap is down, the GSI pale map is used |
| Styling | Plain CSS with custom properties, light and dark themes | No CSS framework to learn or ship |
| i18n | One typed dictionary per language (`en`, `zh-TW`) in `src/i18n.ts` | Two languages do not need a library; missing keys fail typecheck |
| Tests | Vitest for status logic and data validation; Playwright smoke test | Status rules and data quality are the real risks |
| Hosting | GitHub Pages or Cloudflare Pages | Free, deploy on push |

A framework-free version (vanilla TS + Web Components) is possible, but list filtering, a detail view and language switching are easier to keep tidy with small components.

### Project structure

```
snowinfo/
  public/
    data/
      resorts.json           # curated static data
      status-overrides.json  # manual official status
    trailmaps/               # only maps we may host
  scripts/
    validate-data.ts         # schema + duplicate + coordinate checks (CI)
  src/
    main.tsx                 # app entry, router
    types.ts                 # Resort, Conditions, SnowStatus
    data/
      loadResorts.ts
      weather.ts             # Open-Meteo client, chunking + cache
      status.ts              # computeStatus()
    pages/
      ResortList.tsx
      ResortDetail.tsx
    components/
      ResortCard.tsx  StatusBadge.tsx  Filters.tsx
      ResortMap.tsx   TrailMap.tsx     LangSwitch.tsx
      Attribution.tsx
    i18n/  en.json  zh-TW.json
    styles/  base.css
  index.html
```

## Data model and snow status logic

Three TypeScript types carry the whole app: `Resort` (static), `Conditions` (weather) and `SnowStatus` (computed). One pure function, `computeStatus()`, turns them into the badge the user sees.

```ts
type Region = 'hokkaido' | 'tohoku' | 'kanto' | 'chubu' | 'kansai' | 'chugoku' | 'shikoku' | 'kyushu';

interface Resort {
  id: string;                       // 'niseko-grand-hirafu'
  name: { ja: string; en: string; zhTW: string };
  region: Region;
  prefecture: string;               // 'Hokkaido'
  subRegion?: string;               // 'Shiribeshi', 'Kamikawa', ...
  location: { lat: number; lon: number };
  elevation?: { base?: number; top?: number };   // metres
  stats?: { runs?: number; lifts?: number; longestRunKm?: number };
  season: { plannedOpen: string; plannedClose: string };  // ISO dates
  intro?: { en: string; zhTW: string };
  factsSource?: string[];          // official pages the intro and stats come from
  trailMap?: { imageUrl?: string; pdfUrl?: string; officialPage: string };
  website: string;
  listedOn: ('navitime' | 'snowjapan-hokkaido' | 'japan-main')[];   // why it is in scope
  sourceUrl: string;
  updatedAt: string;
}

interface Conditions {
  snowDepthCm: number;     // estimated, at the resort's coordinates
  snowfall7dCm: number;    // sum of the last 7 days
  tempC: number;
  fetchedAt: string;
}

type SnowStatus =
  | 'off_season' | 'no_snow' | 'base_building'
  | 'ready_to_open' | 'open' | 'season_ended';

interface StatusOverride {
  resortId: string;
  status: SnowStatus;
  note?: { en: string; zhTW: string };  // 'Opening delayed to Dec 20'
  sourceUrl: string;
  updatedAt: string;
}
```

Small local ski areas often have no published elevation, run count or trail map, so those fields are optional and the UI hides empty blocks.

### Status rules

`computeStatus(resort, conditions, override, today)` checks the rules top to bottom and returns the first match. A manual override always wins and shows as "Official"; every other status shows as "Estimated".

| Order | Status | Rule | Badge |
| --- | --- | --- | --- |
| 1 | (override) | An override exists and is under 7 days old | Override's status, marked "Official" |
| 2 | Season ended | Today is after `plannedClose` | Grey |
| 3 | Open | Today is between `plannedOpen` and `plannedClose`, and snow depth is at least 30 cm | Green |
| 4 | Ready to open | Today is within 14 days before `plannedOpen` and snow depth is at least 30 cm | Teal |
| 5 | Snowing / base building | Snow depth is at least 5 cm, or 7-day snowfall is at least 10 cm (and rules 3–4 did not match) | Blue |
| 6 | No snow yet | Within 45 days of `plannedOpen` and snow depth under 5 cm | Amber |
| 7 | Off-season | Anything else | Grey |

Resorts marked not operating this season are always Off-season. When weather is unavailable, the rules fall back to season dates: Open in season, Ready to open within 14 days before opening, otherwise Off-season or Season ended. When season dates are unconfirmed, only snow is used: Snowing / base building with snow, No snow yet in November–April, otherwise Off-season.

The 5 cm, 30 cm, 14-day and 45-day thresholds live in one config object, so they can be tuned without touching the rules. Each threshold gets a unit test.

### Weather call

Open-Meteo accepts comma-separated `latitude` and `longitude` lists. The client splits resorts into chunks of up to 100, asks for hourly `snow_depth` and daily `snowfall_sum` for the past 7 days plus today and 3 forecast days, and caches the merged result in `localStorage` for 1 hour. A scheduled GitHub workflow saves the same data every 3 hours to `public/data/conditions.json`, and a daily row per resort to `data/history/YYYY-MM.csv`. The app reads the saved file first and calls Open-Meteo only when that file is more than 4 hours old (see `data/README.md`). If a call fails or takes more than 8 seconds, the page still renders with season-date status only and a "weather unavailable" note.

The resort page also asks the Open-Meteo archive (ERA5) for daily snowfall and temperatures and hourly snow depth: November 1 to March 31 of each of the last 3 seasons (three requests, cached for 30 days) and this season from October 1 (cached for a day). February 29 is left out so seasons line up day by day. "Deep enough to open" is the status rule's 30 cm, held for 3 days in a row. These are model estimates for the grid cell, not resort records; the page says so.

## Pages and UI

The site has three pages: a landing page, a resort list with a map, and a resort detail page. Both are mobile-first. The theme follows the system setting unless the reader picks light or dark in the header; the choice is saved.

### Landing page (`#/`)

- Headline, a search box that opens the list with the query, and buttons to browse all resorts or only open ones.
- Live numbers: open now, number of ski areas, deepest snow, and when the weather was updated (Japan time).
- The six resorts with the deepest snow, a map of every resort as flags, links per region, where the data comes from, and download links for the raw data.
- Links shared before the landing page existed (`#/?q=…`) open the list and are rewritten to `#/resorts?q=…`.

### Resort list (`#/resorts`)

- Header: site name, Home / Resorts tabs, theme switch (system / light / dark), language switch (EN / 繁中).
- Overview above the filters: open resorts out of all resorts that match the search and place filters, with a bar for the share (the status chips don't change it, so the total stays the size of the area); when the weather and the resort list were last updated, in Japan time; and download links for the raw data (resorts.json, conditions.json, the resort CSV and the daily history CSVs).
- Filters: region, prefecture, city/town (with resort counts, narrowed by the region and prefecture), status (multi-select chips), and search in English, Japanese or Traditional Chinese. Filters are kept in the URL query so a view can be shared. On phones the dropdowns fold behind a "Filters" button that counts the active ones, and the status chips scroll sideways in one row.
  - The search box suggests resort names as you type and has a one-tap clear button.
  - Each status chip shows how many resorts it would give with the other filters; chips that would give none are dashed and muted.
  - A "Fresh snow" chip keeps resorts with 10 cm or more of snowfall in the last 7 days (`fresh=1` in the URL).
  - When any resort matching the other filters has a weather warning or closure, a red banner says how many, with "Show only these" (`alerts=1` in the URL).
  - Active filters appear as removable tokens under the chips, with "Clear all". Clearing keeps the sort and list/map view, since they arrange results rather than narrow them.
- Sort: status (open first), snow depth, name, planned opening date.
- Maps open centred on Japan's main islands and zoom to the results only when a place filter (search, region, prefecture or town) is set; status chips don't move the map.
- Wide screens (960 px and up): a map of all of Japan on the left, sticky while the cards scroll on the right; one flag per shown resort, coloured by status, with a legend for the colours and a popup giving status, snow depth and a link. Narrow screens: a List / Map toggle instead, with the map fitted to the shown resorts. Cards come 60 at a time with a "Show more" button; placeholder cards hold the space until weather arrives, so cards don't jump when statuses change.
- Card content: name (EN or zh-TW, with Japanese below), prefecture, status badge, the most serious alert when there is one (red for JMA special warnings and closures, amber for warnings and partial closures, with "+N more"), estimated snow depth with a small bar against the depth needed to open, planned season dates.

### Resort detail (`#/resort/:id`)

On wide screens (1024 px and up) the season, ticket prices, getting there and links sit in a right-hand column.

| Block | Content |
| --- | --- |
| Hero | Name in three languages, prefecture, status badge with "Official" or "Estimated" label, "Visit official site" button when the official URL is known; below it, every weather warning and closure in force, most serious first, with when it was issued and a link to JMA or the official notice |
| Season | Planned opening and closing dates, days until opening or closing |
| Snow now | Estimated snow depth, 7-day snowfall, 3-day forecast snowfall, temperature; a meter of depth against the ~30 cm needed to open; a daily snowfall chart (7 past days, today, 3 forecast days); last-fetched time |
| Weather and outlook | Current weather. **Season at a glance**: one or two plain sentences, then three tiles: opening (planned date and countdown, the date the model's snow got 30 cm deep this season or usually does, and that date in each of the last 3 seasons), season length (planned days, and the average days a winter with 30 cm or more, November to March) and snowfall since November 1 against the same date in the last 3 seasons. Then the last and next 14 days against normal, and a **November to March chart**: this season, each of the last 3 seasons and the 10-season normal as lines, with filters for what to show (season snowfall, weekly snowfall, snow depth, temperature), which seasons, and which months; a monthly table view. The 14-day snowfall and temperature charts open with a one-line takeaway. Every chart has a readout that follows the pointer, a tap or the arrow keys |
| Trail map | Official trail map image (tap to zoom) or a link to the official PDF; below it, a MapLibre map of runs (coloured by difficulty: green beginner, red intermediate, black advanced) and lifts from OpenStreetMap, saved per resort by `npm run pistes`, with a legend, a Standard / Aerial photo / Terrain switch and a 3D toggle; resorts without saved runs fall back to the OpenSnowMap overlay. On touch screens one finger scrolls the page until the map is tapped |
| Live cameras | Links to the resort's own live camera pages, when it has any (opened in a new tab, not embedded) |
| Courses | Each course's level (beginner, intermediate, advanced, expert), length, maximum and average slope and a short note, from the official course guide; a summary line (count, longest, steepest) and a bar of the level mix. Long lists fold after 10. Resorts without an official list show their named OpenStreetMap runs, with lengths measured along the mapped line |
| About | Short intro, base and summit elevation, vertical, runs, lifts, longest run, each only when known; links to the official pages they come from |
| Lift tickets | Price table (adult, child, senior; only the columns used) for the main passes, the season the prices are for, a warning when they are from an earlier season or the site doesn't say, notes such as age bands, and a button to the official ticket page |
| Getting there | By car, train and bus, from the airport and parking, from the official access page; a "Directions in Google Maps" link for every resort |
| Links | Official website, source of the data, date last checked, and when the official-site details were read |

### Phones and tablets

- Installable: web app manifest and icons for Android, Apple touch icon and status-bar settings for iOS.
- `viewport-fit=cover` with safe-area padding for notches; 16 px form fields so iOS Safari doesn't zoom on focus; touch targets about 44 px.
- A "Back to top" button appears on long pages.

### Design principles

- One accent colour per status, used only on the badge and map dot.
- System font stack with a Japanese fallback (`"Noto Sans JP", "Noto Sans TC"`).
- No images other than trail maps; the page stays light.
- Every number shows its unit and whether it is official or estimated.
- Footer carries the Open-Meteo, OpenStreetMap and OpenSnowMap attributions.

## Deployment, milestones and risks

The site deploys to GitHub Pages (or Cloudflare Pages) on every push to `main`: `vite build` outputs `dist/`, and a GitHub Actions workflow publishes it after `validate-data` passes. Data changes go through the same pull-request flow as code. The milestone plan is in [plan.en.md](plan.en.md).

### Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Collecting data for 200+ resorts | Largest single effort; slows launch | Required fields kept small; optional fields filled over time; Hokkaido and NAVITIME batches |
| Model snow depth differs from the real base | Status can be wrong near the thresholds | Label as "Estimated"; manual overrides for major resorts; link to the official page |
| Season dates change (late openings) | "Open" shown for a resort that is closed | Overrides file; `updatedAt` shown on every record |
| Open-Meteo limits or downtime (no uptime guarantee) | Weather stops loading | 3 chunked calls per visit, 1-hour cache; fallback to season-only status |
| Breaking the non-commercial terms | Free tier no longer allowed | No ads or subscriptions; revisit before any monetisation |
| Trail map copyright | Cannot rehost images | Link to official maps; use OpenSnowMap overlay with attribution |
| Small areas close or skip a season | Stale entries | Check SnowJapan's "ski areas not operating" list each pre-season |

### Open questions

- [ ] Who copies the NAVITIME resort list by hand, since the site blocks automated fetches?
- [ ] Who maintains `status-overrides.json` during the season, and how often?
- [ ] Do we want a third language (Japanese UI) later?

Decided: Open-Meteo free tier is used (2026-12-07). v1 scope is NAVITIME's list plus all Hokkaido ski areas; extended on 2026-12-08 to the main resorts in all of Japan.
