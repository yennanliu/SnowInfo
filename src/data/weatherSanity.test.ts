import type { Conditions } from '../types';
import { weatherProblems } from './weatherSanity';

const day = (cm: number, i: number) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, cm, kind: i < 7 ? 'past' : i === 7 ? 'today' : 'forecast' }) as Conditions['daily'][number];
const cond = (o: Partial<Conditions> = {}): Conditions => ({
  snowDepthCm: 40,
  snowfall7dCm: 20,
  forecast3dCm: 5,
  daily: Array.from({ length: 11 }, (_, i) => day(2, i)),
  tempC: -5,
  fetchedAt: '2026-12-11T01:00:00Z',
  ...o,
});
const many = (n: number, f: (i: number) => Partial<Conditions>) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, cond({ tempC: -10 + i / 3, ...f(i) })]));

describe('weatherProblems', () => {
  it('accepts ordinary weather', () => {
    const now = many(30, (i) => ({ tempC: -10 + i / 3 }));
    expect(weatherProblems(now, now)).toEqual([]);
    expect(weatherProblems(now, null)).toEqual([]);
  });

  it('flags values out of range or not numbers', () => {
    const problems = weatherProblems(
      {
        a: cond({ snowDepthCm: -1 }),
        b: cond({ tempC: 60 }),
        c: cond({ forecast3dCm: Number.NaN }),
        d: cond({ daily: [day(500, 0)] }),
        e: cond({ summit: { elevationM: 1200, snowDepthCm: 100, snowfall7dCm: 30, forecast3dCm: 10, tempC: -80 } }),
      },
      null,
    );
    expect(problems.join('\n')).toMatch(/a: snowDepthCm -1/);
    expect(problems.join('\n')).toMatch(/b: tempC 60/);
    expect(problems.join('\n')).toMatch(/c: forecast3dCm NaN/);
    expect(problems.join('\n')).toMatch(/d: daily has 1 days/);
    expect(problems.join('\n')).toMatch(/d: daily 2026-12-01 500/);
    expect(problems.join('\n')).toMatch(/e: summit tempC -80/);
  });

  it('flags snow that vanished at most resorts since the last run', () => {
    const before = many(30, () => ({ snowDepthCm: 50 }));
    const after = many(30, (i) => ({ snowDepthCm: i < 26 ? 0 : 50 }));
    expect(weatherProblems(after, before)).toEqual([expect.stringMatching(/26 of 30 resorts with snow last run now have none/)]);
  });

  it('allows snow to go at some resorts, and ignores the check when few had snow', () => {
    const before = many(30, () => ({ snowDepthCm: 50 }));
    expect(weatherProblems(many(30, (i) => ({ snowDepthCm: i < 10 ? 0 : 50 })), before)).toEqual([]);
    const fewBefore = many(30, (i) => ({ snowDepthCm: i < 5 ? 50 : 0 }));
    expect(weatherProblems(many(30, () => ({ snowDepthCm: 0 })), fewBefore)).toEqual([]);
  });

  it('flags the same temperature everywhere', () => {
    expect(weatherProblems(many(30, () => ({ tempC: 0 })), null)).toEqual([expect.stringMatching(/same temperature/)]);
  });
});
