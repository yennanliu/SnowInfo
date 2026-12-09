import type { PisteData } from './pistes';
import { filterRuns, lineLengthM, runLevel, trailLifts, trailRuns, trailStats } from './trailMap';

// 0.001° of latitude is about 111 m.
const north = (lat: number, steps: number): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => [lat + i * 0.001, 141.2]);

const data: PisteData = {
  runs: [
    { name: 'パノラマ', difficulty: 'easy', line: north(43, 5) },
    { name: 'パノラマ', difficulty: 'intermediate', line: north(43.01, 3) },
    { name: '北かべ', difficulty: 'expert', line: north(43.02, 10) },
    { difficulty: 'easy', line: north(43.03, 2) },
    { name: 'Park', difficulty: 'freeride', line: north(43.04, 1) },
  ],
  lifts: [
    { type: 'chair_lift', line: north(43.05, 2) },
    { name: 'Gondola', type: 'gondola', line: north(43.06, 20) },
    { name: 'Pair 1', type: 'chair_lift', line: north(43.07, 4) },
  ],
};

describe('lineLengthM', () => {
  it('adds up the segments', () => {
    expect(lineLengthM(north(43, 10))).toBeCloseTo(1112, -1);
    expect(lineLengthM([[43, 141]])).toBe(0);
  });
});

describe('runLevel', () => {
  it('groups OSM difficulties as the legend does', () => {
    expect(runLevel('novice')).toBe('easy');
    expect(runLevel('expert')).toBe('advanced');
    expect(runLevel('freeride')).toBe('other');
    expect(runLevel('unknown')).toBe('other');
  });
});

describe('trailRuns', () => {
  it('joins the pieces of a named run, takes the hardest level, and skips unnamed runs', () => {
    const runs = trailRuns(data);
    expect(runs.map((r) => [r.name, r.level, r.idx])).toEqual([
      ['パノラマ', 'intermediate', [0, 1]],
      ['北かべ', 'advanced', [2]],
      ['Park', 'other', [4]],
    ]);
    expect(runs[0]!.lengthM).toBeCloseTo(890, -1);
  });

  it('sorts by level, then longest first', () => {
    const runs = trailRuns({ runs: [
      { name: 'A', difficulty: 'easy', line: north(43, 1) },
      { name: 'B', difficulty: 'easy', line: north(43, 5) },
      { name: 'C', difficulty: 'advanced', line: north(43, 9) },
    ], lifts: [] });
    expect(runs.map((r) => r.name)).toEqual(['B', 'A', 'C']);
  });

  it('attaches the official course whose name matches', () => {
    const runs = trailRuns(data, [{ name: '北かべコース', nameEn: 'Kitakabe', nameZhTW: '北壁' }]);
    expect(runs.find((r) => r.name === '北かべ')?.course?.nameZhTW).toBe('北壁');
    expect(runs.find((r) => r.name === 'パノラマ')?.course).toBeUndefined();
  });
});

describe('trailLifts', () => {
  it('lists named lifts first, longest first, with their type', () => {
    expect(trailLifts(data).map((l) => [l.name, l.type])).toEqual([
      ['Gondola', 'gondola'],
      ['Pair 1', 'chair_lift'],
      [undefined, 'chair_lift'],
    ]);
  });
});

describe('trailStats', () => {
  it('counts named runs and lifts and sums kilometres per level, unnamed runs included', () => {
    const s = trailStats(data, trailRuns(data));
    expect(s.runs).toBe(3);
    expect(s.lifts).toBe(3);
    expect(s.kmByLevel).toEqual({ easy: 0.8, intermediate: 0.3, advanced: 1.1, other: 0.1 });
    expect(s.totalKm).toBe(2.3);
    expect(s.longest?.name).toBe('北かべ');
  });

  it('has no longest run when none is named', () => {
    expect(trailStats({ runs: [], lifts: [] }, []).longest).toBeUndefined();
  });
});

describe('filterRuns', () => {
  const runs = trailRuns(data, [{ name: '北かべ', nameEn: 'North Face', nameZhTW: '北壁' }]);
  it('matches mapped and official names in any language, folding kana', () => {
    expect(filterRuns(runs, 'north').map((r) => r.name)).toEqual(['北かべ']);
    expect(filterRuns(runs, '北壁').map((r) => r.name)).toEqual(['北かべ']);
    expect(filterRuns(runs, 'ぱのらま').map((r) => r.name)).toEqual(['パノラマ']);
    expect(filterRuns(runs, '  ')).toHaveLength(3);
  });
});
