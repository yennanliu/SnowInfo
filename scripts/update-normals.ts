/**
 * Saves 10-season weather normals per resort in public/data/normals/<id>.json,
 * from the Open-Meteo historical weather API (ERA5), so resort pages don't fetch them.
 *
 * Ten seasons are 10 requests per resort, which Open-Meteo counts as about 170
 * calls (one per 2 weeks of data), so a run fills at most --max resorts (default
 * 25), pausing between requests, and stops cleanly on a rate limit; the next run
 * carries on. Each request has a timeout and is retried on network and server
 * errors. After 3 resorts in a row fail the run stops, since the API is then
 * unreachable rather than one resort broken. The run exits with an error when it
 * had resorts to do but saved none, so a broken job shows up as a failed run.
 * Requests go over IPv4 with a 30 s connect timeout (NORMALS_IP_FAMILY=0 for
 * either family, 6 for IPv6): from GitHub Actions, Node's fetch timed out
 * connecting to the archive host. Files are for one season and are redone when
 * the next season starts.
 *
 *   npm run normals                      # next 25 resorts that need it
 *   npm run normals -- --max 5 furano    # just these
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { todayInJapan } from '../src/data/status';
import { resortsToUpdate, seasonRanges, toNormalsFile, type NormalsFile } from '../src/data/normals';
import { computeNormals, historyUrl, seasonStartYear, type HistoryResponse } from '../src/data/outlook';
import { rowToResort } from '../src/data/resortList';
import { errorDetail, fetchWithRetry } from './fetchRetry';
import { loadResortList } from './loadResortList';
import { nodeFetch } from './nodeFetch';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const DIR = path('public/data/normals/');
const DETAILS = path('public/data/details/');

const args = process.argv.slice(2);
const flag = (name: string, fallback: number) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args.splice(i, 2)[1]) : fallback;
};
const max = flag('max', 25);
const pauseMs = flag('pause', 4000);
const only = new Set(args);
const family = Number(process.env.NORMALS_IP_FAMILY ?? 4);
if (![0, 4, 6].includes(family)) throw new Error(`NORMALS_IP_FAMILY must be 0, 4 or 6, not ${process.env.NORMALS_IP_FAMILY}`);
const fetchFn = nodeFetch({ family: family as 0 | 4 | 6, connectTimeoutMs: 30_000 });

const resorts = loadResortList().rows.map(rowToResort).filter((r) => !only.size || only.has(r.id));
const season = seasonStartYear(todayInJapan(new Date()));
mkdirSync(DIR, { recursive: true });
const existing = new Map(
  readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => {
    const file = JSON.parse(readFileSync(DIR + f, 'utf-8')) as NormalsFile;
    return [file.id, file.season] as const;
  }),
);
const preferred = new Set(existsSync(DETAILS) ? readdirSync(DETAILS).map((f) => f.replace(/\.json$/, '')) : []);
const todo = resortsToUpdate(resorts.map((r) => r.id), only.size ? new Map() : existing, season, preferred, max);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class RateLimited extends Error {}

async function history(lat: number, lon: number): Promise<HistoryResponse> {
  const merged: HistoryResponse = { daily: { time: [], snowfall_sum: [], temperature_2m_max: [], temperature_2m_min: [] } };
  for (const [from, to] of seasonRanges(season)) {
    const res = await fetchWithRetry(historyUrl({ lat, lon }, from, to), { fetchFn, log: (m) => console.warn(`  ${from}..${to}: ${m}`) });
    if (res.status === 429) throw new RateLimited(await res.text());
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${from}..${to}`);
    const d = ((await res.json()) as HistoryResponse).daily;
    for (const k of ['time', 'snowfall_sum', 'temperature_2m_max', 'temperature_2m_min'] as const) {
      (merged.daily[k] as unknown[]).push(...d[k]);
    }
    await sleep(pauseMs);
  }
  return merged;
}

const MAX_FAILS_IN_A_ROW = 3;
const savedIds: string[] = [];
let failsInARow = 0;
for (const id of todo) {
  const r = resorts.find((x) => x.id === id)!;
  try {
    const normals = computeNormals(await history(r.location.lat, r.location.lon), season);
    if (!normals) {
      console.warn(`${id}: no complete season, skipped`);
      continue;
    }
    const file = toNormalsFile(id, season, normals, new Date().toISOString());
    writeFileSync(`${DIR}${id}.json`, `${JSON.stringify(file)}\n`);
    savedIds.push(id);
    failsInARow = 0;
    console.log(`${id}: ${normals.seasons} seasons`);
  } catch (e) {
    if (e instanceof RateLimited) {
      console.warn(`Open-Meteo rate limit reached; stopping. ${e.message.slice(0, 200)}`);
      break;
    }
    console.warn(`${id}: ${errorDetail(e)}`);
    if (++failsInARow >= MAX_FAILS_IN_A_ROW) {
      console.warn(`${MAX_FAILS_IN_A_ROW} resorts in a row failed; stopping.`);
      break;
    }
  }
}
const left = resortsToUpdate(resorts.map((r) => r.id), new Map([...existing, ...savedIds.map((id) => [id, season] as const)]), season, preferred, Infinity).length;
console.log(`Saved normals for ${savedIds.length} resorts (season ${season}-${String((season + 1) % 100).padStart(2, '0')}); ${left} still to do.`);
if (todo.length && !savedIds.length) {
  console.error(`Saved nothing out of ${todo.length} resorts to do; see the errors above.`);
  process.exitCode = 1;
}
