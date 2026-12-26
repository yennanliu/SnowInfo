import type { LatLon } from './pistes';
import { buildGraph, checkGraph, exits, loadGraph, looseEnds, mainPart, readGraph, type GraphEdge, type SkiGraph } from './skiGraph';
import type { SkiWay } from './skiWays';

// A slope that climbs to the north: 0.001° of latitude (about 111 m on the ground) is 100 m higher.
const height = (p: LatLon) => Math.round((p[0] - 43) * 100_000);
const run = (id: number, nodes: number[], line: LatLon[], more: Partial<SkiWay> = {}): SkiWay => ({ id, kind: 'run', difficulty: 'easy', nodes, line, ...more });
const lift = (id: number, nodes: number[], line: LatLon[], more: Partial<SkiWay> = {}): SkiWay => ({ id, kind: 'lift', liftType: 'chair_lift', nodes, line, ...more });

const BASE: LatLon = [43, 142];
const TOP: LatLon = [43.01, 142];
const MID: LatLon = [43.005, 142.001];
/** About 24 m east of the base. */
const BESIDE_BASE: LatLon = [43, 142.0003];

const describeEdge = (g: SkiGraph, e: GraphEdge) => `${e.kind} ${g.nodes[e.from]![2]}→${g.nodes[e.to]![2]}${e.twoWay ? ' both' : ''}`;
const edgesOf = (g: SkiGraph) => g.edges.map((e) => describeEdge(g, e)).sort();

describe('buildGraph', () => {
  it('cuts runs at shared nodes and points every edge the way you travel, however it was drawn', () => {
    const g = buildGraph([
      lift(1, [2, 1], [TOP, BASE]), // drawn top to bottom
      run(2, [1, 3, 2], [BASE, MID, TOP], { name: 'A' }), // drawn uphill
      run(3, [3, 5], [MID, [43.002, 142.01]]),
    ], height);
    expect(edgesOf(g)).toEqual(['lift 0→1000', 'run 1000→500', 'run 500→0', 'run 500→200']);
    const piece = g.edges.find((e) => e.kind === 'run' && e.dropM === 500 && g.nodes[e.to]![2] === 0);
    expect(piece).toMatchObject({ way: 2, name: 'A', difficulty: 'easy', line: [MID, BASE] });
    expect(piece!.lengthM).toBeGreaterThan(550);
  });

  it('estimates time from length and speed, or uses the lift\'s mapped ride time', () => {
    const g = buildGraph([lift(1, [1, 2], [BASE, TOP]), lift(2, [1, 2], [BASE, TOP], { durationMin: 4 })], height);
    const [a, b] = g.edges;
    expect(a).toMatchObject({ liftType: 'chair_lift', lengthM: 1112, dropM: -1000, minutes: 8.1 }); // 1112 m at 2.3 m/s
    expect(b!.minutes).toBe(4);
  });

  it('joins a dead-end run to a lift base a short walk away', () => {
    const g = buildGraph([lift(1, [1, 2], [BASE, TOP]), run(2, [2, 4], [TOP, BESIDE_BASE])], height);
    expect(edgesOf(g)).toEqual(['lift 0→1000', 'run 1000→0', 'walk 0→0 both']);
    expect(g.edges.find((e) => e.kind === 'walk')).toMatchObject({ lengthM: 24, minutes: 0.4 });
  });

  it('joins a lift top to the middle of a run beside it, adding a point to the run', () => {
    // The run passes 24 m east of the lift top, between two of its points.
    const g = buildGraph([lift(1, [1, 2], [BASE, TOP]), run(2, [6, 7], [[43.012, 142.0003], [43.008, 142.0003]])], height);
    expect(edgesOf(g)).toEqual(['lift 0→1000', 'run 1000→800', 'run 1200→1000', 'walk 1000→1000 both']);
  });

  it('does not join a lift in the middle: only at its two ends', () => {
    const g = buildGraph([lift(1, [1, 2], [BASE, TOP]), run(2, [6, 7], [[43.006, 142.01], MID.map((v, i) => (i ? 142.0002 : v)) as LatLon])], height);
    expect(g.edges.some((e) => e.kind === 'walk')).toBe(false);
  });

  it('looks further for an end that is joined to nothing, but only on the level', () => {
    const far: LatLon = [43.01, 142.001]; // about 81 m east of the lift top, same height
    const level = buildGraph([lift(1, [1, 2], [BASE, TOP]), run(2, [6, 7], [far, [43.002, 142.001]])], height);
    expect(level.edges.find((e) => e.kind === 'walk')).toMatchObject({ lengthM: 81 });
    const below: LatLon = [43.0093, 142.0004]; // about 84 m away and 70 m lower
    const steep = buildGraph([lift(1, [1, 2], [BASE, TOP]), run(2, [6, 7], [below, [43.002, 142.001]])], height);
    expect(steep.edges.some((e) => e.kind === 'walk')).toBe(false);
  });

  it('lets flat pistes, tagged two-way ways, gondolas and cable cars go both ways', () => {
    const g = buildGraph([
      run(1, [1, 2], [BASE, [43, 142.002]]), // flat
      { ...run(2, [2, 3], [[43, 142.002], [43.001, 142.004]]), kind: 'connection', twoWay: true },
      lift(3, [3, 4], [[43.001, 142.004], [43.01, 142.004]], { liftType: 'gondola' }),
      lift(4, [3, 5], [[43.001, 142.004], [43.01, 142.006]], { twoWay: true }),
      lift(5, [3, 6], [[43.001, 142.004], [43.01, 142.008]]),
    ], height);
    expect(g.edges.map((e) => [e.way, e.twoWay ?? false])).toEqual([[1, true], [2, true], [3, true], [4, true], [5, false]]);
  });

  it('turns a run drawn as an area into a run down each side of its outline', () => {
    const outline: LatLon[] = [[43.01, 142], [43.005, 142.002], [43, 142], [43.005, 141.998], [43.01, 142]];
    const g = buildGraph([run(1, [1, 2, 3, 4, 1], outline, { area: true })], height);
    expect(edgesOf(g)).toEqual(['run 1000→0', 'run 1000→0']);
    expect(g.edges.map((e) => e.line[1])).toEqual([[43.005, 142.002], [43.005, 141.998]]);
  });

  it('keeps the drawn direction where heights are unknown', () => {
    const g = buildGraph([lift(1, [2, 1], [TOP, BASE])], () => null);
    expect(g.edges[0]).toMatchObject({ line: [TOP, BASE] });
  });
});

