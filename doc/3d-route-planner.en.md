# SnowInfo: 3D resort view and route planner (design notes)

[繁體中文](3d-route-planner.zh-tw.md)

Written 22 December 2026, revised 26 December 2026. This is a design note; the order of work is in the [plan](3d-route-planner-plan.en.md). Nothing here is built yet.

**Scope: the route planner is for Hokkaido resorts only** (section 3.0).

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

### How the 3D page is built

Read from the page's public HTML, its JavaScript files and the data files they load, on 22 December 2026. Their file names and versions can change at any time.

**Framework.** Next.js (App Router, `/_next/static/…`, route `app/[locale]/resorts/[slug]/3d`) with React, Tailwind CSS class names and zod to check API answers.

**3D engine: three.js r160, not a map library.** The page does not use MapLibre, Mapbox, Cesium or deck.gl. When you press "load 3D terrain" it checks for WebGL2, then loads two chunks on demand:

| Chunk | Size (raw / gzipped) | What it is |
|---|---|---|
| three.js | 508 kB / 126 kB | The library itself; the canvas is tagged `data-engine="three.js r160"` |
| Their viewer | 132 kB / 53 kB | Their own code. It holds the 3D viewer and the route planner (a graph builder and a route search) |

So both the 3D scene and the route planner (`buildGraph` → `planRoute`) are hand-written on top of three.js. There is no ready-made "3D ski map" library behind it.

**Data: a prebuilt "3D pack" per resort**, on its own host, versioned by date. Its manifest lists:

- `terrain.heightmap`: `near.bin`, a 513 × 513 grid of heights (`uint16-dm`, decimetres) covering a radius of about 4 km around the resort. A wider `far.bin` + `far.webp` backdrop (32 km radius) gives the distant mountains.
- Ground pictures: `near.webp` for desktop, `overview.webp` for phones, a `snow.webp` grain, and extra tile levels (`mid`, `hd`, `trace`).
- Layers: `buildings.json`, `landmarks.json`, `vegetation.json`, `pois.json`. Trees are drawn as instanced sprites with snow on them, from vegetation data.
- `cameraPresets` (named views, such as the three Hakuba peaks seen from the top) and a `home` view.
- `sizes`: about 7.4 MB per resort on phones and 7.8 MB on desktop.
- Credits: GSI (elevation and aerial photos), OpenStreetMap (ODbL), Japan's Ministry of the Environment Biodiversity Center (vegetation, Government Standard Terms 2.0) and Wikidata (CC0).

**Runs and lifts** come from their API, `/api/resorts/<slug>/piste-map?locale=…`: GeoJSON of OpenStreetMap runs (`name`, `names`, `difficulty`, `pisteType`), lifts (`liftType`, `occupancy`, `durationSeconds`, `bubble`) and the ski area outline, with the OSM credit. This is the same kind of data as our `public/data/pistes/<id>.json`.

**Phones.** The viewer lowers quality on phones and on devices with 4 GB of memory or 4 cores or fewer, caps the pixel ratio at 1.6, and adds fog to hide the far edge.

**Recommended routes** have their own still pictures (`/resorts/3d/routes/hakuba-iwatake/<route>.webp`), presumably rendered from the 3D scene.

### Could we use the same tools?

| Option | What it takes | Fit for us |
|---|---|---|
| **A. MapLibre 3D terrain (what we have)** | Our `ResortMap` 3D toggle, runs and lifts draped on terrain, route drawn on a new line layer | **Do this first.** No new library, the 3D map already works for every resort with runs in OSM, terrain tiles stream as needed, base maps, credits and tests already done. Looks like a tilted map, not a game scene: no trees, no sky, flat-looking run lines |
| **B. three.js with our own viewer (their way)** | Add `three` (~126 kB gzipped, loaded only on the 3D page), write a viewer, and a build step that makes a pack per resort: heightmap and ground picture from GSI tiles, runs and lifts from our pistes files, optional trees and buildings | **Possible, but a big project.** It is the look on their site, and it fits a static site (packs are static files on GitHub Pages). But all the work is ours: camera controls, labels, picking, the phone quality levels and the pack builder. About 7 MB per resort, so only for a short list of featured resorts. GitHub Pages also limits a site to 1 GB |
| **C. MapLibre + a three.js custom layer** | three.js objects (lift towers, 3D labels, trees) added inside the MapLibre map through its custom layer API | **Later, if A looks too flat.** Keeps tiles, terrain and credits from MapLibre and adds only what we need. Lining up both cameras takes care |
| D. Cesium, deck.gl, Mapbox GL | A different engine | **No.** Cesium is several MB and built for globes; deck.gl adds React-style layers we don't need; Mapbox GL needs a paid token. MapLibre already does what they would |

