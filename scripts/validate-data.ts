import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateRows } from '../src/data/resortList';
import { validateOverrides } from '../src/data/validateOverrides';
import { loadResortList, RESORT_LIST_PATH } from './loadResortList';

const OVERRIDES_PATH = fileURLToPath(new URL('../public/data/status-overrides.json', import.meta.url));

const path = process.argv[2] ?? RESORT_LIST_PATH;
const { header, rows } = loadResortList(path);
const errors = validateRows(rows, header);

let overrides: unknown;
try {
  overrides = JSON.parse(readFileSync(OVERRIDES_PATH, 'utf-8'));
} catch (e) {
  errors.push(`status-overrides.json: ${e instanceof Error ? e.message : String(e)}`);
}
if (overrides !== undefined) {
  const ids = new Set(rows.map((r) => r.id ?? ''));
  errors.push(...validateOverrides(overrides, ids).map((e) => `status-overrides.json ${e}`));
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`OK: ${rows.length} resorts in ${path}; ${(overrides as unknown[]).length} status overrides`);
