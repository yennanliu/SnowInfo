// @vitest-environment node
// Integration test: on every committed ski graph the planner can link most lift
// stations. Not all: OpenStreetMap has gaps, and the page says so when there is no route.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { liftStations, planRoute } from '../src/data/route';
import { readGraph } from '../src/data/skiGraph';

const dir = fileURLToPath(new URL('../public/data/graph/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

/** The lowest share seen is 0.67 (a small hill whose two lifts no run links). */
const MIN_LINKED = 0.6;

describe('routes on public/data/graph', () => {
  it.each(files)('%s: most pairs of lift stations have a route, none of them absurd', (file) => {
    const graph = readGraph(JSON.parse(readFileSync(`${dir}${file}`, 'utf-8')))!;
    const nodes = [...new Set(liftStations(graph).map((s) => s.node))];
    let pairs = 0;
    let linked = 0;
    let longest = 0;
    for (const a of nodes) {
      for (const b of nodes) {
        if (a === b) continue;
        pairs++;
        const route = planRoute(graph, a, b);
        if (!route) continue;
        linked++;
        longest = Math.max(longest, route.minutes);
      }
    }
    expect(pairs).toBeGreaterThan(0);
    expect(linked / pairs).toBeGreaterThanOrEqual(MIN_LINKED);
    expect(longest).toBeLessThan(180);
  });
});
