/**
 * Trip plans published on the site: public/data/plans.json lists them, and each
 * plan is a self-contained HTML page under public/plans/<id>/index.html.
 */

export const PLAN_SPORTS = ['ski', 'snowboard', 'both'] as const;
export type PlanSport = (typeof PLAN_SPORTS)[number];

export const PLAN_STATUSES = ['draft', 'ready', 'booked', 'done'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export interface TripPlan {
  id: string;
  title: { en: string; zhTW: string };
  resortIds: string[];
  /** First and last day of the trip, YYYY-MM-DD. */
  start: string;
  end: string;
  skiDays: number;
  /** The trip's conditions: skis or snowboard, the first and last day on the slopes (YYYY-MM-DD), how many people, and whether they share one room. */
  sport: PlanSport;
  skiStart: string;
  skiEnd: string;
  people: number;
  sharedRoom: boolean;
  base: { en: string; zhTW: string };
  /** Total per person, in the plan's currency, from its cost table. */
  costPerPerson: { low: number; high: number; budget?: number; currency: string; withFlights: boolean };
  version: number;
  /** When the first version was written, when this version was, and when its prices were checked. */
  created: string;
  updated: string;
  checked: string;
  status: PlanStatus;
  /** Language the plan is written in. */
  lang: 'en' | 'zh-TW';
  /** Folder of the plan page, relative to the site root, ending in "/". */
  path: string;
}

export const PLANS_URL = './data/plans.json';

/** The published plans, most recently updated first. */
export async function loadPlans(fetchFn: (url: string) => Promise<Response> = (u) => fetch(u)): Promise<TripPlan[]> {
  const res = await fetchFn(PLANS_URL);
  if (!res.ok) throw new Error(`plans.json: HTTP ${res.status}`);
  return sortPlans((await res.json()) as TripPlan[]);
}

export function sortPlans(plans: TripPlan[]): TripPlan[] {
  return [...plans].sort((a, b) => b.updated.localeCompare(a.updated) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isText = (v: unknown) => isObject(v) && typeof v.en === 'string' && v.en !== '' && typeof v.zhTW === 'string' && v.zhTW !== '';
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) > 0;

/**
 * Checks public/data/plans.json. `hasPage(path)` says whether the plan's
 * index.html exists. Returns problems; empty when valid.
 */
export function validatePlans(data: unknown, resortIds: ReadonlySet<string>, hasPage: (path: string) => boolean): string[] {
  if (!Array.isArray(data)) return ['plans.json must be a JSON array'];
  const errors: string[] = [];
  const seen = new Set<string>();
  data.forEach((p: unknown, i) => {
    const fail = (msg: string) => errors.push(`[${i}]: ${msg}`);
    if (!isObject(p)) return fail('must be an object');
    const id = typeof p.id === 'string' ? p.id : '';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail('id must be lowercase words joined by "-"');
    if (seen.has(id)) fail(`duplicate id "${id}"`);
    seen.add(id);
    if (!isText(p.title)) fail('title needs en and zhTW');
    if (!isText(p.base)) fail('base needs en and zhTW');
    if (!Array.isArray(p.resortIds) || p.resortIds.length === 0) fail('resortIds must list at least one resort');
    else for (const r of p.resortIds) if (!resortIds.has(String(r))) fail(`unknown resort "${String(r)}"`);
    for (const k of ['start', 'end', 'skiStart', 'skiEnd', 'created', 'updated', 'checked'] as const) if (!isDate(p[k])) fail(`${k} must be YYYY-MM-DD`);
    if (isDate(p.start) && isDate(p.end) && p.end < p.start) fail('end is before start');
    if (isDate(p.skiStart) && isDate(p.skiEnd) && isDate(p.start) && isDate(p.end) && !(p.start <= p.skiStart && p.skiStart <= p.skiEnd && p.skiEnd <= p.end)) {
      fail('skiStart and skiEnd must be in order, within start and end');
    }
    if (!(PLAN_SPORTS as readonly unknown[]).includes(p.sport)) fail(`sport must be one of ${PLAN_SPORTS.join(', ')}`);
    if (typeof p.sharedRoom !== 'boolean') fail('sharedRoom must be true or false');
    if (isDate(p.created) && isDate(p.updated) && p.updated < p.created) fail('updated is before created');
    for (const k of ['skiDays', 'people', 'version'] as const) if (!isCount(p[k])) fail(`${k} must be a whole number above 0`);
    const c = p.costPerPerson;
    if (!isObject(c) || typeof c.low !== 'number' || typeof c.high !== 'number' || c.low > c.high || typeof c.currency !== 'string' || typeof c.withFlights !== 'boolean') {
      fail('costPerPerson needs low <= high, currency and withFlights');
    }
    if (!(PLAN_STATUSES as readonly unknown[]).includes(p.status)) fail(`status must be one of ${PLAN_STATUSES.join(', ')}`);
    if (p.lang !== 'en' && p.lang !== 'zh-TW') fail('lang must be en or zh-TW');
    if (typeof p.path !== 'string' || p.path !== `plans/${id}/`) fail(`path must be "plans/${id}/"`);
    else if (!hasPage(p.path)) fail(`no page at public/${p.path}index.html`);
  });
  return errors;
}
