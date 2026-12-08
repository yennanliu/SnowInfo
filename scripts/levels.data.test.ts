// @vitest-environment node
// Integration test: the saved base and summit points are well formed and near their resort.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEVELS_PATH, MIN_VERTICAL_M, parseLevelsFile } from '../src/data/levels';
import { rowToResort } from '../src/data/resortList';
import { loadResortList } from './loadResortList';

const raw = JSON.parse(readFileSync(fileURLToPath(new URL(`../${LEVELS_PATH}`, import.meta.url)), 'utf-8')) as { resorts: object };
const file = parseLevelsFile(raw);
const resorts = new Map(loadResortList().rows.map(rowToResort).map((r) => [r.id, r]));

describe(LEVELS_PATH, () => {
  it('has no malformed entries', () => {
    expect(Object.keys(file.resorts)).toEqual(Object.keys(raw.resorts));
    expect(Object.keys(file.resorts).length).toBeGreaterThan(50);
  });

  it.each(Object.entries(file.resorts))('%s: a listed resort, summit above base, within 6 km', (id, l) => {
    const r = resorts.get(id);
    expect(r).toBeDefined();
    expect(l.summit.m - l.base.m).toBeGreaterThanOrEqual(MIN_VERTICAL_M);
    for (const p of [l.base, l.summit]) {
      const km = Math.hypot((p.lat - r!.location.lat) * 111, (p.lon - r!.location.lon) * 111 * Math.cos((p.lat * Math.PI) / 180));
      expect(km).toBeLessThan(6);
    }
  });
});
