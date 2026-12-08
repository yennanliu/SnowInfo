# Planning a ski trip

## Choosing resorts

Match the group first, then the snow, then cost and travel.

| The group wants | Use |
| --- | --- |
| Beginners, first day, kids | `--level firstTimer` or `snowplough`; `--feature family`; resorts with a gondola give beginners a long, gentle top-to-bottom run |
| Improving, carving | `--level sTurns,carving`; `--feature longRun` |
| Powder, steep, trees | `--level steeps` or `expert`; `--feature powder,forest`; check `forecast3dCm` and `snowfall7dCm` |
| Mixed group | Several levels at once (`--level firstTimer,steeps`): the resort must suit all of them |
| After-work or short visit | `--feature night`, close to the base |
| No car | `--feature bus`, then check `bus` from the base in `find --from` |
| Cheapest | `--sort cost --from <base>`, and also `--max-day-pass` |

Snow: in Hokkaido and the high resorts of Nagano, Niigata and Tohoku, January
and February are the most reliable. Lower resorts in Kansai, Chugoku, Shikoku
and Kyushu have short, less certain seasons and often rely on snowmaking.
December and late March vary everywhere, so use `--date` and look at
`typicalOnDate`. A resort may open
on its planned date with limited runs.

Balance: a cheaper small resort 2 hours away can cost more in time and fares
than a bigger one 40 minutes away. Show both and let the user choose.

## Transport

- **SnowInfo buses** (`bus` in `details`): ski buses and shuttles from
  Sapporo, New Chitose Airport and local towns, and on Honshu from shinkansen
  stations (Echigo-Yuzawa, Nagano, Iiyama, Karuizawa, Morioka…) and some
  direct buses from Tokyo, Nagoya or Osaka. Note `reservation: true` (book
  ahead; ski buses fill up on weekends), `free` shuttles for hotel guests, and
  `package` fares (Resort Liner, Access Network), which are tour prices.
- **`access` text**: car times, interchanges, winter road closures and parking.
- **Airports and shinkansen**: `transfers` has fares from the operators'
  pages: New Chitose ↔ Sapporo, and on Honshu the main legs to the ski areas
  (for example Tokyo ↔ Echigo-Yuzawa or Nagano by shinkansen). Use them, with
  their check date, instead of searching.
- **Not in SnowInfo**: other trains, flights, other airport transfers, and
  taxis. Search the operator's official site (JR Hokkaido, JR East, JR West,
  Hokkaido Chuo Bus, Alpico, airline sites) and give the date you checked. If sources disagree, say so,
  rate it Low, and keep it out of firm totals.
- **Driving in winter**: snow tyres come with rental cars in Hokkaido and
  usually in snowy areas of Honshu (ask when booking from Tokyo or Osaka); mountain
  roads can close at night or in storms; allow extra time. Recommend public
  transport to people who have not driven on snow.

## Hotels

SnowInfo has no hotel data. Find stays with a live web search:

1. **On the slopes:** check the resort's official site (`official`) for its
   own or partner hotels (宿泊 / ホテル / lodging). Ski-in/ski-out stays cost
   most but save daily transport.
2. **Near the slopes:** search the resort's town (`town`, such as Kutchan for
   Niseko or Furano City) on booking sites such as Rakuten Travel (楽天トラベル),
   Jalan (じゃらん), Booking.com and Agoda. Check for a free shuttle to the
   lifts.
3. **A city base:** Sapporo (many resorts by bus), Asahikawa (Kamui, Pippu,
   Asahidake) or Otaru (Kiroro, Tenguyama); on Honshu, Echigo-Yuzawa (several
   resorts by shuttle), Nagano (Hakuba, Shiga Kogen and Nozawa by bus) or
   Morioka (Appi, Shizukuishi). Choose a hotel near the
   stop of the ski bus listed in `bus.routes[].from`.

For each hotel suggestion, give:
- area;
- travel time to the slopes and how to get there (walk, shuttle, bus route);
- price range per night for the dates;
- the source and the date you searched.

Never present a hotel price as SnowInfo data. Use `--from "lat,lon"` with the
hotel's coordinates to rank resorts from it.

## Costs

Build a per-person table:

| Item | Where from |
| --- | --- |
| Lift passes | `tickets.rows`: day, multi-day (`other`), night, hours; web prices are often cheaper (see `notes`) |
| Buses | `bus.routes[].adult` times trips; packages as listed |
| Hotel | Live search, per night |
| Rental gear, lessons | The official site (not in SnowInfo); give a range and say it is an estimate |
| Trains, flights | Live search |

