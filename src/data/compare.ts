/** Comparing resorts side by side: the selection, its link, and the facts set next to each other. */
import type { BusRoute, ResortDetails } from './details';

export const MAX_COMPARE = 4;
export const COMPARE_KEY = 'snowinfo:compare';
export const COMPARE_PATH = '#/compare';
/** Where the bus and distance rows are measured from. */
export const SAPPORO = { lat: 43.0687, lon: 141.3508 };
const SAPPORO_STOPS = /sapporo|札幌|susukino|odori|makomanai/i;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const clean = (ids: unknown[]): string[] =>
  [...new Set(ids.filter((x): x is string => typeof x === 'string' && x.trim() !== ''))].slice(0, MAX_COMPARE);

export function toggleCompare(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  return ids.length >= MAX_COMPARE ? ids : [...ids, id];
}

export function readCompare(storage: StorageLike | null): string[] {
  try {
    const v: unknown = JSON.parse(storage?.getItem(COMPARE_KEY) ?? '[]');
    return Array.isArray(v) ? clean(v) : [];
  } catch {
    return [];
  }
}

export function writeCompare(storage: StorageLike | null, ids: string[]): void {
  try {
    storage?.setItem(COMPARE_KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked: the link still carries the selection.
  }
}

export const compareHref = (ids: string[]) => (ids.length ? `${COMPARE_PATH}?ids=${ids.map(encodeURIComponent).join(',')}` : COMPARE_PATH);

export function compareIdsFromQuery(query: string): string[] {
  const ids = new URLSearchParams(query).get('ids');
  return ids ? clean(ids.split(',')) : [];
}

/** The cheapest adult day pass. */
export function dayPass(d: ResortDetails | null): { yen: number; season: string | null } | null {
  const prices = (d?.tickets?.rows ?? []).filter((r) => r.type === 'day' && r.adult).map((r) => r.adult!);
  return prices.length ? { yen: Math.min(...prices), season: d?.tickets?.season ?? null } : null;
}

/** The cheapest bus from central Sapporo: free ones first, then by adult fare. */
export function sapporoBus(d: ResortDetails | null): BusRoute | null {
  const routes = (d?.bus?.routes ?? []).filter((r) => SAPPORO_STOPS.test(`${r.from.en} ${r.from.zhTW}`));
  const cost = (r: BusRoute) => (r.free ? 0 : r.adult ?? Number.POSITIVE_INFINITY);
  return routes.sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

export function straightKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}
