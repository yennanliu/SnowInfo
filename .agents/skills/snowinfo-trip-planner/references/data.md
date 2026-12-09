# SnowInfo data: files, fields and accuracy

All files are public JSON at `https://yennj12.js.org/SnowInfo/data/`. The
data is rebuilt from the repository https://github.com/yennanliu/SnowInfo.
Inside that repository, `public/data/` holds the same files: run `npm run data`
to build `resorts.json`, then pass `--data public/data` to the helper.

## Files

### `resorts.json`: one entry per resort (288: every Hokkaido ski area, and 162 main resorts in the rest of Japan)

| Field | Meaning |
| --- | --- |
| `id` | Stable id, used in every other file and in page URLs |
| `name.ja`, `name.en`, `name.zhTW` | Names; `zhTW` may be missing |
| `municipality`, `prefecture`, `region` | Where it is |
| `location.lat`, `location.lon` | Resort coordinates (base area) |
| `availability` | `planned`, `unconfirmed` or `not_operating` this season |
| `season.plannedOpen`, `season.plannedClose`, `season.approximate` | Planned dates; `approximate` means the source said "early/mid/late month" |
| `seasonNote` | The source's own wording |
| `links.official` | Official site |
| `intro.en`, `intro.zhTW` | Short description from the official site |
| `elevation.base`, `elevation.top`, `stats.runs`, `stats.lifts`, `stats.longestRunKm` | Facts from the official site, any may be missing |
| `trailMap.imageUrl`, `trailMap.pdfUrl`, `trailMap.officialPage` | Official course map |
| `profile.fit` | Level fit 0 to 3 for `firstTimer`, `snowplough`, `sTurns`, `carving`, `steeps`, `expert`; 2 or more means suited |
| `profile.features` | `night`, `powder`, `moguls`, `forest`, `park`, `longRun` (3 km+), `family`, `gondola`, `bus` |
| `profile.source` | `official` (official course list) or `osm` (OpenStreetMap runs) |
| `checkedAt` | When the resort list row was checked |

### `conditions.json`: weather now, updated every 3 hours

`fetchedAt`, then `conditions.<id>` with `snowDepthCm`, `snowfall7dCm` (last 7
days), `forecast3dCm` (next 3 days), `tempC` and `daily` (7 past days, today, 3
forecast days; `kind` is `past`, `today` or `forecast`). Source: Open-Meteo.

About 80 resorts with enough vertical also have `base` and `summit`: the same
figures (`snowDepthCm`, `snowfall7dCm`, `forecast3dCm`, `tempC`) at the lowest
and highest lift station, at their height (`elevationM`). The main figures are
for the resort's map point, often in a lower grid cell; quote the summit for
snow up top and the base for the bottom. All are model estimates.

### `details/<id>.json`: facts read from the official site (about 260 resorts)

- `checkedAt`: when the site was read.
- `courses[]`: `name` (Japanese), `nameEn`, `nameZhTW`, `level` (`beginner`,
  `intermediate`, `advanced`, `expert`), `lengthM`, `maxSlopeDeg`,
  `feature.en`. `coursesSource` is the page.
- `tickets`: `season` (for example `2026-27`), `rows[]` with `type` (`day`,
  `half`, `hours`, `night`, `single`, `season`, `other`), `label`,
  `adult`, `child`, `senior` in yen; `notes`; `source`.
- `bus`: `season`, `routes[]` with `operator`, `from`, `to`, `minutes`,
  `adult`, `child`, `free`, `reservation` (must book), `fareType: "package"`
  (sold as a tour package, not a bus fare), `note`, `url`; `source`.
- `access`: `car`, `transit`, `airport`, `parking` text, with `source`.
- `liveCams[]`: `label`, `url`.
- `contact`: `phone` (Japanese format, e.g. `011-682-6000`), `email`, `form`
- `areas` (with `areasSource`): the ski areas of a resort that is several on one ticket, now only Shiga Kogen (18 areas in 4 zones): name in ja/en/zh-TW, zone, lifts, runs, base/top elevation, longest run, official course map and page. Use it to plan which part of Shiga Kogen to ski or stay near.
  (official enquiry form), `source`. Some town-run hills give the town
  office's number. Staff usually answer in Japanese.

