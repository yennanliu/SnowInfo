import { computeNormals, type HistoryResponse } from './outlook';
import { fromNormalsFile, resortsToUpdate, seasonRanges, toNormalsFile } from './normals';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
function history(from: string, to: string): HistoryResponse {
  const time: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) time.push(d);
  return { daily: { time, snowfall_sum: time.map(() => 1), temperature_2m_max: time.map(() => 0), temperature_2m_min: time.map(() => -10) } };
}

describe('normals files', () => {
  const normals = computeNormals(history('2016-10-01', '2026-05-31'), 2026)!;

  it('round-trips through the saved form', () => {
    const file = JSON.parse(JSON.stringify(toNormalsFile('furano', 2026, normals, '2026-12-07T00:00:00Z')));
    expect(fromNormalsFile(file, 'furano', 2026)).toEqual(normals);
  });

  it('ignores files for another resort or season, or that are damaged', () => {
    const file = toNormalsFile('furano', 2026, normals, '2026-12-07T00:00:00Z');
    expect(fromNormalsFile(file, 'zao', 2026)).toBeNull();
    expect(fromNormalsFile(file, 'furano', 2027)).toBeNull();
    expect(fromNormalsFile({ ...file, snow: file.snow.slice(1) }, 'furano', 2026)).toBeNull();
    expect(fromNormalsFile(null, 'furano', 2026)).toBeNull();
  });
});

describe('seasonRanges', () => {
  it('covers the ten seasons before this one, October to May', () => {
    const r = seasonRanges(2026);
    expect(r).toHaveLength(10);
    expect(r[0]).toEqual(['2016-10-01', '2017-05-31']);
    expect(r[9]).toEqual(['2025-10-01', '2026-05-31']);
  });
});

describe('resortsToUpdate', () => {
  it('fills missing and old files, detail pages first, up to a limit', () => {
    const existing = new Map([['a', 2026], ['b', 2025]]);
    expect(resortsToUpdate(['a', 'b', 'c', 'd', 'e'], existing, 2026, new Set(['d']), 3)).toEqual(['d', 'b', 'c']);
  });
});
