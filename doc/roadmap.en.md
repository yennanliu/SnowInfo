# SnowInfo: what to add or improve next

[繁體中文](roadmap.zh-tw.md)

A list of ideas, written December 2026 after resort pages gained buses, the weather outlook, Chinese trail names and link previews. Each item gives what and why; the order within a group is a rough priority.

## Data coverage and accuracy

1. **Resorts outside Hokkaido.** Details (courses, tickets, buses) exist for Hokkaido only. Next: Tohoku and Nagano/Niigata (Hakuba, Nozawa Onsen, Myoko, Zao, Appi), which most visitors from Taiwan ask about.
2. **Buses for the remaining resorts, and a yearly refresh.** 27 resorts have routes. Several timetables are still 2025-26 and some fares were unreadable (PDF or image only). Add a season check in CI that lists bus and ticket data older than the current season.
3. **Check the doubtful values** noted in `data/README.md` (for example Rusutsu's day pass and Sahoro's N courses).
4. **Official snow reports.** Many resorts publish a daily snow depth and lift status. Linking them per resort (`snowReportUrl` in the details file) would show the resort's own figure next to the model's.
5. **Status overrides from official news.** The open/closed status is mostly estimated from snow and dates. A small script that checks each resort's news page for 営業開始 / 営業終了 and suggests an override would catch openings sooner.
6. **Lift status** (which lifts run today) where a resort has a public JSON or page.
7. **zh-TW names for OpenStreetMap runs.** Official course lists now have Chinese names; runs drawn from OpenStreetMap still show Japanese or English names on the map.

## Weather

8. **Save normals in the repo.** The outlook computes 10-season normals in the browser (one large Open-Meteo request per resort, cached for 30 days). Precomputing them once a season into `public/data/normals/<id>.json` would make pages faster and use far less of the free API quota.
9. **Elevation-corrected numbers.** Model grid points are often below the slopes. Open-Meteo accepts an `elevation` parameter; asking for the base and the top separately would give a "base / summit" pair.
10. **Snow quality hints.** Use temperature, wind and fresh snow to label days as powder, packed, wet or icy, with the rule explained.
11. **Wind and lift-closure risk.** Show strong-gust days, since high wind closes gondolas.
12. **Our own history.** `data/history/*.csv` grows every 3 hours. After a season or two, chart the observed depth and compare it with the model and with official reports.

## Finding and planning

13. **Compare resorts side by side** (snow, size, price, distance from Sapporo or the airport).
14. **Favourites** saved in the browser, with the list and map able to show only them.
15. **Trip planner filters:** "reachable by bus from New Chitose", "night skiing", "under ¥5,000 for a day pass", "good for beginners".
16. **Near me / distance sort,** using the browser's location (opt-in).
17. **Per-resort link previews.** Hash routes (`#/resort/furano`) share the site-wide preview. Pre-rendering a small HTML page per resort (`/resort/furano/` with its own `og:title` and image) would make shared links show the resort.

## Product quality

18. **Offline / PWA cache** of the last data seen, for patchy mountain signal.
19. **Japanese UI.** Names and sources are already Japanese; the interface could add 日本語.
20. **Accessibility review** of the new charts with a screen reader, and a keyboard-friendly tooltip instead of the native title tooltip.
21. **Performance:** split the resort page's charts into their own chunk; lazy-load the trail map image.
22. **Monitoring:** a scheduled check that fails when Open-Meteo, OpenFreeMap or an official link stops responding.
23. **Analytics without tracking** (for example GoatCounter) to learn which resorts and features people use.
