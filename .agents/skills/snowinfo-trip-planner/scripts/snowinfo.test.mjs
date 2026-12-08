// Tests for the trip-planner helper. Run by the repository's `npm test` (Vitest).
import { describe, expect, it } from 'vitest';
import { computeStatus as siteStatus } from '../../../../src/data/status';
import {
  audit, busesFrom, transfers, transfersMarkdown, computeStatus, dayCost, dayPass, distanceKm, find, normalsIndex, parseArgs, parsePlace, seasonOf, seasonOn, typicalOn,
} from './snowinfo.mjs';

const season = { plannedOpen: '2026-12-10', plannedClose: '2027-03-31', approximate: false };
const resort = (id, over = {}) => ({
  id, name: { ja: id, en: `${id} Ski Area`, zhTW: `${id}滑雪場` }, region: 'hokkaido', prefecture: 'Hokkaido',
  municipality: { en: 'Sapporo City', ja: '札幌市' }, location: { lat: 43.07, lon: 141.15 }, availability: 'planned',
  season, seasonNote: 'Dec 10 to Mar 31', listedOn: [], links: { official: `https://${id}.example/` }, checkedAt: '2026-12-01', ...over,
});
const details = (over = {}) => ({
  id: 'x', checkedAt: '2026-12-01', liveCams: [], courses: [],
  tickets: {
    season: '2026-27', source: 'https://x.example/price',
    rows: [
      { type: 'day', label: { en: '1-day pass', zhTW: '一日券' }, adult: 6000, child: 3000 },
      { type: 'day', label: { en: '1-day pass (spring)', zhTW: '一日券（春季）' }, adult: 4000 },
    ],
  },
  bus: {
    season: '2026-27', source: 'https://x.example/access',
    routes: [
      { operator: { en: 'Tour', zhTW: 'Tour' }, from: { en: 'Sapporo hotels', zhTW: '札幌' }, adult: 5000, fareType: 'package', url: 'https://t.example' },
      { operator: { en: 'Chuo Bus', zhTW: '中央' }, from: { en: 'Sapporo Station', zhTW: '札幌站' }, adult: 1000, minutes: 60, reservation: true, url: 'https://b.example' },
      { operator: { en: 'Airport', zhTW: '機場' }, from: { en: 'New Chitose Airport', zhTW: '新千歲機場' }, adult: 2500, url: 'https://a.example' },
    ],
  },
  ...over,
});
const cond = (snowDepthCm, snowfall7dCm = 0) => ({ snowDepthCm, snowfall7dCm, forecast3dCm: 5, tempC: -3, daily: [] });

const loader = ({ resorts, conditions = {}, det = {}, normals = {}, overrides = [] }) => ({
  resorts: async () => resorts,
  conditions: async () => ({ fetchedAt: '2026-12-07T02:00:00Z', conditions }),
  overrides: async () => overrides,
  details: async (id) => det[id] ?? null,
  normals: async (id) => normals[id] ?? null,
  pistes: async () => null,
});

describe('status', () => {
  it('matches the website rules', () => {
    const cases = [
      [resort('a'), cond(40), null, '2026-12-15'],
      [resort('a'), cond(40), null, '2026-12-01'],
      [resort('a'), cond(3, 12), null, '2026-12-01'],
      [resort('a'), cond(0), null, '2026-11-20'],
      [resort('a'), cond(0), null, '2026-09-01'],
      [resort('a'), cond(50), null, '2027-04-10'],
      [resort('a', { availability: 'not_operating' }), cond(50), null, '2027-01-10'],
      [resort('a', { season: null }), cond(8), null, '2027-01-10'],
      [resort('a', { season: null }), null, null, '2027-01-10'],
      [resort('a'), null, null, '2026-12-20'],
      [resort('a'), cond(0), { resortId: 'a', status: 'open', sourceUrl: 'https://x', updatedAt: '2026-12-05' }, '2026-12-07'],
      [resort('a'), cond(0), { resortId: 'a', status: 'open', sourceUrl: 'https://x', updatedAt: '2026-11-01' }, '2026-12-07'],
    ];
    for (const [r, c, o, today] of cases) expect(computeStatus(r, c, o, today)).toEqual(siteStatus(r, c, o, today));
  });

  it('says where a trip date falls in the season', () => {
    expect(seasonOn(resort('a'), '2027-01-10')).toMatch(/^in planned season/);
    expect(seasonOn(resort('a'), '2026-12-01')).toMatch(/^before planned opening/);
    expect(seasonOn(resort('a', { season: null }), '2027-01-10')).toBe('dates not announced');
  });
});

