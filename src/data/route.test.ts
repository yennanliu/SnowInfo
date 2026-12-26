import type { Difficulty, LatLon } from './pistes';
import { allowed, liftStations, nearestNode, planRoute, planWithFallback } from './route';
import type { GraphEdge, SkiGraph } from './skiGraph';

/**
 * A small mountain. Nodes: 0 base, 1 mid station, 2 top, 3 a second base 30 m from the first, 4 a dead end.
 *
 *   chair  0→1 (5 min)        gondola 0↔2 (8 min, both ways)
 *   easy   1→0 "Family" in two pieces (2 + 2 min), an unnamed easy run 2→1 (4 min)
 *   expert 2→0 "Wall" (3 min), unknown 2→3 (2 min), walk 3↔0 (0.5 min), flat connection 1↔4
 */
const at = (i: number): LatLon => [43 + i / 1000, 142];
const HEIGHTS = [300, 600, 900, 300, 600, 450];
const edge = (kind: GraphEdge['kind'], from: number, to: number, minutes: number, more: Partial<GraphEdge> = {}): GraphEdge => ({
  kind, from, to, way: 100 + from * 10 + to, lengthM: minutes * 300, dropM: HEIGHTS[from]! - HEIGHTS[to]!, minutes, line: [at(from), at(to)], ...more,
});
const run = (from: number, to: number, minutes: number, difficulty: Difficulty, more: Partial<GraphEdge> = {}) => edge('run', from, to, minutes, { difficulty, ...more });

const mountain: SkiGraph = {
  nodes: [[43, 142, 300], [43.001, 142, 600], [43.002, 142, 900], [43.0003, 142, 300], [43.004, 142, 600], [43.0005, 142, 450]],
  edges: [
    edge('lift', 0, 1, 5, { liftType: 'chair_lift', name: 'Pair' }),
    edge('lift', 0, 2, 8, { liftType: 'gondola', name: 'Gondola', twoWay: true }),
    run(1, 5, 2, 'easy', { name: 'Family', way: 7, line: [at(1), [43.0005, 142]] }),
    run(5, 0, 2, 'easy', { name: 'Family', way: 7, line: [[43.0005, 142], at(0)] }),
    run(2, 1, 4, 'easy', { way: 8 }),
    run(2, 0, 3, 'expert', { name: 'Wall' }),
    run(2, 3, 2, 'unknown'),
    edge('walk', 3, 0, 0.5, { twoWay: true, lengthM: 30 }),
    edge('connection', 1, 4, 1, { twoWay: true, difficulty: 'unknown' }),
  ],
};
const names = (steps: { kind: string; name?: string }[]) => steps.map((s) => s.name ?? s.kind);

