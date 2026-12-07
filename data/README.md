# data/

## resort-list.csv

The master list of resorts in scope for SnowInfo v1: every resort on NAVITIME's ski page plus every ski area in Hokkaido. One row per resort. `npm run data` turns it into `public/data/resorts.json`, the file the app loads; that file is generated, never edited by hand.

Status as of 2026-12-07:

| Source | Rows | State |
| --- | --- | --- |
| [SnowJapan, Hokkaido](https://www.snowjapan.com/ski-areas-in-japan/hokkaido) | 126 | Imported 2026-12-07 |
| [NAVITIME ski page](https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard) | 0 | Waiting: the site blocks automated fetches, so its list must be copied by hand |

Of the 126 Hokkaido rows, 112 have a planned season, 12 are unconfirmed, and 2 are not operating in 2026–27 (`asahi`, `inosawa-shimin`).

103 rows have an `official_url`, each checked on 2026-12-07 to load and to name the ski area. The resort's own site comes first; small town-run hills link to their page on the municipality's site. Aggregators and blogs are never used. The other 23 are empty because no such page was found, or the only page was a news post, a closure notice or an http-only site; their `notes` say which.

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
| `listed_on` | Yes | Why the row is in scope: `navitime`, `snowjapan-hokkaido`, or both joined by `\|` |
| `navitime_url`, `snowjapan_url` | When listed there | Source page for the row |
| `official_url` | Later | The resort's official website |
| `trail_map_image` | No | Direct link to the official course map image on the resort's own site (linked, never copied) |
| `trail_map_pdf` | No | Direct link to the official course map PDF |
| `trail_map_page` | With either of the above | Official page that shows the course map |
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

Trail map columns were filled on 2026-12-07 for 45 resorts, from official sites only. Each image or PDF was checked to load when linked from another site. 56 of the resorts with an official site publish no course map. Where a site also offers a 1024 px version of a very large image (Kiroro, Canmore), that version is used.

`name_zh_tw` was filled on 2026-12-07 for all 126 rows, by these rules:
- Use the name in common use in Taiwan where there is one: 二世谷, 留壽都, 喜樂樂, 札幌手稻, 神居.
- Otherwise convert the kanji to Traditional characters and スキー場 to 滑雪場. Write ヶ丘 as 丘 and の as 之.
- Keep romaji for kana-only names that have no standard Chinese form, e.g. Horotachi滑雪場.

A native zh-TW speaker should review them once. Replace them with NAVITIME's names when NAVITIME rows are added.

Intros and facts were filled on 2026-12-07 from official sites and town pages only: 102 rows have an intro, 62 a run count, 60 a lift count, 54 a longest run, 12 a summit and 7 a base elevation. Each value is copied as the site states it; a field is left empty when the site doesn't state it, rather than taken from another source. Some counts were read off the course map where the page gives no total. `consadole-niki-ski-park` has no intro because its site says too little. The 23 rows with no official site have no intro either. The zh-TW intros should get the same native review as the names.

Rows with a `notes` value need a human check. Four Hokkaido rows have season text that says "January 2026" for the 2026–27 season, which is probably a typo for 2027.

Source data from SnowJapan is used for the list, names and coordinates only; details shown in the app are taken from official resort sites.