A missing file (HTTP 404) means no details yet: use the official site.

### `normals/<id>.json`: typical weather, 10 seasons

Arrays of 243 values, one per day from October 1 (index 0) to May 31:
`snow` (mean daily snowfall, cm), `tMax`, `tMin` (°C), `cumMean`, `cumMin`,
`cumMax` (snowfall since October 1, cm). `seasons`, `computedAt`. ERA5
reanalysis via Open-Meteo. About 24 resorts so far; more are added daily.

For a date: index = days from October 1 of the season's first year (for
2027-02-10 that is October 1, 2026). Sum `snow` over the 7 days around it
for a typical week.

### `transfers.json`: airport and city transfers

`checkedAt`, then `routes[]`: `from` and `to` (base ids, as in `bases`),
`mode` (`bus` or `train`), `operator`, `stops`, `note` (each `{en, zhTW}`),
`adult`, `child` and `reserved` (one-way yen, left out when the page doesn't
state them), and `sources` (official pages). Now: New Chitose ↔ Sapporo by
airport bus and by JR Rapid Airport; Tokyo ↔ Echigo-Yuzawa, Nagano, Karuizawa,
Morioka and Yamagata by shinkansen; Nagano ↔ Hakuba and Iiyama ↔ Nozawa Onsen by
bus; Narita and Haneda ↔ Tokyo. Shinkansen fares are worked out from JR East's
e-ticket tables and fare rules (the note says how).

### `status-overrides.json`

`[{ resortId, status, sourceUrl, updatedAt, note }]`: statuses confirmed by
hand from official news. Valid for 7 days after `updatedAt`.

## How the helper works things out

- **Status today** follows the website's rules (`src/data/status.ts`):
  1. A recent override (under 7 days old) wins.
  2. A resort not operating this season is off-season.
  3. After the planned close, the season has ended.
  4. In season with 30 cm or more of modelled snow, the resort is open.
  5. Up to 14 days before opening with 30 cm or more, it is ready to open.
  6. 5 cm of snow, or 10 cm of snowfall in 7 days, counts as snowing / base
     building.
  7. Otherwise, within 45 days of opening or in season, it is "no snow yet";
     before that, off-season.
- **Day pass**: the cheapest adult `day` ticket that is not a spring or
  special price.
- **Bus from a base**: routes whose `from` names the base (for example
  "Sapporo", "Chitose/Airport"). Regular fares come before tour packages.
- **Day cost**: day pass, plus the bus fare twice when a regular fare is known. Sorting by cost puts resorts whose cost includes a bus first, because a pass-only cost leaves travel out.
  Tour packages are not added. Rental, food and lockers are not included.
- **Distance**: a straight line. Roads are often 1.3 to 1.5 times longer, and
  mountain roads more.

## Accuracy

| Data | How good | Main risk |
| --- | --- | --- |
| Names, location, official links | Good | Coordinates are the base area |
| Season dates | Good when exact; fair when "approximate" | Openings move with snow |
| Status | Estimate unless an override is recent | Model snow is used, not resort reports |
| Snow depth, snowfall, forecast | Fair | Model grid is coarse and often below the slopes; short forecasts are better than long |
| Normals | Fair for "typical", not for a given year | 10 seasons only; same model bias |
| Tickets | Good if `season` is the current season | Counter vs web prices; prices change each season |
| Buses | Good if `season` is the current season | Timetables change; some seats sell out; `package` fares include other things |
| Courses, levels | Good (official) | Levels are each resort's own grading |
| Level fit, features | Rule of thumb | OpenStreetMap-based profiles miss names and levels |
| Hotels, flights, rental | Not in SnowInfo | Always search live and date it |

Known open questions are listed in the repository's `data/README.md`, for
example bus fares not yet verified and trail names awaiting review.