Show the total and the cheapest alternative, for example:
- a night ticket on the arrival day;
- a closer resort;
- a bus + lift set ticket, when one exists (often in `note`).

## Trip plan layout

```
Trip: <dates>, <who>, base <town>
Day 1 – arrive <airport or station> → <transport, time, cost> → check in <area>
Day 2 – <resort>: <why>; bus <time> from <stop> (book ahead); pass <type> ¥…
Day 3 – <resort or backup if storm/wind: a closer resort, onsen, city>
...
Cost per person (table)
Book now: <buses, hotel, passes with web discounts>
How sure is this (audit table)
Sources (SnowInfo pages + official links + search results with dates)
```

Always add a weather backup: strong wind closes gondolas and top lifts, so
suggest a resort with lower, sheltered runs or a non-ski day nearby.

## Booking-ready plans

When the user will book from the plan ("so I can just follow it", "give me
the booking links"), turn the plan into a checklist they can work through in
order. Each step names:

- **the page to book on**: the operator's own booking page first (bus
  company, resort web shop, rental reservation, hotel's official booking
  engine), then one booking site with the dates already in the URL (for
  example Booking.com `?checkin=2027-01-28&checkout=2027-02-03&group_adults=1`);
- **what to pick**: date, departure (run number and time), boarding stop,
  ticket type, rental plan;
- **the price** and how it is paid;
- **the deadline** (count it from the trip date, such as "10 days before,
  18:00") and the **cancellation fees**.

Start with one table of every website (flights, hotel, bus, lift tickets,
rental, trains, snow report) and when to use it.

**Check on the official pages**, not only in SnowInfo or search snippets:

- **Buses**: read the operator's page for the pick-up stops and times. Some
  timetables are only images: download the image and read it. Check what a
  "set" or "pack" includes (one way or round trip, lift hours), how far ahead
  booking opens and closes, and whether the pack can be booked online.
- **Hotel**: prefer a hotel that is a pick-up stop of the ski bus, or a few
  minutes' walk from it. Confirm its name and address on its official site.
- **Rental**: SnowInfo has no rental data. Read the resort's rental page for
  board + boots, wear, multi-day plans and the reservation link.
- **Flights**: list the carriers that fly the route nonstop in that season,
  with flight numbers and times both ways. Use two sources and the carriers'
  sites, say where they disagree, and leave out a flight you cannot confirm.
- **Links**: open every link (`curl -s -o /dev/null -w "%{http_code}" -L <url>`).
  Fix anything that is 404 or goes to the wrong place. Many booking and airline
  sites answer 202, 403 or 429 to scripts: that does not mean the link is wrong.

**Availability**: room and seat availability needs a browser. Without one, say
plainly that availability is not confirmed, and tell the user to book a
free-cancellation rate first.

**Costs**: write each item as unit price × quantity in a JSON plan and let
`scripts/costs.mjs` do the arithmetic, so subtotals and totals add up:

```bash
node scripts/costs.mjs plan.json --lang zh-TW      # tables in Traditional Chinese
node scripts/costs.mjs plan.json --rate 0.205      # try another exchange rate
```

```json
{ "title": "Teine 4 days", "rate": 0.21, "currency": "NT$", "budget": 60000,
  "items": [
    { "cat": "Flight", "label": "TPE-CTS return", "home": 24000, "qty": 1, "src": "search 2026-12-07" },
    { "cat": "Bus+lift", "label": "Bigruns bus + 7-hour lift set", "yen": 11000, "qty": 4, "src": "sapporo-teine.com/snow/plan/bus-pack" },
    { "cat": "Hotel", "label": "Hotel near the bus stop", "yen": 13000, "qty": 6, "src": "search 2026-12-07" },
    { "cat": "Rental", "label": "Snowboard + boots, 2-day plan", "yen": 17400, "qty": 2, "src": "resort rental page" }
  ] }
```

`yen` prices are converted at `rate` (home currency per ¥1). `home` prices are
already in the traveller's currency. Put the exchange rate, its source and date
in the plan.

**PDF**: if the user wants a PDF, write the plan as HTML with print CSS (A4
page, a CJK font such as PingFang TC or Noto Sans TC, tables that do not split
a row), then print it with headless Chrome. Links stay clickable:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --no-pdf-header-footer --print-to-pdf=plan.pdf "file://$PWD/plan.html"
```

Open the PDF and look at the pages before you hand it over.
