import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rowToResort, validateRows } from '../src/data/resortList';
import { loadResortList } from './loadResortList';

const OUT = fileURLToPath(new URL('../public/data/resorts.json', import.meta.url));

const { header, rows } = loadResortList();
const errors = validateRows(rows, header);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const resorts = rows.map(rowToResort);
mkdirSync(fileURLToPath(new URL('../public/data/', import.meta.url)), { recursive: true });
writeFileSync(OUT, JSON.stringify(resorts));
console.log(`Wrote ${resorts.length} resorts to public/data/resorts.json`);
