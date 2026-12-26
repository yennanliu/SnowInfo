// @vitest-environment node
// Integration test: the committed data/ski-ways files are well formed and only
// cover Hokkaido, the one region with a route planner.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rowToResort } from '../src/data/resortList';
import { isSkiWay } from '../src/data/skiWays';
import { loadResortList } from './loadResortList';

const dir = fileURLToPath(new URL('../data/ski-ways/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const hokkaido = new Set(loadResortList().rows.map(rowToResort).filter((r) => r.region === 'hokkaido').map((r) => r.id));

describe('data/ski-ways', () => {
  it('has files for Hokkaido resorts only', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !hokkaido.has(f.replace(/\.json$/, '')))).toEqual([]);
  });

  it.each(files)('%s: every way is well formed, with one node id per point', (file) => {
    const { ways } = JSON.parse(readFileSync(`${dir}${file}`, 'utf-8')) as { ways: unknown[] };
    expect(ways.length).toBeGreaterThan(0);
    expect(ways.filter((w) => !isSkiWay(w))).toEqual([]);
  });
});
