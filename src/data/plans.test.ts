import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPlans, sortPlans, validatePlans, type TripPlan } from './plans';

const plan = (over: Partial<TripPlan> = {}): TripPlan => ({
  id: 'sapporo-teine-2027-01-28',
  title: { en: 'Teine', zhTW: '手稻' },
  resortIds: ['sapporo-teine'],
  start: '2027-01-28',
  end: '2027-02-03',
  skiDays: 5,
  sport: 'snowboard',
  skiStart: '2027-01-29',
  skiEnd: '2027-02-02',
  people: 2,
  sharedRoom: true,
  base: { en: 'Sapporo', zhTW: '札幌' },
  costPerPerson: { low: 55801, high: 75369, budget: 60000, currency: 'TWD', withFlights: true },
  version: 5,
  created: '2026-12-07',
  updated: '2026-12-08',
  checked: '2026-12-08',
  status: 'ready',
  lang: 'zh-TW',
  path: 'plans/sapporo-teine-2027-01-28/',
  ...over,
});
const ids = new Set(['sapporo-teine', 'sapporo-kokusai']);
const always = () => true;

describe('validatePlans', () => {
  it('accepts a valid list', () => {
    expect(validatePlans([plan()], ids, always)).toEqual([]);
  });

  it('reports each problem with its index', () => {
    const bad = { ...plan({ id: 'Bad Id', resortIds: ['nope'], end: '2027-01-01', version: 0, status: 'maybe' as never }), lang: 'ja' };
    const errors = validatePlans([plan(), bad, plan()], ids, always);
    expect(errors).toEqual(expect.arrayContaining([
      '[1]: id must be lowercase words joined by "-"',
      '[1]: unknown resort "nope"',
      '[1]: end is before start',
      '[1]: version must be a whole number above 0',
      expect.stringMatching(/^\[1\]: status must be one of draft, ready/),
      '[1]: lang must be en or zh-TW',
      '[1]: path must be "plans/Bad Id/"',
      '[2]: duplicate id "sapporo-teine-2027-01-28"',
    ]));
  });

  it('checks the conditions: sport, slope days inside the trip, shared room', () => {
    expect(validatePlans([plan({ sport: 'sled' as never, sharedRoom: 'yes' as never })], ids, always)).toEqual([
      '[0]: sport must be one of ski, snowboard, both',
      '[0]: sharedRoom must be true or false',
    ]);
    expect(validatePlans([plan({ skiStart: '2027-01-27' })], ids, always)).toEqual(['[0]: skiStart and skiEnd must be in order, within start and end']);
    expect(validatePlans([plan({ skiStart: '2027-02-02', skiEnd: '2027-01-29' })], ids, always)).toEqual(['[0]: skiStart and skiEnd must be in order, within start and end']);
    expect(validatePlans([plan({ skiEnd: 'soon' })], ids, always)).toEqual(['[0]: skiEnd must be YYYY-MM-DD']);
  });

  it('needs the plan page to exist and the cost range in order', () => {
    expect(validatePlans([plan()], ids, () => false)).toEqual(['[0]: no page at public/plans/sapporo-teine-2027-01-28/index.html']);
    const c = { low: 2, high: 1, currency: 'TWD', withFlights: true };
    expect(validatePlans([plan({ costPerPerson: c })], ids, always)).toEqual(['[0]: costPerPerson needs low <= high, currency and withFlights']);
    expect(validatePlans({}, ids, always)).toEqual(['plans.json must be a JSON array']);
  });

  it('accepts the published list', () => {
    const data = JSON.parse(readFileSync(resolve('public/data/plans.json'), 'utf8')) as TripPlan[];
    const known = new Set(data.flatMap((p) => p.resortIds));
    expect(validatePlans(data, known, always)).toEqual([]);
  });
});

describe('loadPlans', () => {
  it('returns the newest update first', async () => {
    const list = [plan({ id: 'a', updated: '2026-12-07' }), plan({ id: 'b', updated: '2026-12-09' })];
    const plans = await loadPlans(async () => new Response(JSON.stringify(list)));
    expect(plans.map((p) => p.id)).toEqual(['b', 'a']);
  });

  it('fails on a bad response', async () => {
    await expect(loadPlans(async () => new Response('', { status: 404 }))).rejects.toThrow('HTTP 404');
  });

  it('breaks ties by start date, then id', () => {
    const list = [plan({ id: 'c', start: '2027-02-01' }), plan({ id: 'b' }), plan({ id: 'a' })];
    expect(sortPlans(list).map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
});
