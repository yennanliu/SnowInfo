# SnowInfo: 3D resort view and route planner (design notes)

[繁體中文](3d-route-planner.zh-tw.md)

Written 22 December 2026. This is a design note, not a plan with dates. Nothing here is built yet.

It looks at two pages on Snow Compass and works out how we would build something similar with the code and data we already have:

- The resort list: <https://snowcompass.app/zh-tw/resorts>
- A resort's 3D page: <https://snowcompass.app/zh-tw/resorts/hakuba-iwatake/3d>

We copy ideas, not their code, text, photos or design.

## 1. What the two pages do

### Resort list (`/resorts`)

| Feature | What it does | What we have now |
|---|---|---|
| List / map switch | Two views of the same list | Yes. `filters.view`, and the map sits beside the list on wide screens (`src/pages/ResortList.tsx`) |
| Name search | One search box | Yes (`SearchBox`) |
| Country tabs | All, Japan, Korea, New Zealand, Australia, China | We cover Japan only. Our region filter (`filters.regions`) is the same idea one level down |
| "3D route planner" strip | Eight featured resorts with a photo, name, region and "N recommended routes", and a link to all 25 | Nothing |
| Resort card | Photo, name in Chinese and English, country and prefecture, a "3D" badge, today's status and snow depth, "add to compare" | Name, prefecture, status and snow, compare button (`ResortCard`, `CompareButton`). No photo, no 3D badge |
| Load more | Paged list | Yes (`PAGE_SIZE = 60`) |

So the list page needs little: a 3D badge on cards, a "3D" filter, and a featured strip. The real work is the 3D page.

### 3D page (`/resorts/<slug>/3d`)

The server sends an empty shell; everything is drawn in the browser. What the shell and the list page tell us:

- A static overview picture first (`/resorts/3d/hakuba-iwatake-overview.webp`) and a "載入 3D 地形" (load 3D terrain) button. The heavy 3D map loads only when asked.
- Three tabs: 路線 (routes), 雪道 (runs), 纜車 (lifts).
- The route planner: pick a start and an end, and it lines up the lifts and runs to get there. Options: avoid advanced runs, or beginner runs only. No login.
- Each 3D resort has a few hand-picked "recommended routes" (3 or 4 each).
- 25 of their 146 resorts have a 3D page.

We could not see which map library they use (the page needs a real browser to run). It does not matter: MapLibre, which we already use, does all of this.

## 2. What we already have

Most of the pieces exist.

| Piece | Where | Notes |
|---|---|---|
| Runs and lifts for 284 resorts | `public/data/pistes/<id>.json`, made by `npm run pistes` (`scripts/fetch-pistes.ts`) | From OpenStreetMap through Overpass. Each run has a name, difficulty and line; each lift a name, type and line. Coordinates rounded to 5 decimals (about 1 m) |
| 3D terrain | `ResortMap` 3D toggle, `map.setTerrain({ source: 'dem', exaggeration: 1.4 })`, pitch 62 | Mapzen terrain tiles (`mapStyle.ts`, source `dem`). Hill shading on the Terrain base map |
| Run and lift drawing | `mapStyle.ts` layers `runs`, `runs-casing`, `runs-highlight`, `lifts`, labels | Coloured by difficulty. `runs-highlight` already draws a yellow glow on chosen runs |
| Full trail-map page | `#/resort/<id>/map` (`src/pages/TrailMap.tsx`, `src/data/trailMap.ts`) | Run list, lift list, totals by level, filter by level, fly to a run |
| Official course names | `public/data/details` + `trailMap.ts` matching | Lets a route show the official name in Chinese or English |
| Elevation checks | `npm run cross-check` reads GSI 標高API at lift stations | The same API can give heights for route profiles |

What is missing is the **graph**: which run ends where a lift starts, and which way you travel on each. With a graph, a route is a shortest-path search.

## 3. How to build it

### 3.1 Data: from lines to a ski graph

Make it a build step, like `pistes`: a new script, say `npm run ski-graph` (`scripts/build-ski-graph.ts`), that reads `public/data/pistes/<id>.json` and writes `public/data/graph/<id>.json`. The browser only loads the finished graph.

1. **Nodes.** Take the two ends of every run and lift. Join ends closer than about 25 m into one node (lifts and runs in OSM often stop a few metres apart). Runs also meet in the middle, so also join a run end to the nearest point *on* another run when it is within about 15 m, splitting that run there.
2. **Direction.** OSM's convention is that a downhill piste is drawn in the direction you ski, and an aerialway from bottom to top. Mappers do not always follow it, so check against height: read the elevation of each end from the terrain tiles (decode the Mapzen terrarium PNGs at build time) or from GSI 標高API, and flip the line when the "downhill" end is higher. Lifts with `aerialway:access=both` or gondolas that also carry people down can be marked two-way.
3. **Edges.** One edge per run piece and per lift, with:
   - `kind`: `run` or `lift`
   - `level`: our `RunLevel` (lifts have none)
   - `lengthM` (we already have `lineLengthM`), `dropM` (height lost or gained)
   - `minutes`: a rough time. Lifts: OSM `aerialway:duration` when mapped, else length ÷ a speed per lift type (gondola ~5 m/s, chair ~2.3 m/s, drag ~3 m/s). Runs: length ÷ a speed per level (beginners slower)
   - the indexes into `PisteData` so the map can highlight them
