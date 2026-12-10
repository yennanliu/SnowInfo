import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateClosures } from '../src/data/alerts';
import { validatePlans } from '../src/data/plans';
import { validateRows } from '../src/data/resortList';
import { validateOverrides } from '../src/data/validateOverrides';
import { loadResortList, RESORT_LIST_PATH } from './loadResortList';

const OVERRIDES_PATH = fileURLToPath(new URL('../public/data/status-overrides.json', import.meta.url));
const CLOSURES_PATH = fileURLToPath(new URL('../public/data/closures.json', import.meta.url));
const PLANS_PATH = fileURLToPath(new URL('../public/data/plans.json', import.meta.url));
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));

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

let closures: unknown;
try {
  closures = JSON.parse(readFileSync(CLOSURES_PATH, 'utf-8'));
} catch (e) {
  errors.push(`closures.json: ${e instanceof Error ? e.message : String(e)}`);
}
if (closures !== undefined) {
  errors.push(...validateClosures(closures, new Set(rows.map((r) => r.id ?? ''))).map((e) => `closures.json ${e}`));
}

let plans: unknown;
try {
  plans = JSON.parse(readFileSync(PLANS_PATH, 'utf-8'));
} catch (e) {
  errors.push(`plans.json: ${e instanceof Error ? e.message : String(e)}`);
}
if (plans !== undefined) {
  const ids = new Set(rows.map((r) => r.id ?? ''));
  errors.push(...validatePlans(plans, ids, (p) => existsSync(`${PUBLIC_DIR}${p}index.html`)).map((e) => `plans.json ${e}`));
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`OK: ${rows.length} resorts in ${path}; ${(overrides as unknown[]).length} status overrides; ${(closures as unknown[]).length} closures; ${(plans as unknown[]).length} trip plans`);
