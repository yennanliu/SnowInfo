// @vitest-environment node
// Integration test: the committed weather snapshot and piste files pass the checks
// the site runs when it loads them, so the browser never silently drops saved data.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readConditionsById } from '../src/data/conditionsShape';
import { loadPistes } from '../src/data/pistes';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

describe('public/data/conditions.json', () => {
  it('has well-formed conditions for every resort it lists', () => {
    const raw = JSON.parse(readFileSync(path('public/data/conditions.json'), 'utf-8')) as { conditions: object };
    expect(Object.keys(readConditionsById(raw.conditions) ?? {})).toEqual(Object.keys(raw.conditions));
  });
});

describe('public/data/pistes', () => {
  const files = readdirSync(path('public/data/pistes')).filter((f) => f.endsWith('.json'));

  it.each(files)('%s: every run and lift is well formed', async (file) => {
    const text = readFileSync(path(`public/data/pistes/${file}`), 'utf-8');
    const raw = JSON.parse(text) as { runs: unknown[]; lifts: unknown[] };
    const loaded = await loadPistes(file.replace(/\.json$/, ''), async () => new Response(text));
    expect(loaded?.runs).toHaveLength(raw.runs.length);
    expect(loaded?.lifts).toHaveLength(raw.lifts.length);
  });
});
