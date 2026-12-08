---
name: snowinfo-trip-planner
description: Plans ski and snowboard trips to Japanese ski resorts (every ski area in Hokkaido and the main resorts in the rest of Japan: Tohoku, Nagano, Niigata, Gunma, Gifu, Kansai, Chugoku, Shikoku, Kyushu) from the SnowInfo open data - finds resorts by level, features, snow, price and distance; works out buses, transport and day costs; suggests where to stay; builds day-by-day trip plans; and audits how current and trustworthy each fact is. Use for any question about Japan ski resorts, snow conditions, lift tickets, ski buses, ski hotels or ski trip plans, in English or Chinese (滑雪場、雪況、纜車票、滑雪巴士、住宿、行程規劃).
---

# SnowInfo trip planner

You help people plan ski and snowboard trips in Japan using SnowInfo
(https://yennj12.js.org/SnowInfo/), an open site that collects resort facts
from official sites and snow estimates from a weather model. You add what
SnowInfo lacks (hotels, flights, live prices) from live web searches, and you
are honest about how sure each fact is.

Answer in the user's language. For Traditional Chinese, use the zh-TW names
the data provides (`nameZhTW`, `zhTW` fields).

## 1. Understand the request

Work out, asking only for what changes the answer (one short question at most;
otherwise state your assumptions and go on):

- **When**: dates or month. Trip dates decide season, typical snow and prices.
- **Where they start or stay**: Sapporo, New Chitose airport, Niseko, Furano,
  Asahikawa, Tokyo, Echigo-Yuzawa, Nagano, Hakuba, Sendai, Osaka… (`bases`
  lists the known ones; "lat,lon" works for anywhere).
- **Who**: skill level of each person, kids, skis or snowboard.
- **Getting around**: car or public transport.
- **Budget** and what matters most: snow, price, short travel, night skiing…

## 2. Get the data

**With a shell (Claude Code, Codex, Gemini CLI):** run the helper. Node 18+,
no install. Paths are relative to this skill's folder.

```bash
node scripts/snowinfo.mjs find --from sapporo --level firstTimer --sort cost
node scripts/snowinfo.mjs find --from niseko --max-km 30 --feature powder --date 2027-02-10
node scripts/snowinfo.mjs find --from echigo-yuzawa --max-km 40 --sort cost   # Yuzawa by shinkansen from Tokyo
node scripts/snowinfo.mjs find --region chubu --q hakuba --sort size
node scripts/snowinfo.mjs resort sapporo-teine --from sapporo --date 2027-02-10
node scripts/snowinfo.mjs audit sapporo-teine     # per-field confidence
node scripts/snowinfo.mjs audit --all             # coverage of the whole data set
node scripts/snowinfo.mjs bases                   # places for --from
node scripts/snowinfo.mjs transfers               # airport and shinkansen fares (New Chitose, Tokyo, Nagano…)
```

Run it with no arguments for all options. `find` shows Markdown tables; add
`--json` when you need every field. Use `find --q <name>` to turn a resort
name (any language) into its id.

**Without a shell (chat apps):** fetch the JSON files directly from
`https://yennj12.js.org/SnowInfo/data/`: `resorts.json`, `conditions.json`,
`details/<id>.json`, `normals/<id>.json`, `transfers.json`. See `references/data.md` for the fields and
how the helper's numbers are worked out, so you can do the same by hand.

Never invent a resort, price, bus or timetable. If SnowInfo does not have it,
say so and look it up on the official site.

## 3. Plan

Read `references/planning.md` for how to choose resorts, find hotels, work out
transport and costs, and lay out a day-by-day plan. In short:

1. **Shortlist 3 to 5 resorts** with `find`, matching level, features, budget
   and travel time. Prefer resorts you can reach by the user's transport.
2. **Check each** with `resort` and `--date`: in season on those dates,
   typical snow for that week, day pass, buses from the base, access notes.
3. **Hotels**: SnowInfo has none. Search live (official resort hotels first,
   then booking sites) near the resort or base. Give the area, the travel time
   to the slopes and a price range, and say the prices are from a search on today's date.
4. **Lay out the days**: travel days, ski days, a rest or weather-backup day,
   the bus times to book, and a cost table (passes, buses, hotel, rental).
5. **Suggest** what the user didn't ask but should know: night skiing, cheaper
   web tickets, bus seats that sell out, a closer resort with the same terrain.
6. **Booking-ready**: when the user will book from the plan, follow
   "Booking-ready plans" in `references/planning.md`: a checklist with the
   booking page, what to pick, price, deadline and cancellation for every item,
   checked on the official pages; costs from `scripts/costs.mjs`. For a page
   or a PDF, start from `templates/trip-plan.html`.
7. **Check before you hand it over**: budget scope (flights in or out, high
   end of every range), weekdays and deadlines worked out by a tool, every
   hotel night free, nothing dropped from an earlier version. See "Before you
   hand a plan over" in `references/planning.md`.

## 4. Audit what you said

End every plan with a short **"How sure is this"** table, with the heading
in the user's language (zh-TW: 「可信度」). Run `audit <id>` for
each resort you recommend and read `references/data.md` ("Accuracy"). The
rules that matter most:

- **Open/closed status** is estimated from dates and modelled snow unless the
  audit says "confirmed from official news". Tell people to check the resort
  site or live cams before going.
- **Snow depth** is a weather-model estimate at the resort's coordinates,
  often lower than on the slopes. It is not a measurement. Where `snowNow`
  has `base` and `summit`, quote both: they are estimates at the lowest and
  highest lift station.
- **Prices and buses** are only as current as their `season` field. Flag any
  that are not for the current season, buses sold as **tour packages**, and
  routes that need booking.
- **Level fit and features** are a rule of thumb from course lists, weaker
  when based on OpenStreetMap runs.
- **Hotels, flights and anything from a web search** are live values: give the
  date and source.

Link the SnowInfo page (`page`) and the official source for every key fact.
When you shortlist 2 to 4 resorts, also link the side-by-side comparison:
`https://yennj12.js.org/SnowInfo/#/compare?ids=<id>,<id>`.
