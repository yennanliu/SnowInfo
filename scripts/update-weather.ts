/**
 * Fetches current weather for every resort from Open-Meteo and saves it in the repo:
 * - public/data/conditions.json: the latest snapshot (also served with the site), with
 *   the weather at the base and summit lift stations from public/data/levels.json
 * - data/history/YYYY-MM.csv: one row per resort per day (Japan time)
 * - public/data/alerts.json: JMA blizzard, heavy-snow and storm warnings in force
 *   at each resort's municipality (src/data/alerts.ts)
 * Nothing is saved when the new weather fails the checks in src/data/weatherSanity.ts
 * (values out of range, snow gone at most resorts at once, one temperature everywhere).
 * Run by .github/workflows/update-weather.yml every 3 hours; `npm run weather` locally.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rowToResort, validateRows } from '../src/data/resortList';
import { historyRows, mergeHistory, snapshotJson } from '../src/data/snapshot';
import { todayInJapan } from '../src/data/status';
import { LEVELS_PATH, levelPoints, parseLevelsFile, type ResortLevels } from '../src/data/levels';
import { alertsJson, fetchJmaAlerts, jmaProblem } from '../src/data/alerts';
import { fetchConditions, fetchLevelConditions } from '../src/data/weather';
import { weatherProblems } from '../src/data/weatherSanity';
import type { Conditions, StatusOverride } from '../src/types';
import { errorDetail, fetchWithRetry } from './fetchRetry';
import { loadResortList } from './loadResortList';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const { header, rows } = loadResortList();
const errors = validateRows(rows, header);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const resorts = rows.map(rowToResort);
const overrides: Record<string, StatusOverride> = Object.fromEntries(
  (JSON.parse(readFileSync(path('public/data/status-overrides.json'), 'utf-8')) as StatusOverride[]).map((o) => [o.resortId, o]),
);

const now = new Date();
const conditions = await fetchConditions(resorts, { fetchFn: (u) => fetch(u), storage: null, now: () => now });
const missing = resorts.filter((r) => !conditions[r.id]).map((r) => r.id);
if (missing.length) {
  console.error(`No weather for: ${missing.join(', ')}`);
  process.exit(1);
}

// Base and summit: a failure here only costs the extra detail, never the run.
const levelsFile = parseLevelsFile(existsSync(path(LEVELS_PATH)) ? JSON.parse(readFileSync(path(LEVELS_PATH), 'utf-8')) : null);
const withLevels = resorts.flatMap((r) => {
  const levels: ResortLevels | null = levelPoints(r, levelsFile);
  return levels ? [{ id: r.id, levels }] : [];
});
try {
  const levels = await fetchLevelConditions(withLevels, { fetchFn: (u) => fetch(u), storage: null, now: () => now });
  for (const [id, l] of Object.entries(levels)) Object.assign(conditions[id]!, l);
} catch (e) {
  console.warn(`No base and summit weather this time: ${(e as Error).message}`);
}

// Nothing is saved when the new weather looks broken: the last good snapshot stays.
const conditionsPath = path('public/data/conditions.json');
let previous: Record<string, Conditions> | null = null;
try {
  previous = (JSON.parse(readFileSync(conditionsPath, 'utf-8')) as { conditions?: Record<string, Conditions> }).conditions ?? null;
} catch {
  // No earlier snapshot to compare with.
}
const problems = weatherProblems(conditions, previous);
if (problems.length) {
  console.error(`The new weather looks wrong, nothing saved (${problems.length} problems):\n${problems.slice(0, 30).join('\n')}`);
  process.exit(1);
}

const fetchedAt = now.toISOString();
writeFileSync(conditionsPath, snapshotJson(fetchedAt, conditions));

// Weather warnings: a JMA failure keeps the old file, which the site stops showing after 6 hours.
// A JMA problem never stops the weather from being saved, but it is reported to the
// workflow (alerts_problem), which fails the run after committing, so it gets noticed.
let alertsProblem: string | null;
try {
  const jma = await fetchJmaAlerts(resorts, async (url) => {
    const res = await fetchWithRetry(url, { tries: 2, timeoutMs: 20_000, backoffMs: 3_000 });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  });
  if (jma.unmatched.length) console.warn(`No JMA area for: ${jma.unmatched.join(', ')} (add them to JMA_AREA_PICKS)`);
  if (jma.failedOffices.length) console.warn(`No JMA warnings from offices: ${jma.failedOffices.join(', ')}`);
  alertsProblem = jmaProblem(jma, now);
  if (!alertsProblem) {
    writeFileSync(path('public/data/alerts.json'), alertsJson(fetchedAt, jma.alerts));
    console.log(`Weather warnings at ${Object.keys(jma.alerts).length} resorts (newest JMA report ${jma.newestReport ?? 'none'})`);
  }
} catch (e) {
  alertsProblem = `JMA failed: ${errorDetail(e)}`;
}
if (alertsProblem) {
  console.warn(`No JMA weather warnings this time: ${alertsProblem}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `alerts_problem=${alertsProblem.replace(/\n/g, ' ')}\n`);
}

const month = todayInJapan(now).slice(0, 7);
mkdirSync(path('data/history'), { recursive: true });
const historyFile = path(`data/history/${month}.csv`);
const existing = existsSync(historyFile) ? readFileSync(historyFile, 'utf-8') : '';
writeFileSync(historyFile, mergeHistory(existing, historyRows(resorts, conditions, overrides, now)));

console.log(`Saved weather for ${Object.keys(conditions).length} resorts (${fetchedAt}); history: data/history/${month}.csv`);
