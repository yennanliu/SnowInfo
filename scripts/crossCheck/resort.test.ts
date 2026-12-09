import type { PisteData } from '../../src/data/pistes';
import { compareResorts, parseGsi, pisteCentre, type ResortInput } from './resort';

const pistes: PisteData = {
  runs: [{ difficulty: 'easy', line: [[43.0, 141.0], [43.01, 141.01]] }],
  lifts: [{ type: 'chair_lift', line: [[43.0, 141.0], [43.01, 141.01]] }],
};
const levels = { base: { lat: 43.0, lon: 141.0, m: 300 }, summit: { lat: 43.01, lon: 141.01, m: 900 } };
const base: ResortInput = { id: 'x', lat: 43.005, lon: 141.005, baseM: 300, topM: 1000, pistes, levels, gsi: { base: 310, summit: 905 } };

describe('compareResorts', () => {
  it('reads GSI heights and where OpenStreetMap puts the runs', () => {
    expect(parseGsi({ elevation: 426.6 })).toBe(426.6);
    expect(parseGsi({ elevation: '-----' })).toBeNull();
    const [lat, lon] = pisteCentre(pistes)!;
    expect(lat).toBeCloseTo(43.005, 6);
    expect(lon).toBeCloseTo(141.005, 6);
    expect(pisteCentre({ runs: [], lifts: [] })).toBeNull();
  });

  it('agrees when the pin, both terrain models and the official heights line up', () => {
    const r = compareResorts([base]);
    expect(r.findings).toEqual([]);
    expect(r.coverage).toEqual({
      'Resort: location vs OpenStreetMap': { compared: 1, agreed: 1, skipped: 0 },
      'Resort: lift station heights, Open-Meteo vs GSI': { compared: 2, agreed: 2, skipped: 0 },
      'Resort: official elevations vs lift stations': { compared: 2, agreed: 2, skipped: 0 },
    });
  });

  it('flags a pin far from the runs', () => {
    const r = compareResorts([{ ...base, lat: 43.1 }]);
    expect(r.findings.map((f) => [f.level, f.check])).toEqual([['error', 'location vs OpenStreetMap runs']]);
  });

  it('flags terrain models that disagree, and a lift above the official top', () => {
    const r = compareResorts([{ ...base, topM: 600, gsi: { base: 310, summit: 1150 } }]);
    expect(r.findings.map((f) => [f.level, f.check])).toEqual([
      ['error', 'summit lift station height: terrain models'],
      ['warn', 'official top vs highest lift station'],
    ]);
  });

  it('allows the official top above the highest lift (hike-up terrain) but not a base far off', () => {
    const r = compareResorts([{ ...base, topM: 1400, baseM: 700 }]);
    expect(r.findings.map((f) => [f.level, f.check])).toEqual([['warn', 'official base vs lowest lift station']]);
  });

  it('checks the resort point when there are no lift stations, and leaves terrain checks out offline', () => {
    const noLifts = { ...base, levels: null, gsi: { point: 2000 } };
    expect(compareResorts([noLifts]).findings.map((f) => f.check)).toEqual(['resort point height vs official range']);
    const offline = compareResorts([{ ...base, gsi: undefined }]);
    expect(Object.keys(offline.coverage)).toEqual(['Resort: location vs OpenStreetMap']);
  });
});
