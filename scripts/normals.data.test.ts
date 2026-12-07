// @vitest-environment node
// Integration test: every saved normals file must be well formed and belong to a listed resort.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fromNormalsFile, type NormalsFile } from '../src/data/normals';
import { loadResortList } from './loadResortList';

const DIR = fileURLToPath(new URL('../public/data/normals/', import.meta.url));
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')) : [];
const ids = new Set(loadResortList().rows.map((r) => r.id));

describe('public/data/normals', () => {
  it.each(files)('%s is valid and named after a listed resort', (f) => {
    const file = JSON.parse(readFileSync(DIR + f, 'utf-8')) as NormalsFile;
    expect(`${file.id}.json`).toBe(f);
    expect(ids.has(file.id)).toBe(true);
    const normals = fromNormalsFile(file, file.id, file.season);
    expect(normals).not.toBeNull();
    // Cumulative snowfall never falls, and the range holds the mean.
    const cum = normals!.cum;
    expect(cum.every((c, i) => i === 0 || c.mean >= cum[i - 1]!.mean)).toBe(true);
    expect(cum.every((c) => c.min <= c.mean && c.mean <= c.max)).toBe(true);
  });
});
