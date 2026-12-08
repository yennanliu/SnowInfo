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

**Price and rooms for the trip's own dates.** A rate from a general search
("¥12,000–16,000 a night in Sapporo") is not a price for late January: city
hotels in peak season often cost two or three times that, and the cheap ones
sell out first. Read the price for the trip's dates and room type (twin for
two people) on a booking site, and check every night of the stay, not only the
first: a hotel that is full on one night cannot be the main pick. Give at least
one backup hotel that is free on every night, and say which nights the others
are full.

**Local taxes.** Add the accommodation tax (宿泊税) per person per night:
prefectures and cities set it (Hokkaido and several of its towns, Tokyo, Kyoto,
Kanazawa…), often in bands by room price, and it is usually paid at the hotel,
outside the booking site's price. Look up the current bands on the
municipality's site.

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

Write the headings in the user's language ("How sure is this" is 「可信度」 in
Traditional Chinese).

**Day by day, check the timetable for that day.** Buses and lifts often run
one timetable on weekdays and another on weekends and holidays, and night
skiing may be weekend-only. For every day give the weekday, which timetable
applies, the first bus up and the last bus down, and check the last bus down
leaves after the last lift you plan to ride. Ski buses that return in the
afternoon rule out night skiing that day: say so. If missing the last bus is
possible, give the fallback (taxi to the nearest station, with an estimated
fare marked as an estimate).

**Multi-day rental.** Say where the gear stays overnight (kept at the resort,
in a locker, or carried back to the hotel), where it is picked up and
returned, and that shop's opening hours on the return day.

**Payment.** Note anything that takes only cash or a transport IC card (many
local buses), or does not accept a rail pass.

## Before you hand a plan over

Check these yourself; each one has gone wrong in a real plan:

1. **Budget scope.** Ask, or state, whether the budget includes flights. If it
   does, compare the total *with* flights to the budget, and compare the high
   end of every range, not the low end. Never write "within budget" when only
   the low end is.
2. **Totals come from `scripts/costs.mjs`**, ranges included, not from mental
   arithmetic. Without a shell, use a calculator tool with the same rules
   (unit × qty ÷ split, both ends of each range, each row rounded once to the
   home currency, then added up), and say in the plan that the script was not
   run.
3. **Dates.** Work out each date's weekday with a tool, not from memory, and
   each booking deadline from the trip date.
4. **Every night of every hotel** you name is free, or the plan says it is not.
5. **Nothing dropped.** When you revise a plan, keep the items of the earlier
   version (taxes, cash, backup days) unless you say why they went.

## Updating a plan

When you write a new version of a plan, start with a short "What changed"
note: what changed, why (a hotel sold out, prices were higher than estimated)
and what it does to the total. Save it as a new file (`…_v2`, `…_v3`) so the
user can compare, and check the list above again: a change in one place (a
different hotel) often moves others (walk to the bus stop, the station for
night-skiing days, the tax band).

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

**Every hotel** in the comparison is checked on the main booking services,
not only one: its official site, Rakuten Travel, Jalan, Booking.com and Agoda
(Expedia and Trip.com when they list it). For each, give the price for the
room and the dates, whether every night is free, and the link with the dates
and guests in it. Find each hotel's own page on a site with a web search
(`booking.com/hotel/jp/<name>.html`, `agoda.com/<name>/hotel/<city>-jp.html`);
if there is none, link a search for its name instead
(`https://www.booking.com/searchresults.html?ss=<name>&checkin=…&checkout=…&group_adults=2&no_rooms=1`).
Never guess a page address. Many of these sites block scripts: where you
could not read a price, link the site and say so; never fill the gap with
another site's price. The hotel table shows the lowest price found and its
site; the hotel's row opens to the price on each site.

**Every bus** that needs booking gets its booking page wherever the plan
mentions it: the checklist, the day it is used, the transport section and the
table of websites. A reader should not have to scroll to find where to book.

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

**Availability**: check rooms for every night of the stay. Booking sites such
as Rakuten Travel show rooms and prices by date; where they need a browser and
you have none, say plainly that availability is not confirmed. Either way, tell
the user to book a free-cancellation rate first, and that a site showing
"full" does not always mean the hotel is full (try its own site).

**Costs**: write each item as unit price × quantity in a JSON plan and let
`scripts/costs.mjs` do the arithmetic, so subtotals and totals add up:

```bash
node scripts/costs.mjs plan.json --lang zh-TW      # tables in Traditional Chinese
node scripts/costs.mjs plan.json --rate 0.205      # try another exchange rate
```

