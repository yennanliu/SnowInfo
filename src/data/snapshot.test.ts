import { readConditionsById } from './conditionsShape';
import { HISTORY_COLUMNS, historyRows, mergeHistory, snapshotJson, snapshotUsable, type Snapshot } from './snapshot';
import { makeResort } from '../test/fixtures';
import type { Conditions } from '../types';

const NOW = new Date('2026-12-07T00:30:00Z'); // 09:30 in Japan
const cond = (snowDepthCm: number): Conditions => ({
  snowDepthCm, snowfall7dCm: 24.4, forecast3dCm: 6.2, tempC: -4.2, fetchedAt: NOW.toISOString(),
  daily: [
    { date: '2026-12-06', cm: 3, kind: 'past' },
    { date: '2026-12-07', cm: 9, kind: 'today' },
  ],
});

describe('historyRows', () => {
  const resorts = [
    makeResort({ id: 'furano', season: { plannedOpen: '2026-11-28', plannedClose: '2027-05-05', approximate: false } }),
    makeResort({ id: 'biei' }),
  ];

  it('makes one row per resort with weather, dated in Japan time, with the computed status', () => {
    const rows = historyRows(resorts, { furano: cond(42) }, {}, NOW);
    expect(rows).toEqual([
      {
        date: '2026-12-07', id: 'furano', status: 'open', snow_depth_cm: '42', snowfall_today_cm: '9',
        snowfall_7d_cm: '24.4', forecast_3d_cm: '6.2', temp_c: '-4.2', fetched_at: '2026-12-07T00:30:00.000Z',
      },
    ]);
    expect(Object.keys(rows[0]!)).toEqual([...HISTORY_COLUMNS]);
  });
});

describe('mergeHistory', () => {
  const row = (date: string, id: string, depth: string) => ({
    date, id, status: 'open', snow_depth_cm: depth, snowfall_today_cm: '0', snowfall_7d_cm: '0',
    forecast_3d_cm: '0', temp_c: '0', fetched_at: `${date}T00:00:00.000Z`,
  });

  it('writes a header and rows sorted by date, then id', () => {
    const csv = mergeHistory('', [row('2026-12-07', 'furano', '42'), row('2026-12-06', 'biei', '10')]);
    expect(csv.split('\n')).toEqual([
      HISTORY_COLUMNS.join(','),
      '2026-12-06,biei,open,10,0,0,0,0,2026-12-06T00:00:00.000Z',
      '2026-12-07,furano,open,42,0,0,0,0,2026-12-07T00:00:00.000Z',
      '',
    ]);
  });

  it('replaces a resort\'s row for the same day and keeps other days', () => {
    const first = mergeHistory('', [row('2026-12-06', 'furano', '30'), row('2026-12-07', 'furano', '40')]);
    const second = mergeHistory(first, [row('2026-12-07', 'furano', '45')]);
    expect(second.trim().split('\n').slice(1).map((l) => l.split(',')[3])).toEqual(['30', '45']);
  });
});

describe('snapshotUsable', () => {
  const snap = (fetchedAt: string, ids: string[]): Snapshot => ({
    fetchedAt, source: 'open-meteo', conditions: Object.fromEntries(ids.map((id) => [id, cond(1)])),
  });

  it('accepts a recent snapshot covering every resort', () => {
    expect(snapshotUsable(snap('2026-12-06T22:00:00Z', ['a', 'b']), ['a', 'b'], NOW)).toBe(true);
  });

  it('rejects an old snapshot, one missing a resort, or one from the future', () => {
    expect(snapshotUsable(snap('2026-12-06T20:00:00Z', ['a', 'b']), ['a', 'b'], NOW)).toBe(false);
    expect(snapshotUsable(snap('2026-12-06T22:00:00Z', ['a']), ['a', 'b'], NOW)).toBe(false);
    expect(snapshotUsable(snap('2026-12-07T02:00:00Z', ['a', 'b']), ['a', 'b'], NOW)).toBe(false);
  });
});

describe('snapshotJson', () => {
  const c = (depth: number, tempC = -3): Conditions => ({
    snowDepthCm: depth, snowfall7dCm: 1, forecast3dCm: 2, daily: [{ date: '2026-12-07', cm: 1, kind: 'today' }], tempC, fetchedAt: '2026-12-07T00:00:00.000Z',
  });

  it('writes one resort per line, sorted by id, so diffs stay readable', () => {
    const text = snapshotJson('2026-12-07T00:00:00.000Z', { teine: c(40), furano: c(80) });
    const lines = text.split('\n');
    expect(lines[0]).toBe('{');
    expect(lines.filter((l) => l.startsWith('    "')).map((l) => l.slice(5, l.indexOf('"', 5)))).toEqual(['furano', 'teine']);
    expect(text.endsWith('}\n')).toBe(true);
  });

  it('reads back as the same snapshot, through the checks the site runs', () => {
    const conditions = { furano: c(80), teine: c(40, Number.NaN) };
    const parsed = JSON.parse(snapshotJson('2026-12-07T00:00:00.000Z', conditions)) as Snapshot;
    expect(parsed.fetchedAt).toBe('2026-12-07T00:00:00.000Z');
    expect(parsed.source).toBe('open-meteo');
    expect(readConditionsById(parsed.conditions)).toEqual(conditions);
  });
});
