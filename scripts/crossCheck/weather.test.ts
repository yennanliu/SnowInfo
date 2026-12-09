import type { Conditions } from '../../src/types';
import { compareWeather, judgeSnow, judgeTemp, parseObservations, parseStations, pickStation, snapshotKey, type Station } from './weather';

const cond = (snowDepthCm: number, tempC: number): Conditions => ({
  snowDepthCm, tempC, snowfall7dCm: 0, forecast3dCm: 0, daily: [], fetchedAt: '2026-12-09T03:00:00Z',
});

describe('AMeDAS parsing', () => {
  it('reads stations in degrees and minutes, with the snow-depth flag', () => {
    const [s] = parseStations({ '12345': { lat: [43, 6], lon: [141, 12], alt: 400, kjName: '手稲', enName: 'Teine', elems: '11112110' } });
    expect(s).toEqual({ id: '12345', name: '手稲 (Teine)', lat: 43.1, lon: 141.2, altM: 400, snow: true });
  });

  it('keeps only readings with a normal quality flag', () => {
    const obs = parseObservations({ a: { snow: [40, 0], temp: [-3.2, 0] }, b: { snow: [12, 1], temp: [null, 0] } });
    expect(obs.get('a')).toEqual({ snowCm: 40, tempC: -3.2 });
    expect(obs.get('b')).toEqual({});
  });

  it('names the snapshot for a time in Japan time, rounded down to the hour', () => {
    expect(snapshotKey('2026-12-08T18:19:49.970Z')).toBe('20261209030000');
  });
});

describe('pickStation', () => {
  const stations: Station[] = [
    { id: 'near-low', name: 'Valley', lat: 43.0, lon: 141.05, altM: 50, snow: true },
    { id: 'near', name: 'Town', lat: 43.0, lon: 141.1, altM: 600, snow: true },
    { id: 'far', name: 'Far', lat: 44.0, lon: 141.0, altM: 650, snow: true },
  ];
  const obs = parseObservations({ 'near-low': { snow: [80, 0] }, near: { snow: [30, 0] }, far: { snow: [10, 0] } });

  it('takes the nearest station within 20 km and 300 m of height', () => {
    expect(pickStation({ lat: 43.0, lon: 141.0, altM: 700 }, stations, obs, 'snowCm')?.station.id).toBe('near');
  });

  it('finds none when every station is too far or too low', () => {
    expect(pickStation({ lat: 43.0, lon: 141.0, altM: 1200 }, stations, obs, 'snowCm')).toBeNull();
  });
});

describe('judging', () => {
  it('lets snow depth differ by 15 cm or half the larger value', () => {
    expect(judgeSnow(40, 30, 0)).toBe('agree');
    expect(judgeSnow(10, 22, 0)).toBe('agree');
    expect(judgeSnow(90, 40, 0)).toBe('warn');
    expect(judgeSnow(5, 80, 100)).toBe('error');
    expect(judgeSnow(5, 80, 250)).toBe('warn');
  });

  it('lets temperature differ by 5 °C, and errs past 8 °C', () => {
    expect(judgeTemp(-4, 0)).toBe('agree');
    expect(judgeTemp(-4, 3)).toBe('warn');
    expect(judgeTemp(-10, 0)).toBe('error');
  });
});

describe('compareWeather', () => {
  const stations: Station[] = [{ id: 's', name: 'Town', lat: 43.0, lon: 141.1, altM: 400, snow: true }];
  it('reports gaps with both values, and moves the station temperature to the resort height', () => {
    const obs = parseObservations({ s: { snow: [90, 0], temp: [-2, 0] } });
    const r = compareWeather([{ id: 'x', lat: 43, lon: 141, altM: 500, conditions: cond(5, -12) }], stations, obs);
    expect(r.findings.map((f) => [f.level, f.check])).toEqual([['error', 'snow depth vs AMeDAS'], ['error', 'temperature vs AMeDAS']]);
    expect(r.findings[1]!.b).toMatch(/^-2\.6 °C at the resort's height \(-2 °C measured at Town, 8\.\d km away, 400 m \(resort 500 m\)\)$/);
    expect(r.coverage['Weather: snow depth vs AMeDAS']).toEqual({ compared: 1, agreed: 0, skipped: 0 });
  });

  it('counts agreement and resorts with no usable station', () => {
    const obs = parseObservations({ s: { snow: [30, 0], temp: [-3, 0] } });
    const r = compareWeather(
      [
        { id: 'ok', lat: 43, lon: 141, altM: 450, conditions: cond(35, -4) },
        { id: 'high', lat: 43, lon: 141, altM: 1500, conditions: cond(100, -10) },
      ],
      stations, obs,
    );
    expect(r.findings).toEqual([]);
    expect(r.coverage['Weather: snow depth vs AMeDAS']).toEqual({ compared: 1, agreed: 1, skipped: 1 });
  });
});
