# SnowInfo — Implementation Plan

As of 2026-12-07 · [繁體中文版](plan.zh-tw.md) · [Design doc](design-doc.en.md)

SnowInfo launches in 6 weeks (target: week of 2027-01-18) with every resort on NAVITIME's ski page plus all of Hokkaido's ski areas, roughly 200–250 resorts. Code is the smaller part. About half the effort is collecting resort data, so data work runs in parallel with the app from week 1.

## Phases

| Phase | Weeks | Deliverable | Done when |
| --- | --- | --- | --- |
| P0 Resort list | 1 | `data/resort-list.csv`: one row per in-scope resort, with id, Japanese name, prefecture and the list(s) it came from | NAVITIME and Hokkaido lists merged, duplicates removed, total count recorded |
| P1 App skeleton | 1 | Vite + Preact + TS app, types, `validate-data` script, list page with 10 sample resorts, GitHub Pages deploy | `main` deploys automatically; CI fails on invalid data |
| P2 Live snow status | 2 | Open-Meteo client (chunks of 100, 1-hour cache), `computeStatus()`, status badges, filters, attribution footer | Unit tests cover every status rule; page works with weather offline |
| P3 Data batch A: Hokkaido | 2–3 | Required fields for about 126 Hokkaido ski areas | All Hokkaido rows pass `validate-data` |
| P4 Detail page and maps | 3 | Detail page, Leaflet map with status dots, OpenSnowMap overlay, trail map links | Every resort page renders with or without optional fields |
| P5 Data batch B: rest of Japan | 4–5 | Required fields for the NAVITIME resorts outside Hokkaido | All rows pass `validate-data`; resort count matches `resort-list.csv` |
| P6 Polish and launch | 5–6 | zh-TW and EN copy review, overrides for the ~30 largest resorts, accessibility and Lighthouse pass | Launch checklist below is complete |

## P0: building the resort list

1. **NAVITIME list (manual).** NAVITIME refuses automated fetches, so copy each resort's name, prefecture and NAVITIME link from <https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard> into the CSV by hand. Record the total count.
2. **Hokkaido list (done 2026-12-07, 126 rows).** Take every operating ski area from SnowJapan's Hokkaido page (126 for 2026–27): <https://www.snowjapan.com/ski-areas-in-japan/hokkaido>.
3. **Flag closed areas (done for Hokkaido).** Areas not operating this season keep their row with `season_2026_27 = not_operating`; 2 in Hokkaido.
4. **Merge.** Match NAVITIME's Hokkaido entries to SnowJapan rows by Japanese name; keep one row with both sources in `listedOn`.
5. **Assign ids.** A lowercase romaji slug per resort, such as `niseko-grand-hirafu`, unique across the file.

The list lives in [`data/resort-list.csv`](../data/resort-list.csv); columns and update rules are in [`data/README.md`](../data/README.md), and `npm run validate-data` validates it.

## Data fields: required vs. optional

Required fields keep the first pass to about 10 minutes per resort, roughly 40 hours for 250 resorts (an estimate). Optional fields are filled for larger resorts first and added over time.

| Field | Required | Where to find it |
| --- | --- | --- |
| `name.ja`, `name.en` | Yes | Official site, SnowJapan |
| `name.zhTW` | Yes | NAVITIME zh-TW page; otherwise translate from Japanese |
| `prefecture`, `region`, `subRegion` | Yes (`subRegion` for Hokkaido) | Official site address |
| `location` (lat, lon of the base area) | Yes | OpenStreetMap or the official access page |
| `season.plannedOpen`, `season.plannedClose` | Yes | Official 2026–27 season announcement |
| `website`, `sourceUrl`, `updatedAt` | Yes | Official site |
| `intro.en`, `intro.zhTW` (1–2 sentences) | Yes | Written by us from the official site |
| `elevation`, `stats` | No | Official site, course guide |
| `trailMap` | No (yes for the ~30 largest) | Official course map page |

## Engineering tasks

### P1 App skeleton
- [ ] Set up Vite + Preact + TypeScript, ESLint, Prettier
- [ ] Write `src/types.ts` from the design doc
- [ ] Write `scripts/validate-data.ts`: schema, unique ids, coordinates inside Japan, open date before close date
- [ ] Add 10 sample resorts to `resorts.json`
- [ ] Build the list page with cards
- [ ] Add a GitHub Actions workflow: validate, build, deploy to GitHub Pages

### P2 Live snow status
- [ ] `weather.ts`: chunk coordinates by 100, fetch `snow_depth` and `snowfall_sum`, cache 1 hour in `localStorage`
- [ ] `status.ts`: `computeStatus()` with the 7 rules and a thresholds config
- [ ] Vitest cases for every rule and threshold edge
- [ ] Status badges, region / prefecture / status filters, search, URL query sync
- [ ] Footer attribution: Open-Meteo (CC BY 4.0), OpenStreetMap, OpenSnowMap
- [ ] Fallback when Open-Meteo is unreachable

### P4 Detail page and maps
- [ ] Detail page blocks: hero, season, snow now, trail map, about, links
- [ ] Leaflet map with status-coloured dots on the list page
- [ ] OpenSnowMap piste overlay on the detail page
- [ ] Hide empty optional blocks
- [ ] Render cards 60 at a time with "Show more"

### P6 Polish and launch
- [ ] zh-TW and EN dictionaries reviewed by a native reader
- [ ] `status-overrides.json` filled for the ~30 largest resorts
- [ ] Lighthouse: performance and accessibility at least 90 on mobile
- [ ] Playwright smoke test: list loads, filter works, detail page opens

## Launch checklist

- [ ] Every resort in `resort-list.csv` is in `resorts.json` and passes validation
- [ ] Open-Meteo attribution visible on every page
- [ ] No ads or paid features (free-tier terms)
- [ ] Weather loads in under 3 requests per visit for all resorts
- [ ] Status labelled "Official" or "Estimated" everywhere it shows
- [ ] Site live on GitHub Pages

## After launch

- Weekly in season: update `status-overrides.json` for the largest resorts.
- Each pre-season (October): refresh season dates and drop areas that stop operating.
- Optional: a scheduled GitHub Action that writes `conditions.json` hourly, so visitors make no weather calls.
- Optional: Japanese UI.

## Open questions

- [ ] Who copies the NAVITIME list (P0 step 1)?
- [ ] Who owns data batches A and B?
- [ ] Who maintains `status-overrides.json` during the season?
