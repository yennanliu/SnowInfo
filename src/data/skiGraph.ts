/**
 * The ski graph of one resort: nodes where runs and lifts meet, and directed edges
 * for each run piece, lift and short walk between them. Built from data/ski-ways by
 * `npm run ski-graph` and saved to public/data/graph/<id>.json; the route planner
 * searches it in the browser.
 */
import { distanceM, type Difficulty, type LatLon } from './pistes';
import type { SkiWay } from './skiWays';

export type EdgeKind = 'run' | 'connection' | 'lift' | 'walk';

/** [lat, lon, height in metres]. */
export type GraphNode = [number, number, number];

export interface GraphEdge {
  kind: EdgeKind;
  /** Indexes into `nodes`. You travel from `from` to `to`. */
  from: number;
  to: number;
  /** The OSM way it comes from (walks have none). */
  way?: number;
  name?: string;
  /** Runs and connections. */
  difficulty?: Difficulty;
  /** Lifts: the OSM aerialway value. */
  liftType?: string;
  lengthM: number;
  /** Height lost from `from` to `to`; negative when it climbs. */
  dropM: number;
  minutes: number;
  /** Can also be travelled from `to` to `from`. */
  twoWay?: true;
  line: LatLon[];
}

export interface SkiGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** Ends this close to another line, with no shared OSM node, are joined by a walk. */
export const WALK_JOIN_M = 50;
/**
 * An end that is still joined to nothing looks this far for the nearest line, as long
 * as the walk is nearly level: OSM often stops a lift or a run short of the next one.
 */
export const FAR_JOIN_M = 120;
export const FAR_JOIN_CLIMB_M = 10;
/** A run or lift whose ends differ by less than this is flat: no direction can be read from height. */
export const FLAT_M = 5;

/** Metres per second. */
const LIFT_SPEED: Record<string, number> = {
  cable_car: 7, gondola: 5, mixed_lift: 5, chair_lift: 2.3, drag_lift: 2.5, 't-bar': 2.5, 'j-bar': 2.5, platter: 2.5, rope_tow: 2, magic_carpet: 0.7,
};
const RUN_SPEED: Record<Difficulty, number> = { novice: 4, easy: 5, intermediate: 7, advanced: 7, expert: 6, freeride: 5, unknown: 5 };
const CONNECTION_SPEED = 3;
const WALK_SPEED = 1;
/** Gondolas and cable cars carry people down as well as up, unless tagged otherwise. */
const RIDES_DOWN = new Set(['gondola', 'cable_car']);