/** A graph from "from>to" (one way) and "from=to" (both ways) edges between numbered nodes. */
function graphOf(nodes: number, spec: Record<'run' | 'lift' | 'walk', string[]>): SkiGraph {
  let way = 1;
  const edges = (Object.entries(spec) as [GraphEdge['kind'], string[]][]).flatMap(([kind, list]) =>
    list.map((s): GraphEdge => {
      const [from, to] = s.split(/[>=]/).map(Number) as [number, number];
      return { kind, from, to, way: way++, lengthM: 100, dropM: 0, minutes: 1, line: [[43, 142], [43.001, 142]], ...(s.includes('=') ? { twoWay: true } : {}) };
    }));
  return { nodes: Array.from({ length: nodes }, (_, i): [number, number, number] => [43 + i / 1000, 142, 0]), edges };
}

describe('mainPart', () => {
  it('keeps the largest connected part and renumbers its nodes', () => {
    const g = mainPart(graphOf(6, { run: ['0>1', '3>4', '4>5', '5>3'], lift: [], walk: [] }));
    expect(g.nodes).toHaveLength(3);
    expect(g.edges.map((e) => [e.from, e.to])).toEqual([[0, 1], [1, 2], [2, 0]]);
  });
});

describe('exits', () => {
  it('lists the edges out of each node, both ways for two-way edges', () => {
    const out = exits(graphOf(3, { run: ['0>1'], lift: [], walk: ['1=2'] }));
    expect(out.map((list) => list.map(([, to]) => to))).toEqual([[1], [2], [1]]);
  });
});

describe('looseEnds', () => {
  it('finds lift tops with no way on, runs that end away from a lift, and runs no lift leads to', () => {
    // Lift 0→1; run 1→0 (fine); run 1→2 (dead end); run 3→0 (no lift leads to it); lift 0→4 (top with no way on).
    const g = graphOf(5, { run: ['1>0', '1>2', '3>0'], lift: ['0>1', '0>4'], walk: [] });
    expect(looseEnds(g)).toEqual({ liftTopsStuck: 1, runsStuck: 1, runsUnreached: 1 });
  });

  it('counts a two-way lift\'s top as a place to board', () => {
    expect(looseEnds(graphOf(2, { run: [], lift: ['0=1'], walk: [] })).liftTopsStuck).toBe(0);
  });
});

describe('checkGraph', () => {
  const loop = (runs: number) => graphOf(2, { run: Array.from({ length: runs }, () => '1>0'), lift: ['0>1'], walk: [] });

  it('passes a resort whose runs all lead back to a lift', () => {
    expect(checkGraph(loop(5))).toMatchObject({ ok: true, reasons: [], runs: 5, lifts: 1, share: 1 });
  });

  it('fails a resort with too few runs or no lift', () => {
    expect(checkGraph(loop(4)).reasons).toEqual(['only 4 runs']);
    expect(checkGraph(graphOf(2, { run: ['1>0', '1>0', '1>0', '1>0', '1>0'], lift: [], walk: [] })).reasons).toContain('no lifts');
  });

  it('fails a resort that falls into separate pieces', () => {
    const g = graphOf(4, { run: ['1>0', '1>0', '1>0', '1>0', '3>2'], lift: ['0>1', '2>3'], walk: [] });
    expect(checkGraph(g)).toMatchObject({ ok: false, reasons: ['71% in one piece'] });
  });

  it('allows a few loose ends but not many', () => {
    const withDeadEnds = (n: number) => {
      const g = loop(10);
      for (let i = 0; i < n; i++) g.edges.push({ ...g.edges[0]!, way: 100 + i, from: 1, to: g.nodes.push([44, 142, 0]) - 1 });
      return checkGraph(g);
    };
    expect(withDeadEnds(1).ok).toBe(true);
    expect(withDeadEnds(3).reasons).toEqual(['3 runs end away from any lift']);
  });
});

describe('readGraph and loadGraph', () => {
  const g = graphOf(2, { run: ['1>0'], lift: ['0>1'], walk: [] });

  it('accepts a well-formed graph', async () => {
    expect(readGraph(JSON.parse(JSON.stringify(g)))).toEqual(g);
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(g)));
    expect(await loadGraph('furano', fetchFn)).toEqual(g);
    expect(fetchFn).toHaveBeenCalledWith('./data/graph/furano.json');
  });

  it('rejects a broken one', async () => {
    const bad = [null, {}, { nodes: [[1, 2]], edges: [] }, { ...g, edges: [{ ...g.edges[0], to: 9 }] }, { ...g, edges: [{ ...g.edges[0], kind: 'road' }] }, { ...g, edges: [{ ...g.edges[0], line: [[1, 2]] }] }];
    for (const v of bad) expect(readGraph(v)).toBeNull();
    expect(await loadGraph('x', async () => new Response('', { status: 404 }))).toBeNull();
    expect(await loadGraph('x', async () => { throw new Error('offline'); })).toBeNull();
  });
});
