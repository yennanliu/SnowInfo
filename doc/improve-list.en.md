# SnowInfo: improve list

[繁體中文](improve-list.zh-tw.md)

Updated 8 December 2026, after the resort list grew to all of Japan (#29); the codebase review of 10 December added group 6. This is the one list of what to build next; the older [roadmap](roadmap.en.md) is archived and its open items are here. Within each group, items are in rough priority order; ★ marks the ones to do first.

Figures are as of 2026-12-08, from `node .agents/skills/snowinfo-trip-planner/scripts/snowinfo.mjs audit --all`. Run it for today's numbers.

## Done

- This season's tickets and buses, and a season check in CI (`npm run season-check`): #26
- Base and summit snow on resort pages: #26
- Compare resorts side by side: #26
- AI answer-quality evals (`evals/`, `evals.yml`): #26, #27
- Booking-ready plans and a cost calculator in the AI skill (`costs.mjs`): #28
- Resorts outside Hokkaido (162 main resorts): #29
- Codebase review, December 2026:
  - Weather, override and piste data are checked when loaded; weather requests run in parallel: #50
  - Pages and the map stylesheet load on demand (main JS 79 → 50 kB gzipped, main CSS 134 → 63 kB): #51
  - Lint for hook dependencies and unhandled promises; non-DOM tests run in Node (`npm test` ~5.5 → 3.4 s): #52
  - App state moved into tested hooks: #53
  - Tests for the untested components and the data-writing scripts; `npm run pistes` no longer deletes runs when Overpass sends a partial answer: #54

## 1. Data coverage and accuracy

1. ★ **Keep tickets and buses current.**
   - Of the 245 resorts with details, 129 have ticket prices for 2026-27; 101 are older or have no season.
   - 64 resorts have buses for this season; 43 are older.
   - `npm run season-check` lists them; work through that list.
2. ★ **Official snow reports and opening status.**
   - "Open" is mostly estimated from season dates and the model's snow depth.
   - Link each resort's official snow report, or have a small script read the resort's opening notice (営業開始) and suggest a status update.
3. **Lift status** (which lifts run today), where a resort publishes it as a page or JSON.
4. **Details for the other resorts.** 43 of the 288 resorts still have no runs, tickets or transport (36 in Hokkaido, 7 elsewhere).
5. **Official run lists.**
   - 160 resorts can be rated by level, and 218 have a profile.
   - No resort outside Hokkaido has an official run list yet; their level fit comes from OpenStreetMap.
6. **Matching runs to the map.** In Hokkaido, only about 42% of official runs can be clicked and located on the map; a hand-made mapping table would close the gap. Outside Hokkaido this starts once item 5 adds run lists.
7. **Native-speaker review of the Chinese trail names.** Hokkaido only for now: resorts elsewhere have no official run list yet (item 5). Examples:
   - 家庭雪道／親子雪道
   - 多汁水果
   - 宮樣雪坡
   - Niseko HANAZONO still uses English run names.
8. **Hokkaido bus data still to confirm:**
   - Nayoro has only a 2025-26 timetable.
   - Sounkyo and Pippu: the Dohoku Bus site does not load.
   - Fu's Snow Area has no published fare.
   - Takino's new direct winter bus has no fare yet.
   - Tenguyama and Iwanai have only summer timetables.
9. **Doubtful and unconfirmed values.**
   - 64 resorts outside Hokkaido have season dates marked `unconfirmed`; add them once the resorts publish.
   - Recheck the rows whose `notes` flag doubtful values or unreadable sites (Amihari, Heavens Sonohara, Takanbo, Pilatus, Nomugitoge, Hanawa).
   - In Hokkaido, check Rusutsu's day pass and Sahoro's N courses (see `data/README.md`).

## 2. Weather

10. ★ **Fix the weather-normals job.**
    - `update-normals.yml` reports success, but every request logs `fetch failed` and nothing is saved. Normals are still at 24 of 288 resorts, unchanged since 7 December.
    - Find out why the requests fail from GitHub Actions (rate limit or a blocked request).
    - Make the job fail when it saves nothing, so this cannot go unnoticed again.
    - Once all resorts are stored, the in-browser fallback request can go.
11. **Snow quality hints.** From temperature, wind and new snow, label powder, groomed, wet or icy, and explain the rule.
12. **Wind and lift-closure risk.** Flag days with strong gusts and suggest sheltered, lower resorts as a backup.
13. **Our own history.** The 3-hourly data can chart the actual snow depth, compare it with the model and the official figures, and show how accurate the model is.

## 3. Trip planning (site)

14. **Favourites.** Saved in the browser; the list and map can show only favourites.
15. **More filters:**
    - "Reachable by bus from New Chitose"
    - "Day pass under ¥5,000"
    - "Nearest to me" (with browser location permission)
16. **Multi-day and package tickets on the site.**
    - The data already records 17 bus + lift package routes, and the AI skill adds up trip costs with `costs.mjs` (#28).
    - Still missing: multi-day and season passes as structured data, and package prices on resort pages and in the compare view.
17. **Where to stay, on the site.** The AI skill already suggests hotels on the bus route (#28); the site has nothing yet. No live prices, but for each resort list the usual lodging areas, how to reach the slopes and links to official hotels.

Planned separately: **a route planner on the 3D map, for Hokkaido resorts** (pick a start and an end; it lines up the lifts and runs). See the [design notes](3d-route-planner.en.md) and the [plan](3d-route-planner-plan.en.md).

## 4. AI skill

18. **MCP server.** Wrap `find`, `resort` and `audit` as MCP tools so the Claude app and other places that cannot run scripts can query precisely, without reading JSON by hand.
19. **Japanese place names and more starting points in the helper, for example:**
    - Hotel names converted to coordinates
    - Asahikawa Airport
    - Obihiro Airport
20. **A full sample answer on the demo page.** Generate a sample trip plan from real data each day, clearly marked as automatic, so visitors can see the result.
21. **More evals outside Hokkaido.** 2 of the 14 eval questions are about Honshu resorts; add Tohoku, Nagano and Kansai trips.

## 5. Product quality

22. **Offline / PWA.** Cache the last data viewed, for patchy signal on the mountain.
23. **Japanese interface.** Names and sources are already in Japanese; add a Japanese UI.
24. **Performance.** Split the resort page's charts into their own chunk and lazy-load the trail map.
25. **Link checks.** A scheduled check of Open-Meteo, OpenFreeMap, the official trail maps (146 images, 28 PDFs or pages) and official links. Trail-map links break when resorts redesign their sites.
26. **A layout-overflow check on every page.** The phone layout overflowed in #12 and #21. The e2e tests check it on the resort list, the AI page and the compare page; add the landing page, the map and resort pages.
27. **Accessibility review** of the charts with a screen reader, and a keyboard-friendly tooltip instead of the native title tooltip.
28. **A preview image per resort** for the `resort/<id>/` share pages.
29. **Privacy-friendly analytics** (for example GoatCounter), to learn which resorts and features people use.

## 6. Engineering

From the December 2026 codebase review.

30. **Keep the weather snapshots out of `main`.**
    - The weather job commits `public/data/conditions.json` (180 kB) and `data/history/` about 8 times a day. Over a season that is over a thousand automatic commits, which grow the repository and bury the code changes in `git log`.
    - Options: commit them to a separate `data` branch and have the deploy read it from there, or have the deploy fetch the weather itself and commit only `data/history/`.
31. **Bring outdated notes up to date.**
    - `update-weather.yml` says "126 locations x 8 runs". Each run now asks for 768 locations (288 resorts, plus the base and summit of 240), about 6,100 calls a day against Open-Meteo's 10,000 a day, not "well under" it.
    - In this list, item 10 is out of date: normals are at 99 of 288 resorts (10 December) and growing each day, and the job already fails when it saves nothing.
    - Item 25 is partly done: the weekly "Check links" workflow checks the official links.