const lineLength = (line: LatLon[]) => line.slice(1).reduce((sum, p, i) => sum + distanceM(line[i]!, p), 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** The point of segment a-b nearest to p, as a share of the way along it, and its distance from p. */
function nearestOnSegment(p: LatLon, a: LatLon, b: LatLon): { t: number; at: LatLon; d: number } {
  const kx = Math.cos((p[0] * Math.PI) / 180);
  const ax = (a[1] - p[1]) * kx, ay = a[0] - p[0];
  const dx = (b[1] - a[1]) * kx, dy = b[0] - a[0];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  const at: LatLon = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { t, at, d: distanceM(p, at) };
}

/** A way, or one side of an area, as a chain of points in the direction of travel. */
interface Path {
  way: SkiWay;
  ids: number[];
  line: LatLon[];
  twoWay: boolean;
}

/**
 * Builds the graph of a resort. `elevation` gives the height of a point in metres,
 * or null where it is unknown.
 *
 * - Ways that share an OSM node are joined there; runs are cut at those nodes.
 * - A lift end, or a dead-end run end, within WALK_JOIN_M of another line gets a
 *   two-way walk edge to it. Lifts can only be joined at their two ends.
 * - Runs go from their higher end to their lower end and lifts from lower to higher,
 *   whatever way they were drawn. A run or connection that is flat goes both ways,
 *   as do gondolas and cable cars.
 * - A run drawn as an area becomes two runs, down each side of its outline.
 */
export function buildGraph(ways: SkiWay[], elevation: (p: LatLon) => number | null): SkiGraph {
  const height = (p: LatLon) => elevation(p) ?? Number.NaN;
  const paths: Path[] = [];
  for (const way of ways) {
    if (way.kind !== 'lift' && way.area) {
      paths.push(...areaSides(way, height));
      continue;
    }
    const first = height(way.line[0]!);
    const last = height(way.line[way.line.length - 1]!);
    const diff = first - last; // > 0: drawn downhill
    const flat = !(Math.abs(diff) >= FLAT_M); // also when a height is unknown
    const flip = !flat && (way.kind === 'lift' ? diff > 0 : diff < 0);
    paths.push({
      way,
      ids: flip ? [...way.nodes].reverse() : [...way.nodes],
      line: flip ? [...way.line].reverse() : [...way.line],
      twoWay: way.twoWay === true || (way.kind === 'lift' ? RIDES_DOWN.has(way.liftType ?? '') : flat),
    });
  }

  // How many paths use each OSM node. A lift counts at its two ends only.
  const uses = new Map<number, Set<Path>>();
  const mark = (id: number, p: Path) => uses.set(id, (uses.get(id) ?? new Set<Path>()).add(p));
  for (const p of paths) {
    if (p.way.kind === 'lift') {
      mark(p.ids[0]!, p);
      mark(p.ids[p.ids.length - 1]!, p);
    } else for (const id of p.ids) mark(id, p);
  }
  const shared = (id: number, p: Path, q: Path) => (uses.get(id)?.has(p) && uses.get(id)?.has(q)) === true;

  // Walk joins. New points on a run get a negative id, so they never clash with OSM's.
  const walks: { a: number; b: number; from: LatLon; to: LatLon }[] = [];
  const cut = new Set<number>();
  const at = new Map<number, LatLon>();
  for (const p of paths) p.ids.forEach((id, i) => at.set(id, p.line[i]!));
  let nextId = -1;
  const join = (id: number, from: LatLon, own: Path, target: Path, reach = WALK_JOIN_M): number | null => {
    if (target === own || target.way.id === own.way.id || shared(id, own, target)) return null;
    if (target.way.kind === 'lift') {
      const ends = [0, target.ids.length - 1].map((i) => ({ i, d: distanceM(from, target.line[i]!) })).sort((x, y) => x.d - y.d);
      const end = ends[0]!;
      if (end.d > reach || target.ids[end.i] === id) return null;
      walks.push({ a: id, b: target.ids[end.i]!, from, to: target.line[end.i]! });
      return end.d;
    }
    let best: { i: number; t: number; at: LatLon; d: number } | null = null;
    for (let i = 1; i < target.line.length; i++) {
      const n = nearestOnSegment(from, target.line[i - 1]!, target.line[i]!);
      if (!best || n.d < best.d) best = { i, ...n };
    }
    if (!best || best.d > reach) return null;
    // Use the segment's own end when the nearest point is on it; else add a point to the run.
    const snap = best.t * distanceM(target.line[best.i - 1]!, target.line[best.i]!) < 3 ? best.i - 1
      : (1 - best.t) * distanceM(target.line[best.i - 1]!, target.line[best.i]!) < 3 ? best.i : -1;
    let b: number;
    if (snap >= 0) b = target.ids[snap]!;
    else {
      b = nextId--;
      target.ids.splice(best.i, 0, b);
      target.line.splice(best.i, 0, best.at);
      at.set(b, best.at);
      mark(b, target);
    }
    if (b === id) return null;
    cut.add(b);
    walks.push({ a: id, b, from, to: at.get(b)! });
    return best.d;
  };
  /** The other line nearest to a point, within `reach`. Lifts count at their ends only. */
  const nearestPath = (from: LatLon, own: Path, reach: number): Path | null => {
    let nearest: { q: Path; d: number } | null = null;
    for (const q of paths) {
      if (q === own || q.way.id === own.way.id) continue;
      const d = q.way.kind === 'lift'
        ? Math.min(distanceM(from, q.line[0]!), distanceM(from, q.line[q.line.length - 1]!))
        : Math.min(...q.line.slice(1).map((x, k) => nearestOnSegment(from, q.line[k]!, x).d));
      if (d <= reach && (!nearest || d < nearest.d)) nearest = { q, d };
    }
    return nearest?.q ?? null;
  };
  const level = (a: LatLon, b: LatLon) => Math.abs(height(a) - height(b)) <= FAR_JOIN_CLIMB_M;
  for (const p of paths) {
    for (const i of [0, p.ids.length - 1]) {
      const id = p.ids[i]!;
      const from = p.line[i]!;
      const alone = (uses.get(id)?.size ?? 0) < 2;
      let joined = 0;
      if (p.way.kind === 'lift') {
        for (const q of paths) if (join(id, from, p, q) !== null) joined++;
      } else if (alone) {
        // A dead end: one walk, to the nearest other line.
        const q = nearestPath(from, p, WALK_JOIN_M);
        if (q && join(id, from, p, q) !== null) joined++;
      }
      if (alone && !joined) {
        const before = walks.length;
        const q = nearestPath(from, p, FAR_JOIN_M);
        if (q && join(id, from, p, q, FAR_JOIN_M) !== null && !level(from, walks[walks.length - 1]!.to)) walks.length = before;
      }
    }
  }

  const nodes: GraphNode[] = [];
  const index = new Map<number, number>();
  const node = (id: number): number => {
    let n = index.get(id);
    if (n === undefined) {
      const p = at.get(id)!;
      n = nodes.length;
      nodes.push([p[0], p[1], Math.round(height(p))]);
      index.set(id, n);
    }
    return n;
  };
  const edges: GraphEdge[] = [];
  const add = (p: Path, i: number, j: number) => {
    const line = p.line.slice(i, j + 1).map((x): LatLon => [Math.round(x[0] * 1e5) / 1e5, Math.round(x[1] * 1e5) / 1e5]);
    const from = node(p.ids[i]!);
    const to = node(p.ids[j]!);
    if (from === to) return;
    const w = p.way;
    const lengthM = Math.round(lineLength(line));
    const speed = w.kind === 'lift' ? LIFT_SPEED[w.liftType ?? ''] ?? 2.3 : w.kind === 'connection' ? CONNECTION_SPEED : RUN_SPEED[w.difficulty ?? 'unknown'];
    edges.push({
      kind: w.kind,
      from,
      to,
      way: w.id,
      ...(w.name ? { name: w.name } : {}),
      ...(w.kind === 'lift' ? { liftType: w.liftType ?? 'chair_lift' } : { difficulty: w.difficulty ?? 'unknown' }),
      lengthM,
      dropM: nodes[from]![2] - nodes[to]![2],
      minutes: round1(w.kind === 'lift' && w.durationMin ? w.durationMin : lengthM / speed / 60),
      ...(p.twoWay ? { twoWay: true as const } : {}),
      line,
    });
  };
  for (const p of paths) {
    const last = p.ids.length - 1;
    if (p.way.kind === 'lift') {
      add(p, 0, last);
      continue;
    }
    let start = 0;
    for (let i = 1; i <= last; i++) {
      const id = p.ids[i]!;
      if (i === last || cut.has(id) || (uses.get(id)?.size ?? 0) > 1) {
        add(p, start, i);
        start = i;
      }
    }
  }
  const seen = new Set<string>();
  for (const w of walks) {
    const from = node(w.a);
    const to = node(w.b);
    const key = from < to ? `${from}-${to}` : `${to}-${from}`;
    if (from === to || seen.has(key)) continue;
    seen.add(key);
    const lengthM = Math.round(distanceM(w.from, w.to));
    edges.push({
      kind: 'walk', from, to, lengthM, dropM: nodes[from]![2] - nodes[to]![2],
      minutes: round1(lengthM / WALK_SPEED / 60), twoWay: true, line: [nodes[from]!.slice(0, 2) as LatLon, nodes[to]!.slice(0, 2) as LatLon],
    });
  }
  return { nodes, edges };
}

/** An area's outline as two chains from its highest point to its lowest, one down each side. */
function areaSides(way: SkiWay, height: (p: LatLon) => number): Path[] {
  const closed = way.nodes[0] === way.nodes[way.nodes.length - 1];
  const ids = closed ? way.nodes.slice(0, -1) : [...way.nodes];
  const line = closed ? way.line.slice(0, -1) : [...way.line];
  const h = line.map(height);
  if (ids.length < 3 || h.some(Number.isNaN)) return [];
  const top = h.indexOf(Math.max(...h));
  const bottom = h.indexOf(Math.min(...h));
  if (top === bottom) return [];
  const n = ids.length;
  const side = (step: 1 | -1): Path => {
    const idx: number[] = [];
    for (let i = top; ; i = (i + step + n) % n) {
      idx.push(i);
      if (i === bottom) break;
    }
    return { way, ids: idx.map((i) => ids[i]!), line: idx.map((i) => line[i]!), twoWay: way.twoWay === true || h[top]! - h[bottom]! < FLAT_M };
  };
  return [side(1), side(-1)].filter((p) => p.ids.length >= 2);
}

/** The edges you can leave each node by: [edge, node you arrive at]. */
export function exits(graph: SkiGraph): [GraphEdge, number][][] {
  const out: [GraphEdge, number][][] = graph.nodes.map(() => []);
  for (const e of graph.edges) {
    out[e.from]!.push([e, e.to]);
    if (e.twoWay) out[e.to]!.push([e, e.from]);
  }
  return out;
}

/** The largest part of the graph that hangs together, ignoring direction, with nodes renumbered. */
export function mainPart(graph: SkiGraph): SkiGraph {
  const group = graph.nodes.map((_, i) => i);
  const find = (x: number): number => (group[x] === x ? x : (group[x] = find(group[x]!)));
  for (const e of graph.edges) group[find(e.from)] = find(e.to);
  const size = new Map<number, number>();
  for (const e of graph.edges) size.set(find(e.from), (size.get(find(e.from)) ?? 0) + 1);
  let best = -1;
  for (const [g, n] of size) if (best < 0 || n > size.get(best)!) best = g;
  const renumber = new Map<number, number>();
  const nodes: GraphNode[] = [];
  graph.nodes.forEach((n, i) => {
    if (find(i) !== best) return;
    renumber.set(i, nodes.length);
    nodes.push(n);
  });
  const edges = graph.edges.filter((e) => find(e.from) === best).map((e) => ({ ...e, from: renumber.get(e.from)!, to: renumber.get(e.to)! }));
  return { nodes, edges };
}

export interface GraphCheck {
  ok: boolean;
  /** Why it fails; empty when it passes. */
  reasons: string[];
  runs: number;
  lifts: number;
  /** Share of runs and lifts that are in the largest connected part. */
  share: number;
  /** Lifts in that part whose top has no way on to any lift. */
  liftTopsStuck: number;
  /** Runs in that part that end where no lift can be reached. */
  runsStuck: number;
  /** Runs in that part that no lift leads to. */
  runsUnreached: number;
}

export const MIN_RUNS = 5;
export const MIN_SHARE = 0.9;
/**
 * Share of runs, or of lifts, that may be loose ends: OSM always has a few, such as a
 * run that stops in the village. The planner still works around them.
 */
export const MAX_LOOSE = 0.15;

const waysOf = (edges: GraphEdge[], kind: EdgeKind) => new Set(edges.filter((e) => e.kind === kind).map((e) => e.way));

/**
 * Whether a resort's graph is good enough for the route planner. `full` is what
 * buildGraph made; the checks on dead ends are made on its largest part, which is
 * what gets saved.
 */
export function checkGraph(full: SkiGraph): GraphCheck {
  const main = mainPart(full);
  const runs = waysOf(full.edges, 'run').size;
  const lifts = waysOf(full.edges, 'lift').size;
  const kept = waysOf(main.edges, 'run').size + waysOf(main.edges, 'lift').size;
  const share = runs + lifts ? kept / (runs + lifts) : 0;
  const loose = looseEnds(main);
  const mainRuns = waysOf(main.edges, 'run').size;
  const reasons: string[] = [];
  if (runs < MIN_RUNS) reasons.push(`only ${runs} runs`);
  if (lifts < 1) reasons.push('no lifts');
  if (share < MIN_SHARE) reasons.push(`${Math.round(share * 100)}% in one piece`);
  const mainLifts = waysOf(main.edges, 'lift').size;
  if (loose.liftTopsStuck > mainLifts * MAX_LOOSE) reasons.push(`${loose.liftTopsStuck} lift tops with no way on`);
  if (loose.runsStuck > mainRuns * MAX_LOOSE) reasons.push(`${loose.runsStuck} runs end away from any lift`);
  if (loose.runsUnreached > mainRuns * MAX_LOOSE) reasons.push(`${loose.runsUnreached} runs no lift leads to`);
  return { ok: reasons.length === 0, reasons, runs, lifts, share, ...loose };
}

/** Dead ends in a connected graph. */
export function looseEnds(graph: SkiGraph): Pick<GraphCheck, 'liftTopsStuck' | 'runsStuck' | 'runsUnreached'> {
  const out = exits(graph);
  const back: number[][] = graph.nodes.map(() => []);
  out.forEach((list, from) => list.forEach(([, to]) => back[to]!.push(from)));
  const spread = (start: number[], next: (n: number) => number[]) => {
    const seen = new Set(start);
    const queue = [...start];
    for (let n = queue.pop(); n !== undefined; n = queue.pop()) for (const m of next(n)) if (!seen.has(m)) queue.push((seen.add(m), m));
    return seen;
  };
  const liftEdges = graph.edges.filter((e) => e.kind === 'lift');
  const boards = liftEdges.flatMap((e) => (e.twoWay ? [e.from, e.to] : [e.from]));
  const alights = liftEdges.flatMap((e) => (e.twoWay ? [e.from, e.to] : [e.to]));
  const reachesLift = spread(boards, (n) => back[n]!);
  const fromLift = spread(alights, (n) => out[n]!.map(([, to]) => to));
  const runEdges = graph.edges.filter((e) => e.kind === 'run');
  const ways = (list: GraphEdge[]) => new Set(list.map((e) => e.way));
  return {
    liftTopsStuck: ways(liftEdges.filter((e) => !reachesLift.has(e.to))).size,
    // Every piece above a dead end can still reach it, so one stuck piece marks the run.
    runsStuck: ways(runEdges.filter((e) => !reachesLift.has(e.to) && !(e.twoWay && reachesLift.has(e.from)))).size,
    runsUnreached: ways(runEdges).size - ways(runEdges.filter((e) => fromLift.has(e.from) || (e.twoWay === true && fromLift.has(e.to)))).size,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const KINDS: readonly unknown[] = ['run', 'connection', 'lift', 'walk'];

/** A graph read from a file, or null when it is not well formed. */
export function readGraph(v: unknown): SkiGraph | null {
  if (!isObj(v) || !Array.isArray(v.nodes) || !Array.isArray(v.edges)) return null;
  const nodes = v.nodes as unknown[];
  if (!nodes.every((n) => Array.isArray(n) && n.length === 3 && n.every(isNum))) return null;
  const okEdge = (e: unknown) =>
    isObj(e) && KINDS.includes(e.kind) && Number.isInteger(e.from) && Number.isInteger(e.to) &&
    (e.from as number) >= 0 && (e.from as number) < nodes.length && (e.to as number) >= 0 && (e.to as number) < nodes.length &&
    isNum(e.lengthM) && isNum(e.dropM) && isNum(e.minutes) && Array.isArray(e.line) && e.line.length >= 2 &&
    (e.line as unknown[]).every((p) => Array.isArray(p) && p.length === 2 && p.every(isNum));
  return (v.edges as unknown[]).every(okEdge) ? (v as unknown as SkiGraph) : null;
}

/** The saved graph of a resort, or null when it has none. */
export async function loadGraph(id: string, fetchFn: (url: string) => Promise<Response> = (u) => fetch(u)): Promise<SkiGraph | null> {
  try {
    const res = await fetchFn(`./data/graph/${id}.json`);
    return res.ok ? readGraph(await res.json()) : null;
  } catch {
    return null;
  }
}
