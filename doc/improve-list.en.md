# SnowInfo: improve list

[繁體中文](improve-list.zh-tw.md)

Written 7 December 2026 from the data and features at that time. Within each group, items are in rough priority order; ★ marks the ones to do first. Figures come from `snowinfo.mjs audit --all`.

## 1. Data coverage and accuracy

1. ★ **Update tickets and buses to the 2026-27 season.**
   - Of the 90 resorts with details, 34 have ticket prices marked for this season; 44 are older or have no season.
   - 14 resorts have buses for this season; 13 are older.
   - Add a season check to CI that lists stale data automatically.
2. ★ **Official snow reports and opening status.**
   - "Open" is mostly estimated from season dates and the model's snow depth.
   - Link each resort's official snow report, or have a small script read the resort's opening notice (営業開始) and suggest a status update.
3. **Details for the other resorts.** 36 of the 126 resorts still have no runs, tickets or transport.
4. **Level coverage.**
   - Only 47 resorts can be rated by level, and 69 have feature tags.
   - Adding official run lists would let the level and feature filters cover more resorts.
5. **Matching runs to the map.** Only about 42% of official runs can be clicked and located on the map. A hand-made mapping table would close the gap.
6. **Native-speaker review of the Chinese trail names.** Examples:
   - 家庭雪道／親子雪道
   - 多汁水果
   - 宮樣雪坡
   - Niseko HANAZONO still uses English run names.
7. **Bus data still to confirm:**
   - Nayoro has only a 2025-26 timetable.
   - Sounkyo and Pippu: the Dohoku Bus site does not load.
   - Fus has no published fare.
   - Takino's new direct winter bus has no fare yet.
   - Tenguyama and Iwanai have only summer timetables.
8. **Resorts outside Hokkaido.** Visitors from Taiwan ask most about Tohoku, Nagano and Niigata (Hakuba, Nozawa Onsen, Myoko, Zao, Appi).

## 2. Weather

9. **Climate normals.** A daily job is filling them in: 24 resorts are stored, and all 126 should be done in about 4 days. Then the in-browser fallback request can go.
10. ★ **Correct for elevation.** The model's grid cell is often lower than the slopes. Query the base and the summit separately and show both.
11. **Snow quality hints.** From temperature, wind and new snow, label powder, groomed, wet or icy, and explain the rule.
12. **Wind and lift-closure risk.** Flag days with strong gusts and suggest sheltered, lower resorts as a backup.
13. **Our own history.** The 3-hourly data can chart the actual snow depth, compare it with the model and the official figures, and show how accurate the model is.

## 3. Trip planning (site)

14. ★ **Compare resorts side by side.** Pick 2–4 resorts and compare snow, size, price, transport and level fit.
15. **Favourites.** Saved in the browser; the list and map can show only favourites.
16. **More filters:**
    - "Reachable by bus from New Chitose"
    - "Day pass under ¥5,000"
    - "Nearest to me" (with browser location permission)
17. **Multi-day and package tickets.** For example, "bus + lift" packages are only in notes now. Structured data would make day costs more accurate.
18. **Where to stay.** No live prices, but for each resort list the usual lodging areas, how to reach the slopes and links to official hotels.

## 4. AI skill

19. ★ **AI answer-quality evals.**
    - 10–20 fixed questions, such as "from Sapporo, beginner, ¥10,000 budget".
    - Check that answers use real figures, include the reliability table and invent no bus or price.
    - Runnable automatically after each change.
20. **MCP server.** Wrap `find`, `resort` and `audit` as MCP tools so the Claude app and other places that cannot run scripts can query precisely, without reading JSON by hand.
21. **Japanese place names and more starting points in the helper, for example:**
    - Hotel names converted to coordinates
    - Asahikawa Airport
    - Obihiro Airport
22. **A full sample answer on the demo page.** Generate a sample trip plan from real data each day, clearly marked as automatic, so visitors can see the result.

## 5. Product quality

23. **Offline / PWA.** Cache the last data viewed, for patchy signal on the mountain.
24. **Japanese interface.** Names and sources are already in Japanese; add a Japanese UI.
25. **Performance.** Split the resort page's charts into their own chunk and lazy-load the trail map.
26. **Link checks.** Regularly check Open-Meteo, the map, the 51 official trail maps and official links. Trail maps recently broke often after site redesigns.
27. **A layout-overflow check.** The phone layout was widened twice recently. Add a "no wider than the screen" check for every page to the e2e tests.
28. **Privacy-friendly analytics** (for example GoatCounter), to learn which resorts and features people use.

## In progress

Items 1, 10, 14 and 19 are being built in one PR: this season's tickets and buses, the CI season check, base and summit snow, the comparison page and the AI evals.

For older ideas, see [roadmap.en.md](roadmap.en.md).
