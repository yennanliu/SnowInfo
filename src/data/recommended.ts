/**
 * Recommended routes: a few picked routes per resort, saved in public/data/routes.json
 * as the points each one passes. Points, not run names (half of Hokkaido's runs have
 * none in OpenStreetMap) and not graph node numbers (they change when the graph is
 * rebuilt): each point is snapped to the graph, and the legs between them are planned.
 */
import type { Localized } from './details';
import type { LatLon } from './pistes';
import { nearestNode, planRoute, type Avoid, type Route } from './route';
import type { SkiGraph } from './skiGraph';

export interface RecommendedRoute {
  /** Unique within the resort, kebab-case. */
  id: string;
  title: Localized;
  /** The runs every leg keeps to. */
  avoid: Avoid;
  /** Where the route starts, passes and ends: two points or more. */
  points: LatLon[];
}

export type RecommendedByResort = Record<string, RecommendedRoute[]>;

/** A saved point must be this close to a node of the graph. */
export const SNAP_M = 100;

const AVOIDS: readonly unknown[] = ['none', 'advanced', 'beginner'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isPoint = (p: unknown): p is LatLon => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Reads routes.json. Routes that are not well formed are left out and named in `errors`. */
export function parseRecommended(raw: unknown): { routes: RecommendedByResort; errors: string[] } {
  const routes: RecommendedByResort = {};
  const errors: string[] = [];
  if (!isObj(raw)) return { routes, errors: ['routes.json must be an object keyed by resort id'] };
  for (const [resort, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) {
      errors.push(`${resort}: must be a list of routes`);
      continue;
    }
    const seen = new Set<string>();
    const good: RecommendedRoute[] = [];
    list.forEach((r: unknown, i) => {
      const at = `${resort}[${i}]`;
      const problems: string[] = [];
      if (!isObj(r)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      if (!isText(r.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id)) problems.push('id must be kebab-case');
      else if (seen.has(r.id)) problems.push(`id "${r.id}" is used twice`);
      if (!isObj(r.title) || !isText(r.title.en) || !isText(r.title.zhTW)) problems.push('title needs en and zhTW');
      if (!AVOIDS.includes(r.avoid)) problems.push('avoid must be none, advanced or beginner');
      if (!Array.isArray(r.points) || r.points.length < 2 || !r.points.every(isPoint)) problems.push('points must be two or more [lat, lon] pairs');
      if (problems.length) {
        errors.push(...problems.map((p) => `${at}: ${p}`));
        return;
      }
      seen.add(r.id as string);
      good.push(r as unknown as RecommendedRoute);
    });
    if (good.length) routes[resort] = good;
  }
  return { routes, errors };
}

/** One route after another as one route. */
export function joinRoutes(legs: Route[]): Route {
  const rank = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride'];
  const hardest = legs.map((l) => l.hardest).filter((h): h is NonNullable<Route['hardest']> => h !== null);
  return {
    steps: legs.flatMap((l) => l.steps),
    minutes: Math.round(legs.reduce((sum, l) => sum + l.minutes, 0) * 10) / 10,
    lengthM: legs.reduce((sum, l) => sum + l.lengthM, 0),
    lifts: legs.reduce((sum, l) => sum + l.lifts, 0),
    hardest: hardest.length ? hardest.reduce((a, b) => (rank.indexOf(b) > rank.indexOf(a) ? b : a)) : null,
    unknownRuns: legs.some((l) => l.unknownRuns),
  };
}

/**
 * A recommended route on the resort's graph, or the reasons it does not work:
 * a point too far from the graph, or a leg with no route on the runs it keeps to.
 * A beginner route must also be free of runs of unknown difficulty.
 */
export function resolveRecommended(graph: SkiGraph, r: RecommendedRoute): { route: Route | null; errors: string[] } {
  const errors: string[] = [];
  const nodes = r.points.map((p, i) => {
    const n = nearestNode(graph, p, SNAP_M);
    if (n === null) errors.push(`point ${i + 1} is more than ${SNAP_M} m from the ski graph`);
    return n;
  });
  if (errors.length) return { route: null, errors };
  const legs: Route[] = [];
  for (let i = 1; i < nodes.length; i++) {
    const leg = planRoute(graph, nodes[i - 1]!, nodes[i]!, r.avoid);
    if (!leg || leg.steps.length === 0) errors.push(`no route from point ${i} to point ${i + 1}${r.avoid === 'none' ? '' : ` on ${r.avoid === 'beginner' ? 'beginner runs' : 'runs below advanced'}`}`);
    else legs.push(leg);
  }
  if (errors.length) return { route: null, errors };
  const route = joinRoutes(legs);
  if (r.avoid === 'beginner' && route.unknownRuns) return { route: null, errors: ['a beginner route uses a run of unknown difficulty'] };
  return { route, errors: [] };
}

/** The recommended routes of every resort; empty when the file cannot be read. */
export async function loadRecommended(fetchFn: (url: string) => Promise<Response> = (u) => fetch(u)): Promise<RecommendedByResort> {
  try {
    const res = await fetchFn('./data/routes.json');
    return res.ok ? parseRecommended(await res.json()).routes : {};
  } catch {
    return {};
  }
}

/**
 * Everything wrong with routes.json: its shape, resorts without a ski graph, and
 * routes that do not work on their resort's graph. `graphOf` gives a resort's
 * saved graph, or null when it has none.
 */
export function validateRecommended(raw: unknown, graphOf: (resortId: string) => SkiGraph | null): string[] {
  const { routes, errors } = parseRecommended(raw);
  for (const [resort, list] of Object.entries(routes)) {
    const graph = graphOf(resort);
    if (!graph) {
      errors.push(`${resort}: has no ski graph in public/data/graph`);
      continue;
    }
    for (const r of list) errors.push(...resolveRecommended(graph, r).errors.map((e) => `${resort} "${r.id}": ${e}`));
  }
  return errors;
}
