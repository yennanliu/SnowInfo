import type { ResortDetails } from './details';
import { compareHref, compareIdsFromQuery, dayPass, MAX_COMPARE, readCompare, sapporoBus, straightKm, toggleCompare, writeCompare } from './compare';

function storage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('the selection', () => {
  it('adds, removes and caps at four resorts', () => {
    let ids: string[] = [];
    for (const id of ['a', 'b', 'c', 'd', 'e']) ids = toggleCompare(ids, id);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
    expect(MAX_COMPARE).toBe(4);
    expect(toggleCompare(ids, 'b')).toEqual(['a', 'c', 'd']);
  });

  it('is kept in the browser, ignoring junk', () => {
    const s = storage();
    writeCompare(s, ['teine', 'kiroro']);
    expect(readCompare(s)).toEqual(['teine', 'kiroro']);
    expect(readCompare(storage({ 'snowinfo:compare': 'not json' }))).toEqual([]);
    expect(readCompare(storage({ 'snowinfo:compare': '[1,"x","x","y"]' }))).toEqual(['x', 'y']);
    expect(readCompare(null)).toEqual([]);
  });

  it('round-trips through the link', () => {
    expect(compareHref(['teine', 'kiroro'])).toBe('#/compare?ids=teine,kiroro');
    expect(compareIdsFromQuery('ids=teine,kiroro,teine,,a,b,c')).toEqual(['teine', 'kiroro', 'a', 'b']);
    expect(compareIdsFromQuery('')).toEqual([]);
  });
});

const details = (over: Partial<ResortDetails>): ResortDetails => ({ id: 'x', checkedAt: '2026-12-01', liveCams: [], courses: [], ...over });
const loc = { en: 'x', zhTW: 'x' };

describe('the facts compared', () => {
  it('finds the adult day pass and its season', () => {
    expect(dayPass(details({
      tickets: { season: '2026-27', source: 'https://x', rows: [
        { type: 'half', label: loc, adult: 4000 }, { type: 'day', label: loc, adult: 6800 }, { type: 'day', label: loc, adult: 6000 },
      ] },
    }))).toEqual({ yen: 6000, season: '2026-27' });
    expect(dayPass(details({ tickets: { source: 'https://x', rows: [{ type: 'day', label: loc }] } }))).toBeNull();
    expect(dayPass(null)).toBeNull();
  });

  it('finds the cheapest bus from Sapporo, free buses first', () => {
    const route = (from: string, adult?: number, free?: boolean) => ({
      operator: loc, from: { en: from, zhTW: from }, url: 'https://x', minutes: 60,
      ...(adult ? { adult } : {}), ...(free ? { free } : {}),
    });
    const bus = (routes: ReturnType<typeof route>[]) => details({ bus: { season: '2026-27', source: 'https://x', routes } });
    expect(sapporoBus(bus([route('Otaru', 500), route('Sapporo Station', 1800), route('Susukino', 1500)]))?.adult).toBe(1500);
    expect(sapporoBus(bus([route('Sapporo Station', 1800), route('Odori', undefined, true)]))?.free).toBe(true);
    expect(sapporoBus(bus([route('Otaru', 500)]))).toBeNull();
  });

  it('measures the straight-line distance', () => {
    expect(straightKm({ lat: 43.0687, lon: 141.3508 }, { lat: 43.0687, lon: 141.3508 })).toBe(0);
    expect(straightKm({ lat: 43.0687, lon: 141.3508 }, { lat: 43.0806, lon: 141.1964 })).toBeCloseTo(13, 0);
  });
});
