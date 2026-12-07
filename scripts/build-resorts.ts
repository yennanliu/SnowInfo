import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseDetails } from '../src/data/details';
import type { PisteData } from '../src/data/pistes';
import { resortProfile } from '../src/data/profile';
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
const resorts = rows.map(rowToResort).map((resort) => {
  const details = parseDetails(dataFile('details', resort.id)).details;
  const pistes = dataFile('pistes', resort.id) as PisteData | null;
  const profile = resortProfile(details, pistes, resort.stats?.longestRunKm);
  return profile ? { ...resort, profile } : resort;
});
mkdirSync(fileURLToPath(new URL('../public/data/', import.meta.url)), { recursive: true });
writeFileSync(OUT, JSON.stringify(resorts));
console.log(`Wrote ${resorts.length} resorts (${resorts.filter((r) => r.profile).length} with a level/feature profile) to public/data/resorts.json`);