```json
{ "title": "Teine 4 days", "rate": 0.21, "currency": "NT$", "budget": 60000,
  "items": [
    { "cat": "Flight", "label": "TPE-CTS return", "home": [10000, 21000], "qty": 1, "src": "search 2026-12-07" },
    { "cat": "Bus+lift", "label": "Bigruns bus + 7-hour lift set", "yen": 11000, "qty": 4, "src": "sapporo-teine.com/snow/plan/bus-pack" },
    { "cat": "Hotel", "label": "Twin room at the bus stop", "yen": [26600, 40000], "qty": 6, "split": 2, "src": "Rakuten Travel 2026-12-08" },
    { "cat": "Hotel", "label": "Accommodation tax", "yen": 400, "qty": 6, "src": "city and prefecture sites" },
    { "cat": "Rental", "label": "Snowboard + boots, 2-day plan", "yen": 17400, "qty": 2, "src": "resort rental page" }
  ] }
```

`yen` prices are converted at `rate` (home currency per ¥1). `home` prices are
already in the traveller's currency. A price can be a range, `[low, high]`;
the tables then show both ends and the budget line says what is left (or over)
at each. `split` shares an item between people, such as a twin room
(`"split": 2`), so the table stays per person. Put the exchange rate, its source and date
in the plan.

**HTML page**: when the user wants a page or a PDF, start from
`templates/trip-plan.html`. Copy it next to the plan, set `lang` to the user's
language, fill every `{{...}}` and delete the blocks you don't need. It gives:

- the answer first: verdict, four key figures, a budget bar per option and the
  pick next to the alternative;
- a booking checklist the user can tick (saved in their browser), a day-by-day
  list, the cost table, hotels, booking sites, maps, transport and "How sure is
  this", with a menu that follows the page;
- a hotel table the reader can sort by clicking a header (price, room size,
  walk to the bus, rating, nights free). A range sorts by its low end; give a
  cell `data-v` to sort by something else, and `data-v=""` when it is not known.
  Clicking a hotel opens the row below it: its walk map, how to get to the bus,
  the station and the airport, and the price on each booking site;
- maps drawn with `scripts/plan-maps.mjs` (OpenStreetMap, routed walks with
  their distance and minutes): one per hotel, for its row, and route maps
  (stops in town, the bus or train to the resort) for the "Route maps" section.
  Run it from a checkout with Playwright installed; it prints the walk times to
  quote. Keep the images next to the plan (`maps/`);
- a transport section that starts with one table of every leg of the trip
  (leg, how, time, fare, booking), then a card per bus or train with its
  timetable as a table (stops down, runs across, the last run in red);
- black as the main colour, red, orange and green only for status; a light /
  dark button; layouts for phones and for A4 print.

Keep its rules: one file with no web fonts or CDN, numbers from
`scripts/costs.mjs`, budget-bar positions worked out as the comment above the
bars says, and a "What changed" box for each new version.

**PDF**: print the HTML with headless Chrome (the template already has the A4
print CSS: a CJK font, rows that do not split, light colours). Links stay
clickable:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --no-pdf-header-footer --print-to-pdf=plan.pdf "file://$PWD/plan.html"
```

Open the PDF and look at the pages before you hand it over.

**Publishing a plan on the site**: only when the user asks for it, in this
repository. The site's "Trip plans" page (`#/plans`) lists the plans in
`public/data/plans.json`; only the HTML page is published, never the PDF.

1. Pick an id: resort and first day, such as `sapporo-teine-2027-01-28`. It
   stays the same across versions; a new version replaces the page.
2. Copy the HTML to `public/plans/<id>/index.html`, with its map images in
   the same relative folders. Add a link back to the list as the first link
   in the menu: `<a href="../../#/plans">← Trip plans</a>` (in the plan's
   language).
3. Add or update its entry in `public/data/plans.json`: `title` and `base` in
   `en` and `zhTW`, `resortIds`, `start`, `end`, `skiDays`, the trip's
   conditions (`sport`: `ski`, `snowboard` or `both`; `skiStart` and `skiEnd`,
   the first and last day on the slopes; `people`; `sharedRoom`, true when
   they share one room), the same as the page header says,
   `costPerPerson` (`low`, `high` and `budget` from the plan's cost table,
   `currency`, `withFlights`), `version`, `created` (first version),
   `updated` (this version), `checked` (when prices were checked), `status`
   (`draft`, `ready`, `booked` or `done`), `lang` and `path` (`plans/<id>/`).
4. Run `npm run validate-data`: it checks every entry and that each page exists.

A published plan is public: leave out names, booking numbers and anything else
personal.
