import { DEFAULT_FILTERS, type ResortView } from './filters';
import { deepestSnow, lastChecked, openSummary } from './stats';
import { makeResort } from './test/fixtures';
import type { Conditions, SnowStatus } from './types';

const cond = (snowDepthCm: number): Conditions => ({
  snowDepthCm, snowfall7dCm: 0, forecast3dCm: 0, daily: [], tempC: -2, fetchedAt: '2026-12-07T03:00:00Z',
});
const view = (id: string, status: SnowStatus, extra: Partial<ResortView> = {}): ResortView => ({
  resort: makeResort({ id, name: { ja: id, en: id } }),
  status: { status, source: 'estimated' },
  conditions: null,
  ...extra,
});

const views = [
  view('a', 'open', { conditions: cond(120) }),
  view('b', 'open', { conditions: cond(80), resort: makeResort({ id: 'b', region: 'tohoku', checkedAt: '2026-12-09' }) }),
  view('c', 'no_snow', { conditions: cond(0) }),
  view('d', 'ready_to_open'),
];

describe('openSummary', () => {
  it('counts open resorts out of all that match the place and search filters', () => {
    expect(openSummary(views, DEFAULT_FILTERS)).toEqual({ open: 2, total: 4 });
    expect(openSummary(views, { ...DEFAULT_FILTERS, regions: ['hokkaido'] })).toEqual({ open: 1, total: 3 });
  });

  it('ignores the status chips, so the total stays the number of resorts in the area', () => {
    expect(openSummary(views, { ...DEFAULT_FILTERS, statuses: ['no_snow'] })).toEqual({ open: 2, total: 4 });
  });
});

describe('deepestSnow', () => {
  it('returns the resorts with the most snow first, skipping those with none', () => {
    expect(deepestSnow(views, 5).map((v) => v.resort.id)).toEqual(['a', 'b']);
    expect(deepestSnow(views, 1).map((v) => v.resort.id)).toEqual(['a']);
  });
});

describe('lastChecked', () => {
  it('is the newest checked date in the list', () => {
    expect(lastChecked(views)).toBe('2026-12-09');
    expect(lastChecked([])).toBeNull();
  });
});