4. **Check it.** The script prints, per resort, how many nodes cannot reach a lift and how many lift tops have no run leaving them. Those are mapping gaps (or our joining distance is wrong). A data test in `scripts/*.data.test.ts` can fail when a 3D resort's graph falls apart into separate pieces.

Alternative: [OpenSkiMap](https://openskimap.org/) publishes worldwide runs and lifts already cleaned up, with elevation, as GeoJSON (ODbL, built from OSM by `openskimap.org`'s open-source processor). It could replace steps 1-2, but it is one big world file and a second source to keep in step with ours. Start with our own OSM data; look at OpenSkiMap if joining turns out messy.

### 3.2 Routing in the browser

The graph for one resort has at most a few hundred edges, so plain Dijkstra in a small module (`src/data/route.ts`) is plenty. No library.

- **Cost** = `minutes`, plus a penalty for each lift taken (people prefer fewer changes).
- **"Avoid advanced runs"**: drop `advanced`, `expert` and `freeride` edges. **"Beginner only"**: keep only `novice` and `easy`. `unknown` runs: allow but show a warning on the route.
- **No route** with the chosen options: say so, and offer the route with the option off.
- **Start and end**: tap a point on the map or pick a lift / run from a list. Snap a tap to the nearest node. A useful default start is the base of the main gondola or the bottom lift station.
- **Result**: a list of steps ("Take 岩岳ゴンドラ ↑ 8 min", "Ski ビューコース, easy, 1.2 km ↓"), the total time, and the highest level on the route. Names come from the official course names when they match, as on the trail map page.
- Keep it pure and tested like the rest of `src/data/` (`route.test.ts` with small hand-made graphs).

### 3.3 Recommended routes

Hand-picked, a few per resort: "Warm-up for beginners", "Longest top-to-bottom", "Views". Keep them in the resort's details file, as start and end node or as an ordered list of lift and run names, with a title in English and Chinese. `npm run validate-data` checks that every named run and lift exists and that the route connects. Their "N recommended routes" on the list card comes from this count.

### 3.4 The page

- Route: `#/resort/<id>/3d`, next to the trail map's `#/resort/<id>/map` (add it to `parseRoute` in `src/router.ts`). It could also become a mode of the trail map page instead of a new page; decide when building.
- First paint: a still picture plus a "Load 3D terrain" button, as they do. Our MapLibre already loads only when a map is shown, but 3D terrain tiles are heavy on phones. A picture can be made at build time with Playwright (we already render `og-image` that way), so it stays a static file.
- Three tabs, the same as theirs: Routes (planner + recommended), Runs (our trail-map run list), Lifts.
- Map: reuse `ResortMap` with the 3D toggle on, `pitch` about 60, a starting `bearing` per resort so the mountain faces the camera (store it in the details file; most Japanese resorts face north or east). Draw the route with the existing `runs-highlight` layer, plus numbered markers at each change.
- Optionally a height profile of the route, drawn with our `chartKit`.
- Show a short note that runs come from OpenStreetMap and may be incomplete, and that the route is a guide, not a safety call: closed runs and lifts are not known.

### 3.5 The list page

- `has3d` flag per resort, set when the graph passes the check in 3.1.
- A "3D" badge on `ResortCard` and a "Has 3D" filter in `FilterBar` (with the URL filter, like the others).
- A featured strip at the top of the list: the 3D resorts with the most recommended routes. Photos: we don't have resort photos and must not take theirs. Use the generated 3D still from 3.4, which is our own picture.

## 4. Costs and risks

- **Map data quality.** The whole thing stands on OSM. Resorts with few runs mapped will make poor graphs. Only turn on 3D for resorts that pass the connection check; improving OSM itself (it is open) helps everyone.
- **Phone performance.** 3D terrain plus pitch is the heaviest thing on the site. Hence the button, and turning off hill shading in 3D.
- **Terrain tiles.** Mapzen tiles on AWS are free but best-effort. The GSI DEM tiles (`dem_png`) are a Japanese fallback.
- **Attribution.** Keep "© OpenStreetMap contributors" and the terrain credit visible in 3D (the `Attribution` component already handles this).
- **Lift status.** Routes ignore which lifts run today until we have lift status (improve list, item 3).

## 5. Suggested order

Each step is a pull request that is useful by itself:

1. `npm run ski-graph` and the connection check; report which resorts pass. Data only.
2. `src/data/route.ts` with tests.
3. The 3D page with the planner, for a handful of well-mapped resorts.
4. Recommended routes and their validation.
5. The list page: badge, filter, featured strip.
6. 3D stills at build time.

Before each PR: `npm run validate-data`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e`. The e2e tests mock map tiles, so mock the terrain tiles too.
