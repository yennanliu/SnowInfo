import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseDetails } from '../src/data/details';
import type { PisteData } from '../src/data/pistes';
import { resortProfile } from '../src/data/profile';
import { parseRecommended } from '../src/data/recommended';
import { rowToResort, validateRows } from '../src/data/resortList';
import { loadResortList } from './loadResortList';

const OUT = fileURLToPath(new URL('../public/data/resorts.json', import.meta.url));

const { header, rows } = loadResortList();
const errors = validateRows(rows, header);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const dataFile = (dir: string, id: string): unknown => {
  const path = fileURLToPath(new URL(`../public/data/${dir}/${id}.json`, import.meta.url));
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')) : null;
};
const routesFile = fileURLToPath(new URL('../public/data/routes.json', import.meta.url));
const recommended = existsSync(routesFile) ? parseRecommended(JSON.parse(readFileSync(routesFile, 'utf-8'))).routes : {};
const resorts = rows.map(rowToResort).map((resort) => {
  const details = parseDetails(dataFile('details', resort.id)).details;
  const pistes = dataFile('pistes', resort.id) as PisteData | null;
  const profile = resortProfile(details, pistes, resort.stats?.longestRunKm);
  // The route planner: resorts with a ski graph, and how many recommended routes each has.
  const hasRoutes = dataFile('graph', resort.id) !== null;
  const picks = hasRoutes ? recommended[resort.id]?.length ?? 0 : 0;
  return {
    ...resort,
    ...(profile ? { profile } : {}),
    ...(hasRoutes ? { hasRoutes: true as const } : {}),
    ...(picks ? { recommendedRoutes: picks } : {}),
  };
});
mkdirSync(fileURLToPath(new URL('../public/data/', import.meta.url)), { recursive: true });
writeFileSync(OUT, JSON.stringify(resorts));
console.log(`Wrote ${resorts.length} resorts (${resorts.filter((r) => r.profile).length} with a level/feature profile, ${resorts.filter((r) => r.hasRoutes).length} with a route planner) to public/data/resorts.json`);
