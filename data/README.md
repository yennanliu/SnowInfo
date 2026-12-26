# data/

## resort-list.csv

The master list of resorts in scope for SnowInfo: every ski area in Hokkaido, plus the main resorts in the rest of Japan (see [Main resorts outside Hokkaido](#main-resorts-outside-hokkaido)), plus anything on NAVITIME's ski page. One row per resort. `npm run data` turns it into `public/data/resorts.json`, the file the app loads; that file is generated, never edited by hand.

Status as of 2026-12-08 (288 rows):

| Source | Rows | State |
| --- | --- | --- |
| [SnowJapan, Hokkaido](https://www.snowjapan.com/ski-areas-in-japan/hokkaido) | 126 | Imported 2026-12-07 |
| Main resorts outside Hokkaido (`japan-main`) | 162 | Imported 2026-12-08 |
| [NAVITIME ski page](https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard) | 0 | Waiting: the site blocks automated fetches, so its list must be copied by hand |

Of the 126 Hokkaido rows, 112 have a planned season, 12 are unconfirmed, and 2 are not operating in 2026–27 (`asahi`, `inosawa-shimin`).

103 rows have an `official_url`, each checked on 2026-12-07 to load and to name the ski area. The resort's own site comes first; small town-run hills link to their page on the municipality's site. Aggregators and blogs are never used. The other 23 are empty because no such page was found, or the only page was a news post, a closure notice or an http-only site; their `notes` say which.

### Main resorts outside Hokkaido

162 rows, `listed_on = japan-main`, added 2026-12-08: Tohoku 33, Kanto 19 (Gunma 16), Chubu 90 (Nagano 40, Niigata 26), Kansai 9, Chugoku 9, Shikoku 1, Kyushu 1.

**What counts as main.** Start from every ski area listed as operating in Japanese Wikipedia's [日本のスキー場一覧](https://ja.wikipedia.org/wiki/日本のスキー場一覧) outside Hokkaido (396 in December 2026). Take those whose article infobox gives at least 3 lifts and at least 300 m of vertical (126), then add the best-known resorts that fall below that bar or have no infobox, so that every region with skiing has its main areas: Naeba, Kagura, Iwappara, NASPA, Yuzawa Nakazato, Hakuba Norikura, Karuizawa Prince, Fujiten, Biwako Valley, Hakodateyama, Snow Park Yeti, Hakkoda, Daisen and others (40). Two candidates that have closed for good were left out (Mount Jeans Nasu, closed March 2024; Gokase Highland, closed July 2026). Wikipedia is used to choose the list only; nothing shown in the app comes from it.

**Coordinates** are the centre of the ski area as mapped in OpenStreetMap (`landuse=winter_sports`), or the Wikipedia article's coordinates where OSM has no match. Each was checked with the GSI reverse geocoder (国土地理院) to fall in the right prefecture; `municipality_ja` comes from that lookup, or from the article's address inside national forest land where GSI has no answer.

**Everything else** (names, season, official site, intro, numbers, trail map, details) was read from each resort's official site on 2026-12-08, by the same rules as the Hokkaido rows. Many resorts had announced an opening date but no closing date: those rows are `unconfirmed` until a closing date is published (98 planned, 64 unconfirmed). Renamed resorts use their current name in `name_ja`, with the old name in `notes`. Every row has a `notes` value with what to check, for example season dates read from ticket-price periods, prices still marked 2025-26, or lift counts taken from a lift-status list.

Coverage: 157 have an `official_url`, 156 an intro, 104 a lift count, 98 a run count; 91 a trail map image and 28 more a PDF or page only.

### Columns

| Column | Required | Meaning |
| --- | --- | --- |
| `id` | Yes | Lowercase kebab-case slug, unique. Never change it once published |
| `name_ja`, `name_en` | Yes | Names as the resort or the source lists them |
| `name_zh_tw` | Yes (filled for all rows) | Traditional Chinese name; NAVITIME's zh-TW name when listed there |
| `prefecture`, `region` | Yes | `region` is one of `hokkaido`, `tohoku`, `kanto`, `chubu`, `kansai`, `chugoku`, `shikoku`, `kyushu` |
| `municipality_en`, `municipality_ja` | Yes | City, town or village |
| `lat`, `lon` | Yes | Base area, 5 decimal places |
| `season_2026_27` | Yes | `planned`, `unconfirmed` or `not_operating` |
| `season_note` | No | Season text as the source states it, e.g. "Late December 2026 until mid-March 2027" |
| `listed_on` | Yes | Why the row is in scope: `navitime`, `snowjapan-hokkaido`, `japan-main` (main resort outside Hokkaido), or several joined by `\|` |
| `navitime_url`, `snowjapan_url` | When listed there | Source page for the row |
| `official_url` | Later | The resort's official website |
| `trail_map_image` | No | Direct link to the official course map image on the resort's own site (linked, never copied) |
| `trail_map_image_px` | With `trail_map_image` | The image's long side in pixels, written by `npm run trail-maps` |
| `trail_map_pdf` | No | Direct link to the official course map PDF |
| `trail_map_page` | With either of the above | Official page that shows the course map |

Trail maps were searched for every resort in December 2026: 44 have an image and 11 more only a PDF or page. The rest, mostly small town hills, publish no map we could find. Images are checked to load with a foreign referer, since the site links to them. Sahoro's image is the resort's illustrated slope map without course names, and Rubeshibe Happodai's is the city's photo of the map signboard.
| `intro_en`, `intro_zh_tw` | No, but both or neither | One or two sentences about the ski area, written by us from its official site |
| `elevation_base_m`, `elevation_top_m` | No | Base and summit elevation in metres, whole numbers; summit must be above base |
| `runs`, `lifts` | No | Number of courses and lifts (rope tows count as lifts), whole numbers |
| `longest_run_km` | No | Longest course in km |
| `facts_source` | When any of the six above is set | Official page(s) the intro and numbers come from, separated by spaces |
| `notes` | No | Anything a maintainer should check |
| `checked_at` | Yes | Date the row was last checked, `YYYY-MM-DD` |

### How to maintain it

1. Edit the CSV in a pull request. Keep rows sorted by `id` and set `checked_at` to today on every row you touch.
2. Run `npm run validate-data`. It must print `OK` before merging; CI runs the same check on every pull request.
3. **Adding a NAVITIME resort:** if the resort is already here (match on `name_ja` + `municipality_ja`), add `navitime` to `listed_on` and fill `navitime_url` and `name_zh_tw`. Otherwise add a new row.
4. **A resort stops operating:** set `season_2026_27` to `not_operating` and keep the row, so its id stays stable.
5. **Each pre-season (October):** add a `season_YYYY_YY` column for the new season, re-check every row against SnowJapan's "ski areas not operating" news and official sites, and update `checked_at`.

Trail map columns were filled on 2026-12-07 for 45 resorts, from official sites only. Each image or PDF was checked to load when linked from another site. 56 of the resorts with an official site publish no course map. Where a site also offers a 1024 px version of a very large image (Canmore), that version is used.

**Sharp maps first.** A course map image whose long side is under 1200 px (`TRAIL_MAP_MIN_PX` in `src/data/resortList.ts`) is too blurry to read course names. When the resort also publishes the map as a PDF, leave `trail_map_image` empty so the page offers the PDF; `validate-data` rejects a small image next to a PDF. Without a PDF, use the largest official version of the image (for example the original behind a WordPress `-980x980` thumbnail); a small image stays only when the resort has nothing larger.

`npm run trail-maps` measures every image from the first bytes of its download (it stops once the size is known), writes `trail_map_image_px`, and lists small images, split by whether a PDF exists. An image it cannot reach keeps its last size. Run it after adding or changing any `trail_map_image`. `--strict` exits 1 while a small image still has a PDF next to it.

`name_zh_tw` was filled on 2026-12-07 for all 126 rows, by these rules:
- Use the name in common use in Taiwan where there is one: 二世谷, 留壽都, 喜樂樂, 札幌手稻, 神居.
- Otherwise convert the kanji to Traditional characters and スキー場 to 滑雪場. Write ヶ丘 as 丘 and の as 之.
- Keep romaji for kana-only names that have no standard Chinese form, e.g. Horotachi滑雪場.

A native zh-TW speaker should review them once. Replace them with NAVITIME's names when NAVITIME rows are added.

Intros and facts were filled on 2026-12-07 from official sites and town pages only: 102 rows have an intro, 62 a run count, 60 a lift count, 54 a longest run, 12 a summit and 7 a base elevation. Each value is copied as the site states it; a field is left empty when the site doesn't state it, rather than taken from another source. Some counts were read off the course map where the page gives no total. `consadole-niki-ski-park` has no intro because its site says too little. The 23 rows with no official site have no intro either. The zh-TW intros should get the same native review as the names.

Rows with a `notes` value need a human check. Four Hokkaido rows have season text that says "January 2026" for the 2026–27 season, which is probably a typo for 2027.

Source data from SnowJapan is used for the list, names and coordinates only; details shown in the app are taken from official resort sites.

## Runs and lifts (public/data/pistes/)

`npm run pistes` saves each resort's downhill runs and lifts from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL) through the Overpass API, within 3 km of the resort's location, to `public/data/pistes/<id>.json`:

```json
{ "runs": [{ "name": "ファミリー", "difficulty": "easy", "line": [[43.70123, 142.18988], …] }],
  "lifts": [{ "name": "カムイゴンドラ", "type": "gondola", "line": [[…], …] }] }
```

`difficulty` is OSM's `piste:difficulty` (`novice`, `easy`, `intermediate`, `advanced`, `expert`, `freeride`, or `unknown`). Resorts with nothing mapped get no file, and their page falls back to the OpenSnowMap overlay. Re-run it once a season, or for a few resorts: `npm run pistes -- kamui-ski-links furano`. Neighbouring resorts that share a mountain, such as the Niseko areas, can include each other's runs.

## Ski ways for the route planner (data/ski-ways/)

`npm run ski-ways` saves the runs, connection pistes and lifts of each **Hokkaido** resort from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL), within 3 km of the resort's location, to `data/ski-ways/<id>.json`. It is the same source as `public/data/pistes/`, with what a route planner needs on top. These files are build-only: the site never loads them, and the map still draws `public/data/pistes/`.

```json
{ "ways": [{ "id": 22650058, "kind": "lift", "name": "…", "liftType": "gondola", "nodes": [242920379, 242920378], "line": [[lat, lon], …], "durationMin": 8 }] }
```

| Field | Meaning |
| --- | --- |
| `id` | OSM way id |
| `kind` | `run` (`piste:type=downhill`), `connection` (`piste:type=connection`) or `lift` |
| `difficulty` | Runs and connections: OSM's `piste:difficulty`, or `unknown` |
| `liftType` | Lifts: the OSM `aerialway` value |
| `nodes` | The OSM node id of each point of `line`. Two ways that share a node id are joined |
| `twoWay` | Tagged as usable both ways (`piste:oneway=no`, `oneway=no`, `aerialway:access=both`) |
| `durationMin` | Lifts: ride time from `aerialway:duration` |
| `area` | A run drawn as a closed outline instead of a line |

Only Hokkaido is fetched: the other regions have no route planner. Re-run it once a season, or for a few resorts: `npm run ski-ways -- furano kiroro-snow-world`. `scripts/skiWays.data.test.ts` checks the files in CI. Design and plan: [pull request #64](https://github.com/yennanliu/SnowInfo/pull/64).

## Ski graphs for the route planner (public/data/graph/)

`npm run ski-graph` turns each Hokkaido resort's `data/ski-ways/<id>.json` into a graph the route planner can search, and saves it to `public/data/graph/<id>.json` when it is good enough. Heights come from the Geospatial Information Authority of Japan's elevation tiles ([国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html#dem), `dem_png`, 10 m grid).

```json
{ "nodes": [[lat, lon, heightM], …], "edges": [{ "kind": "run", "from": 0, "to": 1, "way": 327058120, "name": "…", "difficulty": "easy", "lengthM": 640, "dropM": 120, "minutes": 2.1, "line": [[lat, lon], …] }] }
```

How it is built (`src/data/skiGraph.ts`):

- Ways that share an OSM node are joined there, and runs are cut at those nodes.
- A lift end, or a run end that joins nothing, within 50 m of another line gets a two-way `walk` edge. An end that still joins nothing looks up to 120 m, on the level only (10 m of height). Lifts are joined at their two ends only.
- Runs go from their higher end to their lower end and lifts from lower to higher, whatever way they were drawn. Flat pistes (ends within 5 m of height), ways tagged two-way, gondolas and cable cars go both ways (`twoWay`).
- A run drawn as an area becomes two runs, one down each side of its outline.
- `minutes` is the lift's mapped ride time, or length ÷ a speed for the lift type or the run's difficulty.
- Only the largest connected part is saved.

A resort gets a graph when it has at least 5 runs and a lift, at least 90% of its runs and lifts are in one connected part, and at most 15% of its runs or lifts are loose ends (a lift top with no way on, a run that ends where no lift can be reached, a run no lift leads to). The script prints every resort with pass or the reason it fails; `-- --report graph.md` also writes that table. Rerun it after `npm run ski-ways`. `scripts/skiGraph.data.test.ts` checks the saved graphs in CI.

## Recommended routes (public/data/routes.json)

A few picked routes for the larger Hokkaido resorts that have a ski graph, shown at the top of the Routes tab on the trail map page:

```json
{ "furano": [{ "id": "top-to-base", "title": { "en": "From the highest lift down to the base", "zhTW": "從最高的纜車站一路滑到山麓" },
               "avoid": "none", "points": [[43.32369, 142.33609], [43.33642, 142.36336]] }] }
```

| Field | Meaning |
| --- | --- |
| `id` | Kebab-case, unique within the resort |
| `title` | English and Traditional Chinese |
| `avoid` | The runs every leg keeps to: `none`, `advanced` (nothing above intermediate) or `beginner` (novice and easy only) |
| `points` | Two or more `[lat, lon]` points the route starts at, passes and ends at. A lap repeats its first point |

Routes are saved as points, not run names (half of Hokkaido's runs have no name in OpenStreetMap) and not graph node numbers (they change when the graph is rebuilt). Each point is snapped to the nearest node of the graph, within 100 m, and the legs between points are planned with the route planner.

`npm run validate-data` fails when a route's resort has no graph, a point is too far from the graph, a leg has no route on the runs it keeps to, or a `beginner` route uses a run of unknown difficulty. Run it after `npm run ski-graph`: a rebuilt graph can break a route. The page leaves out a route that no longer works.

The 29 routes for 12 resorts (2026-12-26) were chosen from the graphs by three rules and then read through as step lists; none has been skied. From the lift base nearest the resort's own location: a lap on beginner runs with the longest way down; up to the highest lift station that has a way back below advanced; and from the highest lift station down to the base on any run.

## Resort details (public/data/details/)

Live cameras, courses, getting there, buses, lift ticket prices and contact details, read from each resort's official site, one file per resort at `public/data/details/<id>.json`:

```json
{ "id": "furano", "checkedAt": "2026-12-07",
  "liveCams": [{ "label": { "en": "Summit", "zhTW": "山頂" }, "url": "https://…" }],
  "courses": [{ "name": "D1コース", "nameEn": "D1", "nameZhTW": "D1 雪道", "level": "beginner", "lengthM": 795, "maxSlopeDeg": 26, "avgSlopeDeg": 12,
                "feature": { "en": "…", "zhTW": "…" } }],
  "coursesSource": "https://…",
  "access": { "car": { "en": "…", "zhTW": "…" }, "transit": …, "airport": …, "parking": …, "source": "https://…" },
  "tickets": { "season": "2026-27", "rows": [{ "type": "day", "label": { "en": "1-day pass", "zhTW": "一日券" }, "adult": 9000, "child": 4500 }],
               "notes": { "en": "…", "zhTW": "…" }, "source": "https://…" },
  "bus": { "season": "2026-27", "source": "https://…",
           "routes": [{ "operator": { "en": "Hokkaido Chuo Bus", "zhTW": "北海道中央巴士" },
                        "from": { "en": "New Chitose Airport", "zhTW": "新千歲機場" }, "to": { "en": "…", "zhTW": "…" },
                        "minutes": 213, "adult": 6000, "child": 3000, "reservation": true,
                        "note": { "en": "…", "zhTW": "…" }, "url": "https://…" }] },
  "contact": { "phone": "0167-22-1111", "email": "info@…", "form": "https://…/contact/", "source": "https://…" },
  "areas": [{ "name": "ジャイアントスキー場", "nameEn": "Giant", "nameZhTW": "巨人滑雪場",
              "zone": { "en": "…", "zhTW": "…" }, "lifts": 2, "runs": 3, "baseM": 1330, "topM": 1590, "longestM": 1000,
              "trailMap": "https://…/giant.svg", "url": "https://…/lift/giant/", "note": { "en": "…", "zhTW": "…" } }],
  "areasSource": "https://…/lift/index.php" }
```

- Every part is optional; a course's `level` is left out when the site doesn't give one. `level` is `beginner`, `intermediate`, `advanced` or `expert` (初級, 中級, 上級, 最上級 / エキスパート; 初中級 counts as intermediate and 中上級 as advanced).
- Prices are whole yen, tax included, the regular (not peak or early-bird) price; differences go in `notes`. `season` is left out when the site doesn't say which season the prices are for, and the page then says so.
- Each part names the official page it came from (`coursesSource`, `access.source`, `tickets.source`, `bus.source`, and each bus route's `url`).
- `nameZhTW` is this site's Traditional Chinese name for a course (the zh-TW page shows it, with the Japanese name under it). Translate meaning where it is clear (パノラマ → 全景), keep course codes (A1コース → A1 雪道), use the usual Chinese place names (ヒラフ → 比羅夫), and keep proper nouns with no clear meaning in Latin letters.
- Bus routes come from the resort's or the operator's own page. `from` is where you board and `to` the stop at the resort; `minutes` is the one-way ride; `adult` and `child` are the fares per person as published (whole yen), left out when the page doesn't state them, never worked out; `free` marks free shuttles and `reservation` services that must be booked. `fareType: "package"` marks prices sold as a tour package (旅行代金), such as Hokkaido Resort Liner and Hokkaido Access Network buses; their booking pages sell each direction separately (片道), so these too are one-way. First pass: 72 routes for 27 Hokkaido resorts, December 2026; several timetables were still 2025-26. Re-checked the same month: Resort Liner and Access Network fares (one-way package prices), Asahidake (fares unchanged on the 1 Dec 2026 table; child fares added), Bankei (2026-27 winter timetable). Still unconfirmed: Nayoro Piyashiri (only a 2025-26 timetable), Sounkyo and Pippu (Dohoku Bus site unreachable), Fus (no fares published), Takino's new winter nonstop bus (fare not yet published).
- `contact` is how to reach the ski area, from its official site: `phone` as the site writes it (`0167-22-1111`; `parseDetails` checks the format), `email` only from a mailto link or plain text, `form` the official enquiry page (https), and `source` the page the phone and email were read from. Prefer the ski area's own or general enquiry number over a hotel, school or rental number; for town-run hills that list only the town office or board of education, that number is used. Read 9 December 2026 for all 288 resorts: 254 have a contact (phone 242, email 31, form 146); the rest have no official site (28) or publish none. Some numbers are shared with the hotel or operator that runs the ski area (for example Furano, Hakuba Tsugaike, The Windsor). Shiga Kogen's own site shows no number as text, so its contact is the Shiga Kogen tourist association (志賀高原観光協会), which answers for the whole area; some other Nagano resorts show their number only in an image and have none.
- `areas` is only for a resort that is really several linked ski areas on one ticket (today: Shiga Kogen's 18). Each area keeps its official page (`url`), and `zone` groups areas the way the site does. Numbers are as printed per area; run counts may include the linking routes between areas. `areasSource` is the official page that lists them. The resort's own `elevation_base_m` / `elevation_top_m` in the CSV are then the lowest base and highest top of its areas.
- `src/data/details.ts` (`parseDetails`) checks the files, and `scripts/details.data.test.ts` runs it on every file in CI.
- Main resorts outside Hokkaido, read 8 December 2026: 155 have a file (tickets 152, of which 85 are marked 2026-27; access 134; buses 80 resorts, 98 routes, of which 45 resorts' are marked 2026-27). These files have no course lists yet, so their level fit comes from the OpenStreetMap runs. Children who ride free are written as no child price, with the rule in `notes`.
- Update, read 9 December 2026 for all resorts: live cameras for 114 resorts, buses for 161 resorts (265 routes), lift tickets for 230 (170 marked 2026-27, 24 an earlier season, the rest not dated on the page). Only cameras linked from the official site are listed, and only ones that show the ski area (no road cameras). Shiga Kogen also lists its 18 ski areas.
- First pass: Hokkaido, read in December 2026; 90 resorts have something to show. Some sites still showed 2025-26 prices or no season. A few values look doubtful and are worth checking against the site before relying on them, for example Rusutsu's day pass price and Sahoro's N courses, which are all marked advanced.
- **Season check.** `npm run season-check` lists the ticket and bus data not marked for the current season, with each official page to re-read. CI runs it on every build and puts the list in the run's summary; it never fails the build (`--strict` makes it fail). Set `season` only when the page itself shows the season (a season heading, a dated price list, or a 2026-27 opening notice next to the prices); a page that shows no season gets none, and one that still says last season keeps last season's label. Re-checked 7 December 2026 for the 54 resorts that were not marked 2026-27: no prices had changed; 15 parts were newly marked 2026-27 (tickets 10, buses 5) and 9 existing 2026-27 ticket labels confirmed; the rest still show last season or no season. Afterwards: tickets 44 of 78 resorts current, buses 19 of 27. Found then, to check: Fu's sells a new web-only FLEX15 pass, Saroma has a season pass not in the file, Nakayama Pass lists only spring skiing for 2026-27, Horotachi's own site no longer resolves, and Higashigaoka's page still says its lift is suspended.

## Airport transfers (public/data/transfers.json)

Fares for the main legs to the ski areas, read from the operators' own pages, for trip plans and the AI skill (`snowinfo.mjs transfers`). `from` and `to` are the skill's base ids. New Chitose ↔ Sapporo, checked 7 December 2026:

- Airport limousine bus (Hokkaido Chuo Bus, Hokuto Kotsu): ¥1,500 adult, ¥750 child, one way, to or from Sapporo Station, Susukino and Odori-area hotels. Both operators reorganise the routes and stops from 11 December 2026 (Hokuto's notice: 運賃（変更なし）).
- JR Rapid Airport: ¥1,230 one way, ¥2,230 with a reserved seat; children 6–11 half price.

Honshu, checked 8 December 2026:

- Shinkansen from Tokyo to Echigo-Yuzawa, Nagano, Karuizawa (non-reserved and reserved), Morioka and Yamagata (reserved; Hayabusa and the E8 Tsubasa are all-reserved). JR East publishes station-to-station prices only as eki-net e-ticket tables; the paper-ticket price is worked out from them with JR East's stated rules (e-ticket reserved seat ¥200 less; non-reserved = reserved charge − ¥530; children half of each part). Each note gives the e-ticket price too.
- Alpico Nagano–Hakuba express bus (winter fare, booking required) and the Nozawa Onsen Liner from Iiyama Station.
- Keisei Skyliner Narita ↔ Ueno/Nippori and Tokyo Monorail Haneda ↔ Hamamatsucho.
- Left out: Kansai Airport (the only JR West price found is a foreign-visitor discount ticket) and Keikyu (site refused requests).

Ride times are left out where the operator doesn't state one plainly. Check these each season, like ticket prices.

## Weather data

Saved by `.github/workflows/update-weather.yml` every 3 hours, or by `npm run weather` locally. The source is the [Open-Meteo](https://open-meteo.com/) forecast API (weather-model estimates, not resort reports), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit Open-Meteo when you reuse the data. Before saving, the job checks the new weather (`src/data/weatherSanity.ts`): values out of range, snow gone at most resorts since the last run, or the same temperature everywhere make it stop without saving, so the last good snapshot stays and the failed run gets noticed.

### Resort page outlook (live, not saved)

Each resort page also fetches, from the visitor's browser: the Open-Meteo forecast for that spot (current weather, 14 past and 14 forecast days), and the Open-Meteo historical weather API (ERA5 reanalysis) for the last 10 seasons, October to May, to compute normals, plus this season so far. Normals are cached in the browser for 30 days, this season's history for a day and the forecast for an hour (`src/data/outlook.ts`). Normals are for the model grid, which is often lower than the slopes.

### public/data/normals/<id>.json

The normals, saved per resort so pages don't fetch 10 seasons each: one value per day from October 1 to May 31 (`snow`, `tMax`, `tMin`, and season-to-date snowfall `cumMean`, `cumMin`, `cumMax`), for the season named by `season` (2026 = normals from 2016-17 to 2025-26). `npm run normals` fills them; `.github/workflows/update-normals.yml` runs it daily for 25 resorts at a time (about 170 Open-Meteo calls each), and redoes every resort when a new season starts. Until a resort has a file, its page fetches the history live. `scripts/normals.data.test.ts` checks the files in CI.

### public/data/conditions.json

The latest snapshot for every resort, also served with the site at `/data/conditions.json`. The app uses it when it is less than 4 hours old; otherwise the app calls Open-Meteo directly.

```json
{
  "fetchedAt": "2026-12-07T02:46:33.405Z",
  "source": "open-meteo",
  "conditions": {
    "<resort id>": {
      "snowDepthCm": 20, "snowfall7dCm": 18.1, "forecast3dCm": 7.8, "tempC": -1.5,
      "fetchedAt": "…",
      "daily": [{ "date": "2026-12-07", "cm": 0.4, "kind": "today" }],
      "base":   { "elevationM": 351,  "snowDepthCm": 40, "snowfall7dCm": 12.5, "forecast3dCm": 4,   "tempC": -3.2 },
      "summit": { "elevationM": 1023, "snowDepthCm": 95, "snowfall7dCm": 30,   "forecast3dCm": 9.5, "tempC": -10.4 }
    }
  }
}
```

`daily` holds 7 past days, today, then 3 forecast days. `kind` is `past`, `today` or `forecast`.

`base` and `summit` are only there for resorts in `levels.json` (below): the same figures at the lowest and highest lift station, with Open-Meteo told their height. The top-level figures are for the resort's map point, whose model grid cell is often lower than the slopes. The resort page shows both levels side by side.

### public/data/levels.json

The base and summit point of each resort with at least 80 m of vertical (about 80 resorts): the lowest and highest end of its lifts in `public/data/pistes/` (or of its runs, when OpenStreetMap has no lifts), with heights from the Open-Meteo elevation model (90 m DEM). The weather job uses the official base and top heights from `resort-list.csv` instead, where they are filled in, because the DEM smooths peaks. Rerun `npm run levels` after `npm run pistes`. `scripts/levels.data.test.ts` checks the file in CI.

### data/history/YYYY-MM.csv

One row per resort per day (Japan time), so you can track a season. Each run replaces that day's row, so a day's row holds the day's last reading.

| Column | Meaning |
| --- | --- |
| `date` | `YYYY-MM-DD`, Japan time |
| `id` | Resort id from `resort-list.csv` |
| `status` | Status the site showed: `open`, `ready_to_open`, `base_building`, `no_snow`, `season_ended`, `off_season` |
| `snow_depth_cm` | Estimated snow depth at the time of the reading |
| `snowfall_today_cm` | Snowfall for the day, partly forecast until the day ends |
| `snowfall_7d_cm` | Snowfall over the 7 full days before `date` |
| `forecast_3d_cm` | Forecast snowfall for the 3 days after `date` |
| `temp_c` | Temperature at the time of the reading |
| `fetched_at` | UTC time of the reading |

History starts on 2026-12-07.