describe('places, prices and buses', () => {
  it('reads bases and coordinates, and rejects unknown places', () => {
    expect(parsePlace('sapporo').name).toBe('Sapporo Station');
    expect(parsePlace('42.86, 140.70')).toMatchObject({ lat: 42.86, lon: 140.7 });
    expect(parsePlace('tokyo').name).toBe('Tokyo Station');
    expect(parsePlace('echigo-yuzawa').bus.test('越後湯沢駅')).toBe(true);
    expect(() => parsePlace('atlantis')).toThrow(/Unknown place/);
    expect(Math.round(distanceKm(parsePlace('sapporo'), parsePlace('new-chitose')))).toBe(43);
  });

  it('takes the regular day pass, not a spring price', () => {
    expect(dayPass(details())).toMatchObject({ adult: 6000, season: '2026-27' });
    expect(dayPass(details({ tickets: undefined }))).toBeNull();
  });

  it('lists buses from a base, regular fares before tour packages', () => {
    const b = busesFrom(details(), parsePlace('sapporo'));
    expect(b.map((x) => x.operator)).toEqual(['Chuo Bus', 'Tour']);
    expect(busesFrom(details(), parsePlace('new-chitose')).map((x) => x.adult)).toEqual([2500]);
    expect(busesFrom(details(), parsePlace('43,141'))).toEqual([]);
  });

  it('adds a return bus to the day cost, but not a tour package', () => {
    const pass = dayPass(details());
    const [regular, pkg] = busesFrom(details(), parsePlace('sapporo'));
    expect(dayCost(pass, regular)).toMatchObject({ total: 8000, includesBus: true });
    expect(dayCost(pass, pkg)).toMatchObject({ total: 6000, includesBus: false });
    expect(dayCost(pass, undefined).total).toBe(6000);
  });
});

describe('typical weather', () => {
  it('indexes normals from October 1 of the season', () => {
    expect(seasonOf('2027-02-10')).toBe('2026-27');
    expect(normalsIndex('2026-10-01')).toBe(0);
    expect(normalsIndex('2027-02-10')).toBe(132);
    const n = { seasons: 10, snow: Array(243).fill(2), tMax: Array(243).fill(-3), tMin: Array(243).fill(-10), cumMean: Array(243).fill(100), cumMin: Array(243).fill(60), cumMax: Array(243).fill(150) };
    expect(typicalOn(n, '2027-02-10')).toMatchObject({ weekSnowfallCm: 14, seasonSnowfallSoFarCm: { mean: 100 }, tMaxC: -3 });
    expect(typicalOn(n, '2027-07-01')).toBeNull();
  });
});

describe('find', () => {
  const load = loader({
    resorts: [
      resort('near', { profile: { source: 'official', fit: { firstTimer: 3, snowplough: 3, sTurns: 2, carving: 1, steeps: 0, expert: 0 }, features: ['night'] } }),
      resort('far', { location: { lat: 43.7, lon: 142.4 }, profile: { source: 'osm', fit: { firstTimer: 1, snowplough: 2, sTurns: 3, carving: 3, steeps: 3, expert: 2 }, features: ['powder'] } }),
      resort('bare'),
    ],
    conditions: { near: cond(40), far: cond(80, 30) },
    det: { near: details(), far: details({ bus: undefined, tickets: { season: '2025-26', source: 'x', rows: [{ type: 'day', label: { en: 'Day', zhTW: '一日' }, adult: 5000 }] } }) },
  });

  it('filters by level and feature, and sorts by snow by default', async () => {
    expect((await find(load, { today: '2026-12-15' })).resorts.map((r) => r.id)).toEqual(['far', 'near', 'bare']);
    expect((await find(load, { today: '2026-12-15', level: ['firstTimer'] })).resorts.map((r) => r.id)).toEqual(['near']);
    expect((await find(load, { today: '2026-12-15', feature: ['powder'] })).resorts.map((r) => r.id)).toEqual(['far']);
  });

  it('works out distance, bus and day cost from a base', async () => {
    const res = await find(load, { today: '2026-12-15', from: 'sapporo', sort: 'cost' });
    // near's ¥8,000 includes the bus; far's ¥5,000 is the pass alone, so it ranks after.
    expect(res.resorts.map((r) => r.id)).toEqual(['near', 'far', 'bare']);
    const near = res.resorts.find((r) => r.id === 'near');
    expect(near).toMatchObject({ bus: { adult: 1000, reservation: true }, dayCost: { total: 8000 } });
    expect((await find(load, { today: '2026-12-15', from: 'sapporo', maxKm: 50 })).resorts.map((r) => r.id)).toEqual(['near', 'bare']);
    expect((await find(load, { today: '2026-12-15', maxDayPass: 5500 })).resorts.map((r) => r.id)).toEqual(['far']);
  });
});

