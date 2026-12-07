/**
 * Fetches current weather for every resort from Open-Meteo and saves it in the repo:
 * - public/data/conditions.json: the latest snapshot (also served with the site), with
 *   the weather at the base and summit lift stations from public/data/levels.json
 * - data/history/YYYY-MM.csv: one row per resort per day (Japan time)
 * Run by .github/workflows/update-weather.yml every 3 hours; `npm run weather` locally.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rowToResort, validateRows } from '../src/data/resortList';
import { historyRows, mergeHistory, type Snapshot } from '../src/data/snapshot';
import { todayInJapan } from '../src/data/status';
import { LEVELS_PATH, levelPoints, parseLevelsFile, type ResortLevels } from '../src/data/levels';
import { fetchConditions, fetchLevelConditions } from '../src/data/weather';
import type { StatusOverride } from '../src/types';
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

// Sorted by id, one resort per line, so diffs stay readable.
const snapshot: Snapshot = { fetchedAt: now.toISOString(), source: 'open-meteo', conditions: {} };
const ids = Object.keys(conditions).sort();
const body = ids.map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(conditions[id])}`).join(',\n');
writeFileSync(
  path('public/data/conditions.json'),
  `{\n  "fetchedAt": ${JSON.stringify(snapshot.fetchedAt)},\n  "source": "open-meteo",\n  "conditions": {\n${body}\n  }\n}\n`,
);

const month = todayInJapan(now).slice(0, 7);
mkdirSync(path('data/history'), { recursive: true });
const historyFile = path(`data/history/${month}.csv`);
const existing = existsSync(historyFile) ? readFileSync(historyFile, 'utf-8') : '';
writeFileSync(historyFile, mergeHistory(existing, historyRows(resorts, conditions, overrides, now)));

console.log(`Saved weather for ${ids.length} resorts (${snapshot.fetchedAt}); history: data/history/${month}.csv`);
