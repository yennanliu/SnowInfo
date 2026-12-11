/**
 * Decides when the data workflows run. GitHub runs scheduled workflows late or
 * not at all when it is busy (in December 2026 the 3-hourly weather schedule ran
 * about twice a day), so the workflows are scheduled more often than needed and
 * ask this module whether there is work to do:
 *
 *   node scripts/syncPlan.ts weather-due public/data/conditions.json
 *     -> due=true when the saved weather is older than WEATHER_MIN_GAP_MS
 *   node scripts/syncPlan.ts cross-check <last weather check> <last tickets check>
 *     -> only=<checks due>: resort and weather once a Japan day, tickets once a
 *        week from Wednesday (Japan time). Times are ISO strings, or '' for never.
 *
 * Output is key=value lines for $GITHUB_OUTPUT. No imports beyond Node's, so the
 * workflows run it with plain `node` (type stripping) before `npm ci`.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * The shortest time between two weather fetches: just under the 3 hours the
 * site's snapshot is meant to be refreshed in, and at most about 8 runs a day,
 * which keeps the Open-Meteo calls under the free tier's 10,000 a day.
 */
export const WEATHER_MIN_GAP_MS = 165 * 60 * 1000;

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEDNESDAY = 3;

const parse = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

/** Whether the weather saved at `fetchedAt` is old enough to fetch again. */
export function weatherDue(fetchedAt: string | null, now: Date): boolean {
  const t = parse(fetchedAt);
  if (t === null || t > now.getTime()) return true;
  return now.getTime() - t >= WEATHER_MIN_GAP_MS;
}

/** Midnight (Japan time) of the Japan day `now` is in. */
export function startOfJapanDay(now: Date): Date {
  const local = now.getTime() + JST_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - JST_OFFSET_MS);
}

/** Midnight (Japan time) of the latest Wednesday, today included. */
export function startOfJapanWednesday(now: Date): Date {
  const day = startOfJapanDay(now);
  const weekday = new Date(day.getTime() + JST_OFFSET_MS).getUTCDay();
  return new Date(day.getTime() - ((weekday - WEDNESDAY + 7) % 7) * DAY_MS);
}

/**
 * The cross-checks due now, comma-separated for `cross-check --only`: resort
 * and weather when they haven't run this Japan day, tickets (which cost LLM
 * calls) when they haven't run since this week's Wednesday.
 */
export function crossCheckChecks(o: { now: Date; lastWeather: string | null; lastTickets: string | null }): string {
  const checks: string[] = [];
  const weather = parse(o.lastWeather);
  if (weather === null || weather < startOfJapanDay(o.now).getTime()) checks.push('resort', 'weather');
  const tickets = parse(o.lastTickets);
  if (tickets === null || tickets < startOfJapanWednesday(o.now).getTime()) checks.push('tickets');
  return checks.sort().join(',');
}

function main(args: string[]): void {
  const now = new Date();
  const [command, a, b] = args;
  if (command === 'weather-due' && a) {
    let fetchedAt: string | null = null;
    try {
      fetchedAt = (JSON.parse(readFileSync(a, 'utf-8')) as { fetchedAt?: string }).fetchedAt ?? null;
    } catch {
      // No file or a broken one: fetch.
    }
    console.log(`due=${weatherDue(fetchedAt, now)}`);
    console.error(`Saved weather from ${fetchedAt ?? 'never'}; now ${now.toISOString()}`);
  } else if (command === 'cross-check') {
    const only = crossCheckChecks({ now, lastWeather: a || null, lastTickets: b || null });
    console.log(`only=${only}`);
    console.error(`Last weather check ${a || 'never'}, last tickets check ${b || 'never'}: ${only || 'nothing'} due`);
  } else {
    console.error('Usage: syncPlan.ts weather-due <conditions.json> | cross-check <last weather> <last tickets>');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
