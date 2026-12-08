import { elevationUrl, endpoints, levelPoints, parseLevelsFile, pickLevels, MIN_VERTICAL_M } from './levels';
import type { PisteData } from './pistes';

const pistes: PisteData = {
  lifts: [
    { type: 'gondola', line: [[43.1, 141.1], [43.11, 141.12], [43.12, 141.14]] },
    { type: 'chair_lift', line: [[43.12, 141.14], [43.13, 141.15]] },
    { type: 'station', line: [[43.2, 141.2]] },
  ],
  runs: [{ difficulty: 'easy', line: [[43.0, 141.0], [43.05, 141.05]] }],
};

describe('endpoints', () => {
  it('uses the two ends of every lift, without repeats', () => {
    expect(endpoints(pistes)).toEqual({ from: 'lifts', points: [[43.1, 141.1], [43.12, 141.14], [43.13, 141.15]] });
  });

  it('falls back to the ends of runs when there are no lifts', () => {
    expect(endpoints({ lifts: [], runs: pistes.runs })).toEqual({ from: 'runs', points: [[43.0, 141.0], [43.05, 141.05]] });
    expect(endpoints({ lifts: [], runs: [] })).toEqual({ from: 'runs', points: [] });
  });
});

describe('pickLevels', () => {
  it('takes the lowest point as the base and the highest as the summit', () => {
    expect(pickLevels([[43.1, 141.1], [43.12, 141.14], [43.13, 141.15]], [210.4, 640, 1020.6])).toEqual({
      base: { lat: 43.1, lon: 141.1, m: 210 },
      summit: { lat: 43.13, lon: 141.15, m: 1021 },
    });
  });

  it('skips hills too small for two levels to differ, and missing heights', () => {
    expect(pickLevels([[1, 1], [2, 2]], [100, 100 + MIN_VERTICAL_M - 1])).toBeNull();
    expect(pickLevels([[1, 1], [2, 2], [3, 3]], [Number.NaN, 300, 900])).toEqual({
      base: { lat: 2, lon: 2, m: 300 },
      summit: { lat: 3, lon: 3, m: 900 },
    });
    expect(pickLevels([], [])).toBeNull();
  });
});

describe('levelPoints', () => {
  const file = parseLevelsFile({
    source: 'open-meteo-elevation', generatedAt: '2026-12-07T00:00:00Z',
    resorts: { a: { from: 'lifts', base: { lat: 1, lon: 1, m: 200 }, summit: { lat: 2, lon: 2, m: 900 } } },
  });

  it('prefers the official base and top heights to the elevation model', () => {
    expect(levelPoints({ id: 'a', elevation: { base: 180, top: 1000 } }, file)).toEqual({
      base: { lat: 1, lon: 1, m: 180 },
      summit: { lat: 2, lon: 2, m: 1000 },
    });
    expect(levelPoints({ id: 'a' }, file)?.summit.m).toBe(900);
    expect(levelPoints({ id: 'b' }, file)).toBeNull();
  });

  it('rejects a malformed file', () => {
    expect(parseLevelsFile({ resorts: { a: { base: { lat: 1 } } } }).resorts).toEqual({});
    expect(parseLevelsFile(null).resorts).toEqual({});
  });
});

it('builds an elevation API request', () => {
  expect(elevationUrl([[43.1, 141.1], [43.2, 141.2]])).toBe(
    'https://api.open-meteo.com/v1/elevation?latitude=43.1,43.2&longitude=141.1,141.2',
  );
});
