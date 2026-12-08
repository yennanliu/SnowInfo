/**
 * Saves each resort's base and summit point (lowest and highest lift end) in
 * public/data/levels.json, with heights from the Open-Meteo elevation model,
 * for the weather job to fetch weather at both. Rerun after `npm run pistes`.
 *
 *   npm run levels
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ELEVATION_BATCH, elevationUrl, endpoints, LEVELS_PATH, pickLevels, type LevelsFile } from '../src/data/levels';
import type { LatLon, PisteData } from '../src/data/pistes';
import { rowToResort } from '../src/data/resortList';
import { chunk } from '../src/data/weather';
import { loadResortList } from './loadResortList';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function heights(points: LatLon[]): Promise<number[]> {
  const out: number[] = [];
  for (const group of chunk(points, ELEVATION_BATCH)) {
    let res = await fetch(elevationUrl(group));
    // Rate limited (about 300 resorts make many calls): back off and retry.
    for (let attempt = 1; res.status === 429 && attempt <= 6; attempt++) {
      await sleep(attempt * 20_000);
      res = await fetch(elevationUrl(group));
    }
    if (!res.ok) throw new Error(`Open-Meteo elevation request failed (HTTP ${res.status})`);
    out.push(...((await res.json()) as { elevation: (number | null)[] }).elevation.map((h) => h ?? Number.NaN));
    await sleep(500);
  }
  return out;
}

const resorts = loadResortList().rows.map(rowToResort);
const file: LevelsFile = { source: 'open-meteo-elevation', generatedAt: new Date().toISOString(), resorts: {} };
const skipped: string[] = [];
for (const r of resorts) {
  const pisteFile = path(`public/data/pistes/${r.id}.json`);
  if (!existsSync(pisteFile)) {
    skipped.push(`${r.id} (no map data)`);
    continue;
  }
  const { from, points } = endpoints(JSON.parse(readFileSync(pisteFile, 'utf-8')) as PisteData);
  const levels = points.length ? pickLevels(points, await heights(points)) : null;
  if (levels) file.resorts[r.id] = { from, ...levels };
  else skipped.push(`${r.id} (${points.length ? 'too little vertical' : 'no lifts or runs'})`);
}

const ids = Object.keys(file.resorts).sort();
const body = ids.map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(file.resorts[id])}`).join(',\n');
writeFileSync(
  path(LEVELS_PATH),
  `{\n  "source": "open-meteo-elevation",\n  "generatedAt": ${JSON.stringify(file.generatedAt)},\n  "resorts": {\n${body}\n  }\n}\n`,
);
console.log(`Saved base and summit points for ${ids.length} resorts. Skipped: ${skipped.join(', ') || 'none'}`);
