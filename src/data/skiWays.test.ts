import { durationMinutes, isSkiWay, parseWays, waysNear, waysQuery } from './skiWays';

const g = (...p: [number, number][]) => p.map(([lat, lon]) => ({ lat, lon }));

const sample = {
  elements: [
    {
      type: 'way', id: 11, nodes: [1, 2, 3], tags: { 'piste:type': 'downhill', 'piste:difficulty': 'easy', name: 'ファミリー' },
      geometry: g([43.7012345, 142.1898765], [43.702, 142.19], [43.70234, 142.191]),
    },
    { type: 'way', id: 12, nodes: [3, 4], tags: { 'piste:type': 'connection', 'piste:oneway': 'no' }, geometry: g([43.70234, 142.191], [43.703, 142.192]) },
    {
      type: 'way', id: 13, nodes: [5, 6, 7, 5], tags: { 'piste:type': 'downhill', 'piste:difficulty': 'advanced' },
      geometry: g([43.71, 142.18], [43.711, 142.181], [43.71, 142.182], [43.71, 142.18]),
    },
    {
      type: 'way', id: 14, nodes: [8, 1], tags: { aerialway: 'gondola', name: 'カムイゴンドラ', 'aerialway:duration': '7:30', 'aerialway:access': 'both' },
      geometry: g([43.699, 142.19], [43.7012345, 142.1898765]),
    },
    { type: 'way', id: 15, nodes: [9, 10], tags: { aerialway: 'chair_lift' }, geometry: g([43.6, 142.1], [43.61, 142.11]) },
    { type: 'way', id: 16, nodes: [9, 10], tags: { 'piste:type': 'nordic' }, geometry: g([43.6, 142.1], [43.61, 142.11]) },
    { type: 'way', id: 17, nodes: [9, 10], tags: { aerialway: 'zip_line' }, geometry: g([43.6, 142.1], [43.61, 142.11]) },
    { type: 'way', id: 18, tags: { aerialway: 'chair_lift' }, geometry: g([43.6, 142.1], [43.61, 142.11]) },
    { type: 'node', id: 19, tags: { aerialway: 'pylon' } },
  ],
};

describe('waysQuery', () => {
  it('asks for runs, connections and lifts in a box, with node ids', () => {
    const q = waysQuery([{ lat: 43.7, lon: 142.1 }, { lat: 42.8, lon: 140.6 }], 0.05);
    expect(q).toContain('way["piste:type"~"downhill|connection"](42.75,140.55,43.75,142.15)');
    expect(q).toContain('way["aerialway"](42.75,140.55,43.75,142.15)');
    expect(q).toMatch(/out geom;$/);
  });
});

describe('durationMinutes', () => {
  it('reads minutes, mm:ss and hh:mm:ss', () => {
    expect(durationMinutes('8')).toBe(8);
    expect(durationMinutes('7:30')).toBe(7.5);
    expect(durationMinutes('0:07:30')).toBe(7.5);
    expect(durationMinutes('1:02:00')).toBe(62);
  });

  it('gives nothing for a missing or odd value', () => {
    for (const v of [undefined, '', 'about 8', '0', '-3', '1:2:3:4']) expect(durationMinutes(v)).toBeUndefined();
  });
});

describe('parseWays', () => {
  const ways = parseWays(sample);

  it('keeps runs, connections and lifts with their node ids', () => {
    expect(ways.map((w) => [w.id, w.kind])).toEqual([[11, 'run'], [12, 'connection'], [13, 'run'], [14, 'lift'], [15, 'lift']]);
    expect(ways[0]).toEqual({
      id: 11, kind: 'run', name: 'ファミリー', difficulty: 'easy', nodes: [1, 2, 3],
      line: [[43.70123, 142.18988], [43.702, 142.19], [43.70234, 142.191]],
    });
  });

  it('marks two-way pistes and gives an untagged one unknown difficulty', () => {
    expect(ways[1]).toMatchObject({ kind: 'connection', difficulty: 'unknown', twoWay: true });
  });

  it('marks a run drawn as a closed outline as an area', () => {
    expect(ways[2]).toMatchObject({ area: true, difficulty: 'advanced' });
    expect(ways[0]?.area).toBeUndefined();
  });

  it('keeps a lift\'s type, ride time and two-way access', () => {
    expect(ways[3]).toEqual({
      id: 14, kind: 'lift', name: 'カムイゴンドラ', liftType: 'gondola', nodes: [8, 1],
      line: [[43.699, 142.19], [43.70123, 142.18988]], twoWay: true, durationMin: 7.5,
    });
    expect(ways[4]).toEqual({ id: 15, kind: 'lift', liftType: 'chair_lift', nodes: [9, 10], line: [[43.6, 142.1], [43.61, 142.11]] });
  });

  it('every way it makes is well formed', () => {
    expect(ways.every(isSkiWay)).toBe(true);
  });
});

describe('waysNear', () => {
  it('keeps ways with any point within the radius', () => {
    const ways = parseWays(sample);
    expect(waysNear(ways, { lat: 43.7037, lon: 142.1874 }, 3000).map((w) => w.id)).toEqual([11, 12, 13, 14]);
    expect(waysNear(ways, { lat: 43.0, lon: 141.0 }, 3000)).toEqual([]);
  });
});

describe('isSkiWay', () => {
  const run = { id: 1, kind: 'run', difficulty: 'easy', nodes: [1, 2], line: [[43, 142], [43.1, 142.1]] };
  const lift = { id: 2, kind: 'lift', liftType: 'gondola', nodes: [1, 2], line: [[43, 142], [43.1, 142.1]] };

  it('accepts runs and lifts', () => {
    expect(isSkiWay(run)).toBe(true);
    expect(isSkiWay({ ...run, area: true, twoWay: true, name: 'A' })).toBe(true);
    expect(isSkiWay({ ...lift, durationMin: 8 })).toBe(true);
  });

  it('rejects malformed ways', () => {
    const bad = [
      null, { ...run, id: 'x' }, { ...run, kind: 'road' }, { ...run, difficulty: 'hard' }, { ...run, nodes: [1] },
      { ...run, line: [[43, 142]] }, { ...run, line: [[43, 142], [43.1, 'x']] }, { ...run, durationMin: 8 },
      { ...lift, liftType: undefined }, { ...lift, area: true }, { ...lift, durationMin: 0 }, { ...lift, twoWay: 'yes' },
    ];
    for (const v of bad) expect(isSkiWay(v)).toBe(false);
  });
});
