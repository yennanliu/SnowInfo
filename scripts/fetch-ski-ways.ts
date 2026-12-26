/**
 * Saves the runs, connections and lifts of each Hokkaido resort from OpenStreetMap
 * (via the Overpass API) to data/ski-ways/<id>.json, with OSM node ids and the tags
 * a route planner needs. Build-only: `npm run ski-graph` reads these files; the site
 * never loads them. Run with `npm run ski-ways` (all of Hokkaido) or
 * `npm run ski-ways -- <id> <id>…`. The other regions have no route planner.
 * Map data © OpenStreetMap contributors, ODbL.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { overpassError } from '../src/data/pistes';
import { rowToResort } from '../src/data/resortList';
import { parseWays, waysNear, waysQuery } from '../src/data/skiWays';
import { loadResortList } from './loadResortList';
import { overpass } from './overpass';

/** Same radius as `npm run pistes`, so the planner covers what the map draws. */
const RADIUS_M = 3000;
const OUT_DIR = fileURLToPath(new URL('../data/ski-ways/', import.meta.url));

const only = new Set(process.argv.slice(2));
const hokkaido = loadResortList().rows.map(rowToResort).filter((r) => r.region === 'hokkaido');
const resorts = hokkaido.filter((r) => !only.size || only.has(r.id));
if (!resorts.length) throw new Error('No Hokkaido resort with that id.');
mkdirSync(OUT_DIR, { recursive: true });

const answer = await overpass(waysQuery(resorts.map((r) => r.location), 0.05));
// A partial answer would delete ways that are still there: stop, keeping the saved files.
const problem = overpassError(answer);
if (problem) throw new Error(`${problem}. Nothing saved; try again later.`);
const all = parseWays(answer as Parameters<typeof parseWays>[0]);
console.log(`Overpass, Hokkaido: ${all.length} runs, connections and lifts`);

let saved = 0;
for (const r of resorts) {
  const ways = waysNear(all, r.location, RADIUS_M);
  const file = `${OUT_DIR}${r.id}.json`;
  if (ways.length) {
    writeFileSync(file, `${JSON.stringify({ ways })}\n`);
    saved++;
  } else if (existsSync(file)) {
    rmSync(file);
  }
}
console.log(`Saved ski ways for ${saved} of ${resorts.length} Hokkaido resorts.`);