The engine is not the hard part. The route planner, which is the feature people want, is plain graph code (section 3.2) and works the same on A, B or C. Snow Compass's `buildGraph` and `planRoute` are the same idea as our proposed `src/data/route.ts`.

Recommendation: build the graph and the planner on the MapLibre 3D map we have (A). Decide about a three.js scene (B or C) once the planner works and we know which resorts are worth the extra effort. We copy none of their code or data; the sources they use (GSI, OSM, the Ministry of the Environment's vegetation map, Wikidata) are open to us too, under the same credits.

## 2. What we already have

Most of the pieces exist.

| Piece | Where | Notes |
|---|---|---|
| Runs and lifts for 284 resorts | `public/data/pistes/<id>.json`, made by `npm run pistes` (`scripts/fetch-pistes.ts`) | From OpenStreetMap through Overpass. Each run has a name, difficulty and line; each lift a name, type and line. Coordinates rounded to 5 decimals (about 1 m). Not saved: OSM node ids, connection pistes, lift duration and access tags (section 3.1). 20 of the 284 files have no runs |
| 3D terrain | `ResortMap` 3D toggle, `map.setTerrain({ source: 'dem', exaggeration: 1.4 })`, pitch 62 | Mapzen terrain tiles (`mapStyle.ts`, source `dem`). Hill shading on the Terrain base map |
| Run and lift drawing | `mapStyle.ts` layers `runs`, `runs-casing`, `runs-highlight`, `lifts`, labels | Coloured by difficulty. `runs-highlight` already draws a yellow glow on chosen runs (whole runs only, no lifts) |
| Full trail-map page | `#/resort/<id>/map` (`src/pages/TrailMap.tsx`, `src/data/trailMap.ts`) | Run list, lift list, totals by level, filter by level, fly to a run |
| Official course names | `public/data/details` + `trailMap.ts` matching | Lets a route show the official name in Chinese or English |
| Elevation checks | `npm run cross-check` reads GSI 標高API at lift stations | The same API can give heights for route profiles |

What is missing is the **graph**: which run ends where a lift starts, and which way you travel on each. With a graph, a route is a shortest-path search.

## 3. How to build it

### 3.0 Scope: Hokkaido only

The route planner and everything that depends on it (the page, the badge, the filter, the featured strip) cover **Hokkaido resorts only**. Other regions keep today's trail map and 3D toggle and get nothing new. Hokkaido is where our data is most complete (all 126 ski areas are listed), and one region keeps the data work small enough to check by hand.

What our saved OSM data looks like for Hokkaido (measured 26 December 2026 with a rough, undirected check: a line counts as joined when one of its ends is within the given distance of another line):

| | Count |
|---|---|
| Hokkaido resorts | 126 |
| With no runs in OSM (4 have no file, 17 an empty one) | 21 |
| With at least 5 runs and a lift | 41 |
| …of those, 90% or more of runs and lifts in one piece, joining at 25 m / 50 m | 26 / 33 |
| …of those, everything in one piece, at 25 m / 50 m | 19 / 28 |
| Runs / lifts in total | 1,330 / 352 |
| Runs with no name | 673 (51%) |
| Runs with unknown difficulty | 104 (8%) |
| Runs drawn as a closed outline (an area, not a line) | 109 (8%) |
| Lift ends with a run within 25 m / 50 m | 78% / 82% |

So expect **about 25 to 30 Hokkaido resorts** with a planner, close to Snow Compass's 25 for five countries. Large resorts that pass easily: Furano, Kiroro, Sahoro, Kamui Ski Links, Sapporo Kokusai, Niseko Village, Niseko Hanazono. Ones that need work: Rusutsu and Tomamu (they only join at 50 m), Niseko Grand Hirafu (63%), Sapporo Teine (70%), Niseko Moiwa (76%).

### 3.1 Data: from lines to a ski graph

**First, save more from OSM.** `npm run pistes` keeps only a name, a difficulty or lift type, and a line. The graph needs more, so `scripts/fetch-pistes.ts` and `parseOverpass` change first:

- **OSM node ids.** The query asks for `out geom tags`, which leaves node ids out; `out geom` returns them. Two ways that share a node id really are joined in OSM, with no guessing by distance. Save the ids in a build-only file outside `public/` (say `data/piste-nodes/<id>.json`), so what the browser downloads does not grow.
- **Connection pistes** (`piste:type=connection`), the short links between runs and lifts. We fetch only `downhill` today.
- **Lift tags**: `aerialway:duration`, `aerialway:access`, `oneway`. And `piste:oneway` on runs.
- **Areas.** A run drawn as a closed outline has no two ends. Mark it (`area: true`); the graph uses the matching centre line when OSM has one and otherwise treats the outline as a place you can cross between any lines that touch it.

All new fields are optional and only Hokkaido is fetched again, so other regions' files do not change.

Then a build step, like `pistes`: `npm run ski-graph` (`scripts/build-ski-graph.ts`) reads the pistes and node files for Hokkaido resorts and writes `public/data/graph/<id>.json` for the resorts that pass the check. The browser only loads the finished graph.

1. **Nodes.** A node is an OSM node shared by two or more ways, or the end of a way. Split runs at shared nodes.
2. **Walk edges for the gaps.** Where an end is within about 50 m of another line but shares no node (a lift station next to a run, mostly), add a short `walk` edge with a time penalty instead of merging the two points. Merging can glue the top of one lift to the bottom of the next; a walk edge is honest ("walk 40 m") and can be left out of a route.
3. **Direction.** OSM's convention is that a downhill piste is drawn in the direction you ski, and an aerialway from bottom to top. Mappers do not always follow it, so check against height. Use the GSI elevation tiles (`dem_png`, 5 to 10 m), decoded at build time: the Mapzen tiles behind our 3D map are about 30 m in Japan, too coarse for short links, and asking the GSI 標高API point by point means thousands of calls. Flip a run when its "downhill" end is clearly higher. When the two ends differ by less than about 5 m, make the edge two-way instead of guessing. Lifts with `aerialway:access=both` are two-way.
4. **Edges.** One edge per run piece, lift and walk, with:
   - `kind`: `run`, `lift` or `walk`
   - `difficulty`: the OSM `Difficulty` (`novice` … `freeride`, `unknown`), not `RunLevel`. `RunLevel` folds `freeride` and `unknown` into `other`, and the planner has to tell them apart
   - `lengthM` (we already have `lineLengthM`), `dropM` (height lost or gained)
   - `minutes`: a rough time. Lifts: `aerialway:duration` when mapped, else length ÷ a speed per lift type (gondola ~5 m/s, chair ~2.3 m/s, drag ~2.5 m/s). Runs: length ÷ a speed per level (beginners slower)
   - the line of that piece, so the map can draw exactly the part used
   - the index of the run or lift in `PisteData`, for names
5. **Check it.** A resort passes when at least 90% of its runs and lifts are in one piece, every lift top has a way down, and every run bottom reaches a lift or the base. The script prints a table for all Hokkaido resorts with the reason each failing one fails. A data test (`scripts/*.data.test.ts`) fails when a resort that has a graph file stops passing.

**Resorts that share a mountain.** Pistes files are cut by distance from each resort, so neighbours overlap: the four Niseko files hold many of the same runs. Build each resort's graph from its own file and accept the overlap. Routes that cross from one resort to another are out of scope for now.

Alternative: [OpenSkiMap](https://openskimap.org/) publishes worldwide runs and lifts already cleaned up, with elevation, as GeoJSON (ODbL). It could replace steps 1 to 3, but it is one big world file and a second source to keep in step with ours. Start with our own OSM data; go to OpenSkiMap if fewer than 20 Hokkaido resorts pass the check.

### 3.2 Routing in the browser

The graph for one resort has at most a few hundred edges, so plain Dijkstra in a small module (`src/data/route.ts`) is plenty. No library.

- **Cost** = `minutes`, plus a penalty for each lift taken (people prefer fewer changes) and for each walk.
- **"Avoid advanced runs"**: drop `advanced`, `expert` and `freeride` edges. **"Beginner only"**: keep only `novice` and `easy`. `unknown` runs: allow but show a warning on the route.
- **No route** with the chosen options: say so, and offer the route with the option off.
- **Start and end**: tap a point on the map or pick a lift / run from a list. Snap a tap to the nearest node. A useful default start is the base of the main gondola or the bottom lift station.
- **Result**: a list of steps ("Take 北の峰ゴンドラ ↑ 8 min", "Ski an easy run, 1.2 km ↓"), the total time, and the highest level on the route. Half of Hokkaido's runs have no name in OSM, so a step must read well without one: use the official course name when it matches (as on the trail map page), then the OSM name, then the level and length.
- Keep it pure and tested like the rest of `src/data/` (`route.test.ts` with small hand-made graphs).

### 3.3 Recommended routes

Hand-picked, a few per resort: "Warm-up for beginners", "Longest top-to-bottom", "Views". Keep them in the resort's details file as an ordered list of **points (lat, lon)** the route passes, with a title in English and Chinese. Not names (half the runs have none) and not node numbers (they change when the data is fetched again). `npm run validate-data` snaps each point to the graph and checks that the route connects. The "N recommended routes" on the list card comes from this count.

### 3.4 The page

- **Start as a mode of the trail map page** (`#/resort/<id>/map`), not a new page: the run list, lift list and map are already there. Add a "Routes" tab beside runs and lifts, shown only when the resort has a graph. A page of its own at `#/resort/<id>/3d` (one more case in `parseRoute`, `src/router.ts`) can come later if the mode gets crowded.
- Map: reuse `ResortMap`, with the 3D toggle on by default in Routes mode, `pitch` about 60 and a starting `bearing` per resort so the mountain faces the camera (store it in the details file).
- **Draw the route on its own layer.** `runs-highlight` takes whole runs by index and has no lifts, so it would light up a full run when the route uses a piece of it. Add a `route` source and layer in `mapStyle.ts` fed with the lines of the chosen edges (runs, lifts and walks), plus numbered markers at each change.
- Optionally a height profile of the route, drawn with our `chartKit`.
- Show a short note that runs come from OpenStreetMap and may be incomplete, and that the route is a guide, not a safety call: closed runs and lifts are not known.
- Later: a still picture and a "Load 3D terrain" button before the map, as they do. The picture can be made at build time with Playwright (we already render `og-image` that way).

### 3.5 The list page

- `hasRoutes` flag per resort, set when the resort has a graph file. Not `has3d`: every resort with runs already has the 3D toggle; what is new is the route planner.
- A "Routes" badge on `ResortCard` and a "Has route planner" filter in `FilterBar` (with the URL filter, like the others).
- A featured strip at the top of the list: the Hokkaido resorts with the most recommended routes. Photos: we don't have resort photos and must not take theirs. Use the generated 3D still from 3.4, which is our own picture, or no picture until that exists.

## 4. Costs and risks

- **Map data quality.** The whole thing stands on OSM. Resorts with few runs mapped will make poor graphs: 21 Hokkaido resorts have no runs at all. Only turn the planner on for resorts that pass the check; improving OSM itself (it is open) helps everyone.
- **Phone performance.** 3D terrain plus pitch is the heaviest thing on the site. Turn off hill shading in 3D, and add the button from 3.4 if it is still slow.
- **Terrain tiles.** Mapzen tiles on AWS are free but best-effort. The GSI DEM tiles (`dem_png`) are a Japanese fallback.
- **Attribution.** Keep "© OpenStreetMap contributors" and the terrain credit visible in 3D (the `Attribution` component already handles this). Add the GSI credit for the heights used in the graph.
- **Lift status.** Routes ignore which lifts run today until we have lift status (improve list, item 3).
- **Joined resorts.** No routes across resort borders (Niseko United) in the first version.

## 5. Order of work

The pull requests, what each one delivers and the go / no-go point are in the plan: [3d-route-planner-plan.en.md](3d-route-planner-plan.en.md).
