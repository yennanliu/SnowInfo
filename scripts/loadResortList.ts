import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../src/data/csv';

export const RESORT_LIST_PATH = fileURLToPath(new URL('../data/resort-list.csv', import.meta.url));

export function loadResortList(path = RESORT_LIST_PATH) {
  const text = readFileSync(path, 'utf-8');
  const header = (text.split(/\r?\n/, 1)[0] ?? '').split(',');
  return { header, rows: parseCsv(text) };
}
