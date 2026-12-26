// @vitest-environment node
// Integration test: every committed ski graph is one the route planner can use.
// Fails when a resort that has a graph stops passing the checks behind `npm run ski-graph`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MAX_LOOSE, MIN_RUNS, looseEnds, mainPart, readGraph, type SkiGraph } from '../src/data/skiGraph';

const dir = fileURLToPath(new URL('../public/data/graph/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const ways = (g: SkiGraph, kind: string) => new Set(g.edges.filter((e) => e.kind === kind).map((e) => e.way)).size;

describe('public/data/graph', () => {
  it('has a graph for at least 20 Hokkaido resorts, each with saved ski ways', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
    const noWays = files.filter((f) => !existsSync(fileURLToPath(new URL(`../data/ski-ways/${f}`, import.meta.url))));
    expect(noWays).toEqual([]);
  });

  it.each(files)('%s: hangs together and has few loose ends', (file) => {
    const graph = readGraph(JSON.parse(readFileSync(`${dir}${file}`, 'utf-8')));
    expect(graph).not.toBeNull();
    const g = graph!;
    expect(mainPart(g).edges).toHaveLength(g.edges.length);
    expect(g.nodes.every((n) => Number.isFinite(n[2]))).toBe(true);
    const runs = ways(g, 'run');
    const lifts = ways(g, 'lift');
    expect(runs).toBeGreaterThanOrEqual(MIN_RUNS * 0.9);
    expect(lifts).toBeGreaterThanOrEqual(1);
    const loose = looseEnds(g);
    expect(loose.liftTopsStuck).toBeLessThanOrEqual(lifts * MAX_LOOSE);
    expect(loose.runsStuck).toBeLessThanOrEqual(runs * MAX_LOOSE);
    expect(loose.runsUnreached).toBeLessThanOrEqual(runs * MAX_LOOSE);
  });
});
