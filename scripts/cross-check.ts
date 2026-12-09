/**
 * Cross-source data check: compares our data with independent sources and
 * prints a Markdown report (see scripts/crossCheck/*):
 * - weather:  Open-Meteo snow depth and temperature vs JMA AMeDAS stations
 * - resort:   official lat/lon and elevations vs OpenStreetMap runs and lifts,
 *             Open-Meteo's and GSI's terrain models
 * - tickets:  saved prices vs the official ticket page today, read by an LLM
 *             (Gemini or OpenAI, from GEMINI_API_KEY / OPENAI_API_KEY) when
 *             the numbers alone don't settle it
 *
 *   npm run cross-check                          # everything
 *   npm run cross-check -- --only resort,weather # some checks
 *   npm run cross-check -- --offline             # no network: location only (CI on pull requests)
 *   npm run cross-check -- --ids furano,kiroro --report out.md --json out.json --strict --llm-max 20
 *
 * --strict exits 1 when there is an error-level finding.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseDetails } from '../src/data/details';
import { LEVELS_PATH, parseLevelsFile } from '../src/data/levels';
import type { PisteData } from '../src/data/pistes';
import { rowToResort } from '../src/data/resortList';
import type { Snapshot } from '../src/data/snapshot';
import { formatReport, merge, type CheckResult } from './crossCheck/findings';
import { compareResorts, gsiUrl, parseGsi, type ResortInput } from './crossCheck/resort';
import { compareTickets, pageText, type TicketInput } from './crossCheck/tickets';
import { AMEDAS_TABLE, amedasMapUrl, compareWeather, parseObservations, parseStations, snapshotKey } from './crossCheck/weather';
import { llmFromEnv } from './llm';
import { loadResortList } from './loadResortList';
import { mapPool } from './trailMaps';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const offline = process.argv.includes('--offline');
const only = new Set((arg('--only') ?? 'resort,tickets,weather').split(','));
const ids = arg('--ids')?.split(',');
const llmMax = Number(arg('--llm-max') ?? 40);
const log = (m: string) => console.error(m);

const resorts = loadResortList().rows.map(rowToResort).filter((r) => !ids || ids.includes(r.id));
const readJson = (p: string): unknown => (existsSync(path(p)) ? JSON.parse(readFileSync(path(p), 'utf-8')) : null);

async function getJson<T>(url: string, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'SnowInfo data check' } });
      if (res.ok) return (await res.json()) as T;
      last = new Error(`HTTP ${res.status} for ${url}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
  }
  throw last;
}

// GSI heights, each point once per run.
const gsiCache = new Map<string, Promise<number | null>>();
const gsi = (lat: number, lon: number) => {
  const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  if (!gsiCache.has(key)) gsiCache.set(key, getJson<{ elevation?: number | string }>(gsiUrl(lat, lon)).then(parseGsi, () => null));
  return gsiCache.get(key)!;
};

const results: CheckResult[] = [];
const sources: string[] = [];

if (only.has('resort')) {
  log('Resort data...');
  const levels = parseLevelsFile(readJson(LEVELS_PATH));
  const inputs: ResortInput[] = await mapPool(resorts, 8, async (r) => {
    const l = levels.resorts[r.id] ?? null;
    const input: ResortInput = {
      id: r.id, lat: r.location.lat, lon: r.location.lon, baseM: r.elevation?.base, topM: r.elevation?.top,
      pistes: readJson(`public/data/pistes/${r.id}.json`) as PisteData | null, levels: l,
    };
    if (!offline) {
      const [base, summit, point] = await Promise.all([
        l ? gsi(l.base.lat, l.base.lon) : null, l ? gsi(l.summit.lat, l.summit.lon) : null, l ? null : gsi(r.location.lat, r.location.lon),
      ]);
      input.gsi = { base, summit, point };
    }
    return input;
  });
  results.push(compareResorts(inputs));
  sources.push('Resort: data/resort-list.csv (official sites) vs OpenStreetMap runs and lifts (public/data/pistes)' +
    (offline ? '' : ', Open-Meteo 90 m terrain (public/data/levels.json) and GSI 標高API (5-10 m terrain)'));
}

if (only.has('weather') && !offline) {
  log('Weather...');
  const snap = readJson('public/data/conditions.json') as Snapshot;
  const key = snapshotKey(snap.fetchedAt);
  const [table, map] = await Promise.all([getJson<Parameters<typeof parseStations>[0]>(AMEDAS_TABLE), getJson<Parameters<typeof parseObservations>[0]>(amedasMapUrl(key))]);
  const levels = parseLevelsFile(readJson(LEVELS_PATH));
  const inputs = await mapPool(resorts.filter((r) => snap.conditions[r.id]), 8, async (r) => {
    // The model's value stands for the resort's own point; its height is GSI's there (or the lowest lift station's).
    const altM = (await gsi(r.location.lat, r.location.lon)) ?? levels.resorts[r.id]?.base.m ?? r.elevation?.base ?? 0;
    return { id: r.id, lat: r.location.lat, lon: r.location.lon, altM, conditions: snap.conditions[r.id]! };
  });
  results.push(compareWeather(inputs, parseStations(table), parseObservations(map)));
  sources.push(`Weather: Open-Meteo (public/data/conditions.json, fetched ${snap.fetchedAt}) vs JMA AMeDAS observations at ${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)} ${key.slice(8, 10)}:${key.slice(10, 12)} JST`);
}

if (only.has('tickets') && !offline) {
  log('Tickets...');
  const llm = llmFromEnv();
  const withTickets = resorts.flatMap((r) => {
    const d = parseDetails(readJson(`public/data/details/${r.id}.json`)).details;
    return d?.tickets ? [{ id: r.id, tickets: d.tickets }] : [];
  });
  // Several resorts share one ticket page: fetch each once.
  const pages = new Map<string, TicketInput['page']>();
  await mapPool([...new Set(withTickets.map((t) => t.tickets.source))], 6, async (url) => {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; SnowInfo data check)' } });
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok) pages.set(url, { error: `HTTP ${res.status}` });
      else if (!type.includes('html')) pages.set(url, { error: `not a web page (${type.split(';')[0]})` });
      else pages.set(url, { text: pageText(await res.text()) });
    } catch (e) {
      pages.set(url, { error: (e as Error).message });
    }
  });
  results.push(await compareTickets(withTickets.map((t) => ({ ...t, page: pages.get(t.tickets.source)! })), llm, llmMax));
  sources.push(`Tickets: public/data/details (read from official sites) vs the same official pages today${llm ? `, read by ${llm.name} where the numbers differ (at most ${llmMax} pages)` : ' (no LLM key set: differences are listed unread)'}`);
}

const result = merge(...results);
const report = formatReport(result, { generatedAt: new Date().toISOString(), sources });
console.log(report);
const reportFile = arg('--report');
if (reportFile) writeFileSync(reportFile, report + '\n');
const jsonFile = arg('--json');
if (jsonFile) writeFileSync(jsonFile, JSON.stringify(result, null, 1) + '\n');
if (process.argv.includes('--strict') && result.findings.some((f) => f.level === 'error')) process.exit(1);
