/**
 * Saves each resort's ski runs and lifts from OpenStreetMap (via the Overpass API)
 * to public/data/pistes/<id>.json. The resort page draws them on its map.
 * Run with `npm run pistes` (all resorts) or `npm run pistes -- <id> <id>…`.
 * Makes one Overpass query per region (a box around its resorts), then splits it per resort.
 * Map data © OpenStreetMap contributors, ODbL.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { areaQuery, near, overpassError, parseOverpass } from '../src/data/pistes';
import { rowToResort } from '../src/data/resortList';
import { loadResortList } from './loadResortList';
import { overpass } from './overpass';

const RADIUS_M = 3000;
const OUT_DIR = fileURLToPath(new URL('../public/data/pistes/', import.meta.url));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const only = new Set(process.argv.slice(2));
const resorts = loadResortList().rows.map(rowToResort).filter((r) => !only.size || only.has(r.id));
mkdirSync(OUT_DIR, { recursive: true });

// One query per region, for a box around its resorts (lighter on Overpass than one
// per resort, and far smaller than one box for all of Japan); then each resort keeps
// what lies within RADIUS_M of it.
const byRegion = new Map<string, typeof resorts>();
for (const r of resorts) byRegion.set(r.region, [...(byRegion.get(r.region) ?? []), r]);

let saved = 0;
for (const [region, group] of byRegion) {
  const answer = await overpass(areaQuery(group.map((r) => r.location), 0.05));
  // A partial answer would delete runs that are still there: stop, keeping the saved files.
  const problem = overpassError(answer);
  if (problem) throw new Error(`${region}: ${problem}. Nothing saved for this region; try again later.`);
  const all = parseOverpass(answer as Parameters<typeof parseOverpass>[0]);
  console.log(`Overpass, ${region}: ${all.runs.length} runs, ${all.lifts.length} lifts`);
  saved += save(group, all);
  if (byRegion.size > 1) await sleep(5_000);
}
console.log(`Saved runs and lifts for ${saved} of ${resorts.length} resorts.`);

function save(group: typeof resorts, all: ReturnType<typeof parseOverpass>): number {
  let n = 0;
  for (const r of group) {
    const data = near(all, r.location, RADIUS_M);
    const file = `${OUT_DIR}${r.id}.json`;
    if (data.runs.length + data.lifts.length > 0) {
      writeFileSync(file, `${JSON.stringify(data)}\n`);
      n++;
    } else if (existsSync(file)) {
      rmSync(file);
    }
  }
  return n;
}
