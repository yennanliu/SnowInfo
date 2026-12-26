import type { LatLon } from './pistes';
import { joinRoutes, loadRecommended, parseRecommended, resolveRecommended, validateRecommended, type RecommendedRoute } from './recommended';
import { planRoute } from './route';
import type { GraphEdge, SkiGraph } from './skiGraph';

// Base (0), top (1). A chair up; an easy run and an expert run down; an unknown run to a side point (2).
const BASE: LatLon = [43, 142];
const TOP: LatLon = [43.01, 142];
const SIDE: LatLon = [43.005, 142.01];
const edge = (kind: GraphEdge['kind'], from: number, to: number, minutes: number, more: Partial<GraphEdge> = {}): GraphEdge => ({
  kind, from, to, way: from * 10 + to + (more.difficulty === 'expert' ? 100 : 0), lengthM: 1000, dropM: 0, minutes, line: [[43, 142], [43.01, 142]], ...more,
});
const graph: SkiGraph = {
  nodes: [[...BASE, 300], [...TOP, 800], [...SIDE, 500]],
  edges: [
    edge('lift', 0, 1, 6, { liftType: 'chair_lift', name: 'Pair' }),
    edge('run', 1, 0, 5, { difficulty: 'easy', name: 'Family' }),
    edge('run', 1, 0, 2, { difficulty: 'expert', name: 'Wall' }),
    edge('run', 1, 2, 3, { difficulty: 'unknown' }),
  ],
};
const lap = (more: Partial<RecommendedRoute> = {}): RecommendedRoute => ({
  id: 'lap', title: { en: 'A lap', zhTW: '一圈' }, avoid: 'beginner', points: [BASE, TOP, BASE], ...more,
});

describe('parseRecommended', () => {
  it('reads well-formed routes by resort', () => {
    const raw = { furano: [lap(), lap({ id: 'down', avoid: 'none', points: [TOP, BASE] })] };
    expect(parseRecommended(raw)).toEqual({ routes: raw, errors: [] });
  });

  it('leaves out broken routes and says what is wrong', () => {
    const { routes, errors } = parseRecommended({
      furano: [lap(), lap(), lap({ id: 'Bad Id' }), { ...lap({ id: 'a' }), title: { en: 'A' } }, lap({ id: 'b', avoid: 'easy' as never }), lap({ id: 'c', points: [BASE] }), 3],
      kiroro: 'none',
    });
    expect(routes).toEqual({ furano: [lap()] });
    expect(errors).toEqual([
      'furano[1]: id "lap" is used twice',
      'furano[2]: id must be kebab-case',
      'furano[3]: title needs en and zhTW',
      'furano[4]: avoid must be none, advanced or beginner',
      'furano[5]: points must be two or more [lat, lon] pairs',
      'furano[6]: must be an object',
      'kiroro: must be a list of routes',
    ]);
    expect(parseRecommended([]).errors).toEqual(['routes.json must be an object keyed by resort id']);
  });
});

describe('resolveRecommended', () => {
  it('plans each leg on the runs the route keeps to and joins them', () => {
    const { route, errors } = resolveRecommended(graph, lap());
    expect(errors).toEqual([]);
    expect(route!.steps.map((s) => s.name)).toEqual(['Pair', 'Family']);
    expect(route).toMatchObject({ minutes: 11, lengthM: 2000, lifts: 1, hardest: 'easy', unknownRuns: false });
    expect(resolveRecommended(graph, lap({ avoid: 'none' })).route!.steps.map((s) => s.name)).toEqual(['Pair', 'Wall']);
  });

  it('snaps points that are a little off, and refuses ones far from the graph', () => {
    expect(resolveRecommended(graph, lap({ points: [[43.0003, 142.0003], TOP, BASE] })).errors).toEqual([]);
    expect(resolveRecommended(graph, lap({ points: [[43.2, 142], TOP] }))).toEqual({ route: null, errors: ['point 1 is more than 100 m from the ski graph'] });
  });

  it('fails when a leg has no route on the chosen runs, or goes nowhere', () => {
    const steep: SkiGraph = { ...graph, edges: graph.edges.filter((e) => e.name !== 'Family') };
    expect(resolveRecommended(steep, lap()).errors).toEqual(['no route from point 2 to point 3 on beginner runs']);
    expect(resolveRecommended(steep, lap({ avoid: 'advanced' })).errors).toEqual(['no route from point 2 to point 3 on runs below advanced']);
    expect(resolveRecommended(graph, lap({ avoid: 'none', points: [SIDE, TOP] })).errors).toEqual(['no route from point 1 to point 2']);
    expect(resolveRecommended(graph, lap({ points: [BASE, BASE] })).errors).toEqual(['no route from point 1 to point 2 on beginner runs']);
  });

  it('keeps runs of unknown difficulty out of beginner routes', () => {
    expect(resolveRecommended(graph, lap({ points: [BASE, SIDE] })).errors).toEqual(['a beginner route uses a run of unknown difficulty']);
    expect(resolveRecommended(graph, lap({ avoid: 'advanced', points: [BASE, SIDE] })).route).toMatchObject({ unknownRuns: true });
  });
});

describe('joinRoutes', () => {
  it('adds up the legs and keeps the hardest run', () => {
    const joined = joinRoutes([planRoute(graph, 0, 1)!, planRoute(graph, 1, 0)!, planRoute(graph, 1, 2)!]);
    expect(joined).toMatchObject({ minutes: 11, lengthM: 3000, lifts: 1, hardest: 'expert', unknownRuns: true });
    expect(joined.steps).toHaveLength(3);
    expect(joinRoutes([planRoute(graph, 0, 1)!]).hardest).toBeNull();
  });
});

describe('validateRecommended', () => {
  it('passes routes that work and lists every problem', () => {
    const graphOf = (id: string) => (id === 'furano' ? graph : null);
    expect(validateRecommended({ furano: [lap()] }, graphOf)).toEqual([]);
    expect(validateRecommended({ furano: [lap({ points: [BASE, SIDE] }), 3], zao: [lap()] }, graphOf)).toEqual([
      'furano[1]: must be an object',
      'furano "lap": a beginner route uses a run of unknown difficulty',
      'zao: has no ski graph in public/data/graph',
    ]);
  });
});

describe('loadRecommended', () => {
  it('loads the routes, or none when the file is missing or broken', async () => {
    const raw = { furano: [lap()] };
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(raw)));
    expect(await loadRecommended(fetchFn)).toEqual(raw);
    expect(fetchFn).toHaveBeenCalledWith('./data/routes.json');
    expect(await loadRecommended(async () => new Response('', { status: 404 }))).toEqual({});
    expect(await loadRecommended(async () => { throw new Error('offline'); })).toEqual({});
  });
});