describe('planRoute', () => {
  it('takes the lift up and the quickest run down', () => {
    const r = planRoute(mountain, 1, 0)!;
    expect(names(r.steps)).toEqual(['Family']);
    const top = planRoute(mountain, 0, 2)!;
    expect(top.steps).toEqual([
      { kind: 'lift', name: 'Gondola', liftType: 'gondola', from: 0, to: 2, lengthM: 2400, dropM: -600, minutes: 8, line: [at(0), at(2)] },
    ]);
    expect(top).toMatchObject({ minutes: 8, lengthM: 2400, lifts: 1, hardest: null, unknownRuns: false });
  });

  it('joins the pieces of one run into one step', () => {
    const r = planRoute(mountain, 1, 0)!;
    expect(r.steps).toEqual([
      { kind: 'run', name: 'Family', difficulty: 'easy', from: 1, to: 0, lengthM: 1200, dropM: 300, minutes: 4, line: [at(1), [43.0005, 142], at(0)] },
    ]);
    expect(r).toMatchObject({ minutes: 4, lifts: 0, hardest: 'easy' });
  });

  it('keeps an unnamed run apart from the named one after it', () => {
    const r = planRoute(mountain, 2, 0, 'beginner')!;
    // The unknown run with a walk is quicker, and unknown runs are let through.
    expect(names(r.steps)).toEqual(['run', 'walk']);
    const noUnknown: SkiGraph = { ...mountain, edges: mountain.edges.filter((e) => e.difficulty !== 'unknown') };
    const easy = planRoute(noUnknown, 2, 0, 'beginner')!;
    expect(names(easy.steps)).toEqual(['run', 'Family']);
    expect(easy).toMatchObject({ minutes: 8, hardest: 'easy' });
  });

  it('avoids advanced runs when asked, and reports the hardest run it does use', () => {
    expect(planRoute(mountain, 2, 0)).toMatchObject({ hardest: 'expert', minutes: 3 });
    const r = planRoute(mountain, 2, 0, 'advanced')!;
    expect(r.steps.some((s) => s.name === 'Wall')).toBe(false);
  });

  it('flags a run of unknown difficulty and counts walks in the length', () => {
    const r = planRoute(mountain, 2, 3)!;
    expect(r).toMatchObject({ unknownRuns: true, hardest: null, lengthM: 600 });
    expect(planRoute(mountain, 3, 0)!.steps[0]).toMatchObject({ kind: 'walk', lengthM: 30, from: 3, to: 0 });
  });

  it('rides a two-way lift down, and never a one-way lift or run backwards', () => {
    const onlyLifts: SkiGraph = { ...mountain, edges: mountain.edges.filter((e) => e.kind === 'lift') };
    const down = planRoute(onlyLifts, 2, 0)!;
    expect(down.steps[0]).toMatchObject({ kind: 'lift', down: true, from: 2, to: 0, dropM: 600, line: [at(2), at(0)] });
    expect(planRoute(onlyLifts, 1, 0)).toBeNull();
    expect(planRoute(onlyLifts, 1, 2)).toBeNull();
  });

  it('prefers fewer lifts when times are close', () => {
    // Up to the mid station: the chair (5 min) beats the gondola and a run down (8 + 4).
    expect(names(planRoute(mountain, 0, 1)!.steps)).toEqual(['Pair']);
    // A second chair from the mid station to the top, 1 min: two lifts (5 + 1, plus 3 for each) lose to one gondola (8, plus 3).
    const twoChairs: SkiGraph = { ...mountain, edges: [...mountain.edges, edge('lift', 1, 2, 1, { liftType: 'chair_lift', name: 'Top' })] };
    expect(names(planRoute(twoChairs, 0, 2)!.steps)).toEqual(['Gondola']);
  });

  it('answers a start that is the end with an empty route, and a bad node with null', () => {
    expect(planRoute(mountain, 1, 1)).toMatchObject({ steps: [], minutes: 0, lengthM: 0 });
    expect(planRoute(mountain, 0, 99)).toBeNull();
    expect(planRoute(mountain, -1, 0)).toBeNull();
  });
});

describe('allowed', () => {
  const of = (difficulty: Difficulty) => run(0, 1, 1, difficulty);

  it('filters runs by difficulty, letting unknown ones through', () => {
    const pass = (avoid: 'none' | 'advanced' | 'beginner') =>
      (['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'unknown'] as const).filter((d) => allowed(of(d), avoid));
    expect(pass('none')).toHaveLength(7);
    expect(pass('advanced')).toEqual(['novice', 'easy', 'intermediate', 'unknown']);
    expect(pass('beginner')).toEqual(['novice', 'easy', 'unknown']);
  });

  it('never filters lifts or walks', () => {
    expect(allowed(edge('lift', 0, 1, 1), 'beginner')).toBe(true);
    expect(allowed(edge('walk', 0, 1, 1), 'beginner')).toBe(true);
  });
});

describe('planWithFallback', () => {
  const steep: SkiGraph = { nodes: mountain.nodes, edges: [edge('lift', 0, 2, 8, { liftType: 'gondola' }), run(2, 0, 3, 'expert', { name: 'Wall' })] };

  it('keeps the option when a route exists', () => {
    expect(planWithFallback(mountain, 2, 0, 'advanced')).toMatchObject({ relaxed: false, route: { hardest: null, unknownRuns: true } });
  });

  it('drops the option when there is no other way, and says so', () => {
    // The gondola here is one-way, so the only way down is the expert run.
    expect(planWithFallback(steep, 2, 0, 'beginner')).toMatchObject({ relaxed: true, route: { hardest: 'expert' } });
  });

  it('reports no route at all', () => {
    expect(planWithFallback(steep, 1, 0, 'beginner')).toEqual({ route: null, relaxed: false });
  });
});

describe('nearestNode', () => {
  it('finds the node nearest to a point, within a distance', () => {
    expect(nearestNode(mountain, [43.0021, 142.0001])).toBe(2);
    expect(nearestNode(mountain, [43.1, 142], 500)).toBeNull();
    expect(nearestNode({ nodes: [], edges: [] }, [43, 142])).toBeNull();
  });
});

describe('liftStations', () => {
  it('lists both ends of every lift, lowest first', () => {
    expect(liftStations(mountain)).toEqual([
      { node: 0, name: 'Gondola', liftType: 'gondola', end: 'bottom', heightM: 300 },
      { node: 0, name: 'Pair', liftType: 'chair_lift', end: 'bottom', heightM: 300 },
      { node: 1, name: 'Pair', liftType: 'chair_lift', end: 'top', heightM: 600 },
      { node: 2, name: 'Gondola', liftType: 'gondola', end: 'top', heightM: 900 },
    ]);
  });
});
