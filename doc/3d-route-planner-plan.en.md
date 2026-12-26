# SnowInfo: 3D route planner plan (Hokkaido)

As of 2026-12-26 · [繁體中文](3d-route-planner-plan.zh-tw.md) · [Design notes](3d-route-planner.en.md)

This is the order of work for the route planner described in the design notes. No dates: each step is one pull request that is useful by itself, and the next starts when the one before is merged.

## Scope

- **Hokkaido resorts only** (126 in our list). Other regions keep today's trail map and 3D toggle.
- Built on the MapLibre 3D map we have. No three.js scene, no new map library.
- Routes inside one resort. No routes across resort borders, no live lift status.

## Pull requests

| # | Pull request | Delivers | Done when |
|---|---|---|---|
| 0 | Design notes and this plan ([#64](https://github.com/yennanliu/SnowInfo/pull/64)) | The two documents, linked from `README.md` and the improve list | Merged |
| 1 | Save more from OSM ([#65](https://github.com/yennanliu/SnowInfo/pull/65)) | `fetch-pistes` and `parseOverpass` keep OSM node ids (build-only file), connection pistes, lift duration / access / one-way, and mark runs drawn as areas. Hokkaido fetched again | New fields are optional; other regions' files unchanged; `pistes.test.ts` covers each new field |
| 2 | Ski graph and check ([#66](https://github.com/yennanliu/SnowInfo/pull/66)) | `npm run ski-graph`: nodes from shared OSM nodes, walk edges for gaps, direction from GSI elevation tiles, `public/data/graph/<id>.json` for resorts that pass, and a table of every Hokkaido resort with pass or the reason it fails | **Go / no-go** (below). A data test fails when a resort with a graph stops passing |
| 3 | Route search ([#67](https://github.com/yennanliu/SnowInfo/pull/67)) | `src/data/route.ts`: Dijkstra, "avoid advanced", "beginner only", step list, no-route answer | Unit tests on small hand-made graphs, including one-way runs, walk edges and unnamed runs |
| 4 | Planner on the trail map page ([#68](https://github.com/yennanliu/SnowInfo/pull/68)) | A "Routes" tab on `#/resort/<id>/map` for resorts with a graph: pick start and end, options, step list, the route on its own map layer with numbered markers, 3D on by default, the OSM note | e2e test plans a route on one Hokkaido resort with tiles mocked; English and Chinese text; works on a phone |
| 5 | Recommended routes ([#69](https://github.com/yennanliu/SnowInfo/pull/69)) | A few hand-picked routes for the largest passing resorts, stored as points in the details files; `validate-data` snaps them to the graph and checks they connect | At least 5 resorts have 2 or more routes; a broken route fails `validate-data` |
| 6 | List page ([#70](https://github.com/yennanliu/SnowInfo/pull/70)) | `hasRoutes` flag, "Routes" badge on cards, "Has route planner" filter in the URL, featured strip | Filter and badge tested; strip shows only resorts with recommended routes |
| 7 | Later, only if wanted | 3D still pictures made at build time, a page of its own at `#/resort/<id>/3d` with a "Load 3D terrain" button, height profile, other regions | Decided after 6 ships |

## Go / no-go after pull request 2

A resort passes when at least 90% of its runs and lifts are in one piece, every lift top has a way down, and every run bottom reaches a lift or the base.

- **20 or more Hokkaido resorts pass:** go on to pull request 3. A rough check on today's data suggests 25 to 30 will.
- **Fewer than 20:** stop and try [OpenSkiMap](https://openskimap.org/) as the source of joined runs and lifts before going further.
- Either way, the table of failing resorts and reasons goes in the pull request, so the worst gaps can be fixed in OpenStreetMap itself.

## What was built

Pull requests 1 to 6 are merged ([#65](https://github.com/yennanliu/SnowInfo/pull/65) to [#70](https://github.com/yennanliu/SnowInfo/pull/70)). **28 Hokkaido resorts pass the graph check**, so the answer to go / no-go was go. 12 of them have recommended routes, 29 routes in all. The table above is the plan as first written; this is where the work differs from it.

- **Pull request 1: a script of its own.** `npm run pistes` and `public/data/pistes` are unchanged. A new `npm run ski-ways` (`scripts/fetch-ski-ways.ts`) saves the ways with node ids and tags in `data/ski-ways/<id>.json`, which only the build reads. The Overpass call both scripts share is in `scripts/overpass.ts`.
- **Pull request 2: a looser check.** "Every lift top has a way down" failed Hirafu, Tomamu, Kiroro, Hanazono and Rusutsu on small gaps in the OSM drawing. The check now allows up to 15% of run and lift ends to be loose, and joins two ends up to 120 m apart when they are level within 10 m. The other rules stand: at least 5 runs, at least 1 lift, 90% in one piece.
- **Pull request 3: some pairs have no route.** On 5 resorts OSM has no joined way from the lowest lift station to the highest. The data test asks that at least 60% of lift station pairs are linked, and the planner says so when it finds no route.
- **Pull request 5: routes picked by rules, not by hand.** A script made them by three rules (a beginner lap, to the top and back, top to base). We read the step lists; nobody has skied them. They are in one file, `public/data/routes.json`, not in the details files.
- **Not done:** a starting `bearing` per resort. The map fits the route or the resort and tilts it.

## Not in this plan

- A three.js scene with trees and buildings (options B and C in the design notes).
- Resort photos.
- Lift status (improve list, item 3 under data).

## Before each pull request

`npm run validate-data`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e`. The e2e tests mock map tiles, so mock the terrain tiles too. Docs change in English and Traditional Chinese together.
