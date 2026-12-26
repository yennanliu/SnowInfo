/**
 * Route search on a resort's ski graph: which lifts to take and which runs to ski
 * from one point to another. Plain Dijkstra; a resort has a few hundred edges.
 */
import { distanceM, type Difficulty, type LatLon } from './pistes';
import { exits, type EdgeKind, type GraphEdge, type SkiGraph } from './skiGraph';

/** `advanced`: no advanced, expert or freeride runs. `beginner`: novice and easy runs only. */
export type Avoid = 'none' | 'advanced' | 'beginner';

export interface RouteStep {
  kind: EdgeKind;
  name?: string;
  /** Runs and connections. */
  difficulty?: Difficulty;
  /** Lifts. */
  liftType?: string;
  /** A lift ridden from its top to its bottom. */
  down?: true;
  from: number;
  to: number;
  lengthM: number;
  /** Height lost; negative when the step climbs. */
  dropM: number;
  minutes: number;
  /** The line of the step, in the direction of travel. */
  line: LatLon[];
}

export interface Route {
  steps: RouteStep[];
  /** Riding and skiing time. Queues and stops are not counted. */
  minutes: number;
  lengthM: number;
  lifts: number;
  /** The hardest run on the route, or null when it has no run of known difficulty. */
  hardest: Difficulty | null;
  /** Some run on the route has no difficulty in OpenStreetMap. */
  unknownRuns: boolean;
}

/** Minutes added to the cost of each lift (the queue and getting on) and each walk, so routes prefer fewer changes. */
export const LIFT_PENALTY_MIN = 3;
export const WALK_PENALTY_MIN = 1;

const RANK: Record<Difficulty, number> = { unknown: -1, novice: 0, easy: 1, intermediate: 2, advanced: 3, expert: 4, freeride: 5 };

/** Whether a route may use an edge under the chosen option. Runs of unknown difficulty are let through, and flagged on the route. */
export function allowed(e: GraphEdge, avoid: Avoid): boolean {
  if (avoid === 'none' || (e.kind !== 'run' && e.kind !== 'connection')) return true;
  const rank = RANK[e.difficulty ?? 'unknown'];
  return rank < 0 || rank <= (avoid === 'beginner' ? RANK.easy : RANK.intermediate);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The quickest route from node `from` to node `to`, or null when there is none. */
export function planRoute(graph: SkiGraph, from: number, to: number, avoid: Avoid = 'none'): Route | null {
  const n = graph.nodes.length;
  if (!(from >= 0 && from < n && to >= 0 && to < n)) return null;
  const out = exits(graph);
  const cost = new Array<number>(n).fill(Infinity);
  const via = new Array<[GraphEdge, number] | undefined>(n);
  const done = new Array<boolean>(n).fill(false);
  cost[from] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i]! < Infinity && (at < 0 || cost[i]! < cost[at]!)) at = i;
    if (at < 0 || at === to) break;
    done[at] = true;
    for (const [e, next] of out[at]!) {
      if (!allowed(e, avoid)) continue;
      const c = cost[at]! + e.minutes + (e.kind === 'lift' ? LIFT_PENALTY_MIN : e.kind === 'walk' ? WALK_PENALTY_MIN : 0);
      if (c < cost[next]!) {
        cost[next] = c;
        via[next] = [e, at];
      }
    }
  }
  if (cost[to] === Infinity) return null;

  const hops: { e: GraphEdge; reversed: boolean }[] = [];
  for (let at = to; at !== from; ) {
    const [e, prev] = via[at]!;
    hops.unshift({ e, reversed: e.from !== prev });
    at = prev;
  }
  const steps: RouteStep[] = [];
  let lastWay: number | undefined; // the OSM way of the hop before
  for (const { e, reversed } of hops) {
    const line = reversed ? [...e.line].reverse() : e.line;
    const last = steps[steps.length - 1];
    const sameWay = last && last.kind === e.kind && e.kind !== 'lift' && e.kind !== 'walk' && last.difficulty === e.difficulty &&
      (e.name ? last.name === e.name : last.name === undefined && lastWay === e.way);
    if (last && sameWay) {
      last.to = reversed ? e.from : e.to;
      last.lengthM += e.lengthM;
      last.dropM += reversed ? -e.dropM : e.dropM;
      last.minutes = round1(last.minutes + e.minutes);
      last.line = [...last.line, ...line.slice(1)];
    } else {
      steps.push({
        kind: e.kind,
        ...(e.name ? { name: e.name } : {}),
        ...(e.difficulty ? { difficulty: e.difficulty } : {}),
        ...(e.liftType ? { liftType: e.liftType } : {}),
        ...(e.kind === 'lift' && reversed ? { down: true as const } : {}),
        from: reversed ? e.to : e.from,
        to: reversed ? e.from : e.to,
        lengthM: e.lengthM,
        dropM: reversed ? -e.dropM : e.dropM,
        minutes: e.minutes,
        line: [...line],
      });
    }
    lastWay = e.way;
  }
  const runs = steps.filter((s) => s.kind === 'run' || s.kind === 'connection');
  const known = runs.map((s) => s.difficulty ?? 'unknown').filter((d) => d !== 'unknown');
  return {
    steps,
    minutes: round1(steps.reduce((sum, s) => sum + s.minutes, 0)),
    lengthM: steps.reduce((sum, s) => sum + s.lengthM, 0),
    lifts: steps.filter((s) => s.kind === 'lift').length,
    hardest: known.length ? known.reduce((a, b) => (RANK[b] > RANK[a] ? b : a)) : null,
    unknownRuns: runs.some((s) => s.kind === 'run' && (s.difficulty ?? 'unknown') === 'unknown'),
  };
}

export interface Plan {
  route: Route | null;
  /** The option had to be dropped to find a route: `route` ignores it. */
  relaxed: boolean;
}

/** The route with the chosen option; when there is none, the route without it. */
export function planWithFallback(graph: SkiGraph, from: number, to: number, avoid: Avoid): Plan {
  const route = planRoute(graph, from, to, avoid);
  if (route || avoid === 'none') return { route, relaxed: false };
  const any = planRoute(graph, from, to, 'none');
  return { route: any, relaxed: any !== null };
}

/** The node nearest to a point, within `maxM`; null when none is that close. */
export function nearestNode(graph: SkiGraph, p: LatLon, maxM = Infinity): number | null {
  let best = -1;
  let bestD = Infinity;
  graph.nodes.forEach((node, i) => {
    const d = distanceM(p, [node[0], node[1]]);
    if (d < bestD) [best, bestD] = [i, d];
  });
  return best >= 0 && bestD <= maxM ? best : null;
}

export interface Station {
  node: number;
  /** The lift's name, when OpenStreetMap has one. */
  name?: string;
  liftType: string;
  end: 'bottom' | 'top';
  heightM: number;
}

/** Both ends of every lift, lowest first: the places a route can start or end at. */
export function liftStations(graph: SkiGraph): Station[] {
  const seen = new Set<string>();
  const stations: Station[] = [];
  for (const e of graph.edges) {
    if (e.kind !== 'lift') continue;
    for (const [node, end] of [[e.from, 'bottom'], [e.to, 'top']] as const) {
      const key = `${node}|${e.name ?? e.way}|${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      stations.push({ node, ...(e.name ? { name: e.name } : {}), liftType: e.liftType ?? 'chair_lift', end, heightM: graph.nodes[node]![2] });
    }
  }
  return stations.sort((a, b) => a.heightM - b.heightM || (a.name ?? '').localeCompare(b.name ?? ''));
}