describe('audit', () => {
  it('grades each field, flagging old prices, packages and estimated status', async () => {
    const load = loader({
      resorts: [resort('a', { profile: { source: 'osm', features: [] } })],
      conditions: { a: cond(40) },
      det: { a: details({ bus: { ...details().bus, season: '2025-26' } }) },
    });
    const a = await audit(load, 'a', { today: '2026-12-07' });
    const grade = (f) => a.checks.find((c) => c.field === f).grade;
    expect(grade('Open / closed status')).toBe('low');
    expect(grade('Ticket prices')).toBe('high');
    expect(grade('Bus routes and fares')).toBe('low');
    expect(a.checks.find((c) => c.field === 'Bus routes and fares').why).toMatch(/1 sold as tour packages/);
    expect(grade('Level fit and features')).toBe('low');
    expect(grade('Hotels')).toBe('missing');
    expect(a.overall).toBeGreaterThan(0);
    await expect(audit(load, 'nope')).rejects.toThrow(/No resort/);
  });
});

describe('parseArgs', () => {
  it('splits lists, reads numbers and rejects unknown values', () => {
    expect(parseArgs(['find', '--level', 'firstTimer,carving', '--max-km', '40', '--open'])).toMatchObject({ _: ['find'], level: ['firstTimer', 'carving'], maxKm: 40, open: true });
    expect(() => parseArgs(['find', '--level', 'pro'])).toThrow(/Unknown level/);
    expect(() => parseArgs(['find', '--date', 'next week'])).toThrow(/YYYY-MM-DD/);
  });
});

describe('makeLoader', () => {
  it('treats a 404 or an HTML page as a missing file', async () => {
    const { makeLoader } = await import('./snowinfo.mjs');
    const fetchFn = async (url) =>
      url.endsWith('resorts.json') ? new Response('[]', { headers: { 'content-type': 'application/json' } })
        : url.includes('details/a') ? new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
          : new Response('', { status: 404 });
    const load = makeLoader('https://x.example/data/', fetchFn);
    expect(await load.resorts()).toEqual([]);
    expect(await load.details('a')).toBeNull();
    expect(await load.details('b')).toBeNull();
  });
});

describe('transfers', () => {
  const file = {
    checkedAt: '2026-12-07',
    routes: [
      { from: 'new-chitose', to: 'sapporo', mode: 'bus', operator: { en: 'Airport bus', zhTW: '機場巴士' }, stops: { en: 'Sapporo Station', zhTW: '札幌站' }, adult: 1500, child: 750, note: { en: 'One way', zhTW: '單程' }, sources: ['https://bus.example'] },
      { from: 'new-chitose', to: 'sapporo', mode: 'train', operator: { en: 'JR', zhTW: 'JR' }, stops: { en: 'Sapporo', zhTW: '札幌' }, adult: 1230, reserved: 2230, note: { en: 'One way', zhTW: '單程' }, sources: ['https://jr.example'] },
    ],
  };
  const load = { transfers: async () => file };

  it('lists the saved fares, filtered by place', async () => {
    expect((await transfers(load, {})).routes).toHaveLength(2);
    expect((await transfers(load, { from: 'sapporo' })).routes).toHaveLength(2);
    expect((await transfers(load, { from: 'otaru' })).routes).toEqual([]);
    const md = transfersMarkdown(await transfers(load, {}));
    expect(md).toContain('| New Chitose Airport → Sapporo Station | Airport bus | Sapporo Station | ¥1,500 | ¥750 |');
    expect(md).toContain('¥1,230 (reserved ¥2,230)');
    expect(transfersMarkdown(await transfers({ transfers: async () => null }, {}))).toMatch(/^No transfers saved/);
  });

  it('reads the real file', async () => {
    const { makeLoader } = await import('./snowinfo.mjs');
    const t = await transfers(makeLoader(`${process.cwd()}/public/data/`), { from: 'new-chitose' });
    expect(t.routes.map((r) => r.mode).sort()).toEqual(['bus', 'train']);
    for (const r of t.routes) {
      expect(r.adult).toBeGreaterThan(0);
      expect(r.sources.every((u) => /^https:\/\//.test(u))).toBe(true);
      expect(r.operator.zhTW && r.note.zhTW && r.stops.zhTW).toBeTruthy();
    }
  });
});
