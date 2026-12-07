// @vitest-environment node
// Integration test: every committed details file must be valid and belong to a listed resort.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hasDetails, parseDetails } from '../src/data/details';
import { loadResortList } from './loadResortList';

const DIR = fileURLToPath(new URL('../public/data/details/', import.meta.url));
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
const ids = new Set(loadResortList().rows.map((r) => r.id));

describe('public/data/details', () => {
  it('has files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s is valid, named after its resort and not empty', (f) => {
    const { details, errors } = parseDetails(JSON.parse(readFileSync(DIR + f, 'utf-8')));
    expect(errors).toEqual([]);
    expect(`${details?.id}.json`).toBe(f);
    expect(ids.has(details!.id)).toBe(true);
    expect(hasDetails(details!)).toBe(true);
  });
});
