# Ask an AI assistant about ski trips (SnowInfo skill)

[繁體中文](llm-skills.zh-tw.md)

The **snowinfo-trip-planner** skill lets AI assistants answer ski-trip questions from SnowInfo's data. It works with Claude, Codex and Gemini. With it, an assistant can:

- find resorts by level, features, snow, price and distance;
- work out buses and day costs from where you stay;
- look up hotels with a live search;
- write a day-by-day plan;
- show, for each fact, how current and reliable it is.

On the website, **[AI planner](https://yennj12.js.org/SnowInfo/#/ai)** shows what the skill does. It has a live demo that runs the skill's helper on the site's data, the steps of an example session, setup steps for each assistant, and a download.

It is one folder in the open [Agent Skills](https://agentskills.io) format:

```
.agents/skills/snowinfo-trip-planner/
  SKILL.md               What the assistant does, step by step
  references/data.md     SnowInfo's files, fields and how accurate each is
  references/planning.md Choosing resorts, transport, hotels, costs, plan layout
  scripts/snowinfo.mjs   Helper that queries the live data (Node 18+, no install)
  scripts/costs.mjs      Adds up a trip's costs (unit price × quantity, yen → your currency)
  scripts/plan-maps.mjs  Draws a plan's maps: hotels, walks to the bus, routes (OpenStreetMap)
  templates/trip-plan.html  Page for a plan: checklist, days, costs, light/dark, PDF
```

## Use it

| Assistant | How |
| --- | --- |
| **Claude Code** | Open this repository: `.claude/skills/snowinfo-trip-planner` links to the skill. Elsewhere, copy the folder to `~/.claude/skills/`. |
| **Claude app (claude.ai, desktop)** | Download [snowinfo-trip-planner.zip](https://yennj12.js.org/SnowInfo/snowinfo-trip-planner.zip) (or run `npm run skill:zip`), then upload it under Settings → Capabilities → Skills. The app cannot run the helper, so Claude reads the JSON files from the website instead. |
| **Codex CLI** | Open this repository: Codex reads `.agents/skills/`. Elsewhere, copy the folder to `~/.agents/skills/`. Type `$snowinfo-trip-planner` or `/skills` to call it. |
| **Gemini CLI** | Open this repository: Gemini reads `.agents/skills/`. Elsewhere, copy the folder to `~/.gemini/skills/`, or run `gemini skills link .agents/skills/snowinfo-trip-planner`. Check with `/skills list`. |
| **Other chat apps** (ChatGPT, Gemini app) | Paste `SKILL.md` and the two `references` files as custom instructions, such as a GPT or a Gem, and turn on web browsing so the assistant can fetch the data. |

Then ask in plain language, for example:

- "We are 2 beginners and 1 good skier, staying in Sapporo 10–14 Feb 2027 without a car. Which resorts, and what will it cost?"
- "札幌出發、一日來回、預算一萬日圓以內、適合刻滑的雪場？"
- "Is Teine open now, and how sure is that?"
- "Plan 5 days in Niseko in late January for a family with kids; find hotels near the lifts."

## The helper

Run it yourself to see what the assistant sees (run with no arguments for all options):

```bash
cd .agents/skills/snowinfo-trip-planner
node scripts/snowinfo.mjs find --from sapporo --level firstTimer --feature night --sort cost
node scripts/snowinfo.mjs resort sapporo-teine --from sapporo --date 2027-02-10
node scripts/snowinfo.mjs audit sapporo-teine
node scripts/snowinfo.mjs audit --all
```

| Command | What it gives |
| --- | --- |
| `find` | Resorts matching level, features, distance, price and season, sorted by snow, fresh snow, distance, price, cost or size. Each row has today's status, snow now, straight-line distance, the cheapest bus from the base, the day pass and a day cost (pass + return bus). |
| `resort` | Everything about one resort. With `--date` it adds whether the date is in season and the typical snow for that week (10-season normals). |
| `audit` | A confidence rating for each fact (high, medium, low or missing), with the reason and the page to check. |
| `bases` | Places to measure from: Sapporo, New Chitose, Niseko, Furano, Asahikawa, Tokyo, Echigo-Yuzawa, Nagano, Hakuba, Sendai, Osaka… or any "lat,lon". |
| `transfers` | Airport and shinkansen fares from the operators' pages: New Chitose ↔ Sapporo, Tokyo ↔ Echigo-Yuzawa / Nagano / Karuizawa / Morioka / Yamagata, Nagano ↔ Hakuba, Narita and Haneda ↔ Tokyo. |

By default it reads the live site (`https://yennj12.js.org/SnowInfo/data/`). In this repository, `--data public/data` uses the local files instead; run `npm run data` first.

### Booking-ready plans and costs

Ask for a plan you can book from ("so I can just follow it and book") and the assistant writes a checklist: for each item the booking page (for every hotel and every bus that needs booking), what to pick (date, bus run and stop, ticket, rental plan), the price, the deadline and the cancellation fees, checked on the operators' own pages. `references/planning.md` ("Booking-ready plans") has the rules, including how to make a PDF. Plans written as a page start from `templates/trip-plan.html`: the answer and the budget first, a checklist you can tick, a day-by-day list, the costs, a hotel table you can sort by price, room size or walk to the bus (with a bar of sort buttons and "Open all" above it), where each hotel has a "Details" tag that opens its walk map and its price on the official site, Rakuten Travel, Jalan, Booking.com and Agoda, route maps, a transport section that starts with one table of every leg, a light / dark button, and layouts for phones and A4 print. Before handing a plan over, the assistant checks the budget with flights and the high end of every price, the weekdays and deadlines, that each hotel is free every night, and that a new version has not dropped anything ("Before you hand a plan over").

`scripts/costs.mjs` adds up the costs from a small JSON plan, unit price × quantity, with yen converted at your exchange rate. A price can be a range (`[low, high]`, such as a hotel rate that changes by night) and `split` shares an item such as a twin room, so the budget line says what is left at both the low and the high end:

```bash
node scripts/costs.mjs plan.json --lang zh-TW
node scripts/costs.mjs plan.json --rate 0.205
```

### Plans on the site

The site's [Trip plans](https://yennj12.js.org/SnowInfo/#/plans) page lists published plans with their dates, cost per person, version, when they were created and updated, and status (draft, ready to book, booked, trip done). Each plan is its own HTML page. To publish one, copy the plan to `public/plans/<id>/index.html` (with any map images next to it), add it to `public/data/plans.json` and run `npm run validate-data`. `references/planning.md` ("Publishing a plan on the site") has the steps. Only the HTML is published, not the PDF.

## What the skill does not know

SnowInfo has no hotel, flight, train or rental data. The assistant searches for those live and must give the source and the date. Some SnowInfo data is estimated and is labelled that way:

- **Status:** estimated, unless confirmed from official news.
- **Snow depth:** a weather-model estimate, not a measurement.
- **Bus and ticket prices:** only as current as the season they were read for.

The skill tells the assistant to end each plan with a "How sure is this" table. `references/data.md` explains all of this.

## Maintaining it

- The website's AI page imports the same helper (`src/components/SkillDemo.tsx`), so the demo always matches what assistants run. The build writes the download to `dist/snowinfo-trip-planner.zip` (`scripts/build-skill-zip.ts`).
- The helper follows the website's status rules. The test `scripts/snowinfo.test.mjs` compares the two and fails if they drift apart. It runs with `npm test`.
- When the data gains a field, add it to `references/data.md`, and to the helper if plans need it.

## Answer-quality evals

`evals/` checks how well an assistant answers with the skill. `evals/questions.json` holds 14 fixed questions, half in English and half in Traditional Chinese: a day trip from Sapporo, a budget, Niseko powder, a family trip, night skiing, what is open now, a two-resort comparison, the airport, a data audit, cheap small resorts, a five-day plan, a shinkansen weekend from Tokyo to Yuzawa, and Hakuba versus Nozawa Onsen.

`node evals/run.mjs` (or `npm run evals`) asks each one through Claude Code (`claude -p`) in this repository, saves the answers to `evals/results/`, and grades them. Use `--agent codex` for Codex CLI, `--only <id>,<id>` for a few questions, and `--grade <folder>` to regrade saved answers without asking again. It exits with an error when any answer fails. The **AI evals** workflow in GitHub Actions runs it by hand; it needs the `ANTHROPIC_API_KEY` secret.

The grading (`evals/grade.mjs`) uses fixed rules, not another model:

| Check | Passes when |
|---|---|
| language | The answer is in the language of the question. Japanese names are fine. |
| reliability | There is a "how sure is this" table, as the skill asks. |
| links | It links at least one SnowInfo resort page, and every linked resort exists. |
| resorts | It names at least one resort the question is about (for questions that name a place). |
| prices | Every lift ticket or bus price it states is in the data, or worked out from it: an adult day pass or fare times 2–6, or a pass plus one or two fares. Totals, budgets, hotels and rentals are not checked, nor are prices the answer itself marks as unsure ("not confirmed", or a Low row in its reliability table). |

`evals/grade.test.mjs` tests the grader on sample answers and runs with `npm test`.
