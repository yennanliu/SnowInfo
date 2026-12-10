import { areaQuery, loadPistes, near, overpassError, overpassQuery, parseOverpass, pisteBounds } from './pistes';

const sample = {
  elements: [
    {
      type: 'way', id: 1, tags: { 'piste:type': 'downhill', 'piste:difficulty': 'easy', name: 'ファミリー' },
      geometry: [{ lat: 43.7012345, lon: 142.1898765 }, { lat: 43.70234, lon: 142.191 }],
    },
    {
      type: 'way', id: 2, tags: { 'piste:type': 'downhill', 'piste:difficulty': 'expert', 'piste:name': 'ダイナミック' },
      geometry: [{ lat: 43.71, lon: 142.18 }, { lat: 43.705, lon: 142.185 }],
    },
    { type: 'way', id: 3, tags: { 'piste:type': 'downhill' }, geometry: [{ lat: 43.7, lon: 142.2 }, { lat: 43.701, lon: 142.201 }] },
    { type: 'way', id: 4, tags: { aerialway: 'gondola', name: 'カムイゴンドラ' }, geometry: [{ lat: 43.699, lon: 142.19 }, { lat: 43.712, lon: 142.175 }] },
    { type: 'way', id: 5, tags: { 'piste:type': 'nordic' }, geometry: [{ lat: 43.6, lon: 142.1 }, { lat: 43.61, lon: 142.11 }] },
    { type: 'way', id: 6, tags: { aerialway: 'station' }, geometry: [{ lat: 43.6, lon: 142.1 }, { lat: 43.61, lon: 142.11 }] },
    { type: 'node', id: 7, tags: { aerialway: 'pylon' }, lat: 43.6, lon: 142.1 },
  ],
};

describe('overpassQuery', () => {
  it('asks for downhill runs and lifts around the resort', () => {
    const q = overpassQuery({ lat: 43.7037, lon: 142.1874 }, 3000);
    expect(q).toContain('way["piste:type"="downhill"](around:3000,43.7037,142.1874)');
    expect(q).toContain('way["aerialway"](around:3000,43.7037,142.1874)');
    expect(q).toContain('out geom');
  });
});

describe('areaQuery', () => {
  it('asks for runs and lifts in one box around all resorts, with a margin', () => {
    const q = areaQuery([{ lat: 43.7, lon: 142.1 }, { lat: 42.8, lon: 140.6 }], 0.05);
    expect(q).toContain('way["piste:type"="downhill"](42.75,140.55,43.75,142.15)');
    expect(q).toContain('way["aerialway"](42.75,140.55,43.75,142.15)');
  });
});

describe('near', () => {
  it('keeps runs and lifts with any point within the radius', () => {
    const d = near(parseOverpass(sample), { lat: 43.7037, lon: 142.1874 }, 3000);
    expect(d.runs.map((r) => r.name ?? r.difficulty)).toEqual(['ファミリー', 'ダイナミック', 'unknown']);
    expect(d.lifts).toHaveLength(1);
    expect(near(parseOverpass(sample), { lat: 43.0, lon: 141.0 }, 3000)).toEqual({ runs: [], lifts: [] });
  });
});

describe('parseOverpass', () => {
  it('keeps downhill runs with name and difficulty, and lifts with name and type', () => {
    const d = parseOverpass(sample);
    expect(d.runs).toEqual([
      { name: 'ファミリー', difficulty: 'easy', line: [[43.70123, 142.18988], [43.70234, 142.191]] },
      { name: 'ダイナミック', difficulty: 'expert', line: [[43.71, 142.18], [43.705, 142.185]] },
      { difficulty: 'unknown', line: [[43.7, 142.2], [43.701, 142.201]] },
    ]);
    expect(d.lifts).toEqual([
      { name: 'カムイゴンドラ', type: 'gondola', line: [[43.699, 142.19], [43.712, 142.175]] },
    ]);
  });

  it('finds the bounds of all runs and lifts', () => {
    expect(pisteBounds(parseOverpass(sample))).toEqual([[43.699, 142.175], [43.712, 142.201]]);
    expect(pisteBounds({ runs: [], lifts: [] })).toBeNull();
  });
});

describe('loadPistes', () => {
  it('returns the saved runs and lifts', async () => {
    const data = parseOverpass(sample);
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(data)));
    expect(await loadPistes('kamui', fetchFn)).toEqual(data);
    expect(fetchFn).toHaveBeenCalledWith('./data/pistes/kamui.json');
  });

  it('returns null when there is no file or it is broken', async () => {
    expect(await loadPistes('x', async () => new Response('', { status: 404 }))).toBeNull();
    expect(await loadPistes('x', async () => new Response('{"runs":3}'))).toBeNull();
    expect(await loadPistes('x', async () => { throw new Error('offline'); })).toBeNull();
  });
});

describe('loadPistes: malformed runs and lifts', () => {
  it('keeps only runs and lifts whose line is a list of [lat, lon] pairs', async () => {
    const run = { difficulty: 'easy', line: [[43.7, 142.1], [43.71, 142.11]] };
    const lift = { type: 'chair_lift', line: [[43.7, 142.1], [43.72, 142.12]] };
    const file = {
      runs: [run, { difficulty: 'easy', line: 'x' }, { difficulty: 'easy', line: [[43.7]] }, null, { difficulty: 'steep', line: run.line }],
      lifts: [lift, { type: 'chair_lift', line: [['43', '142']] }, { line: lift.line }],
    };
    expect(await loadPistes('x', async () => new Response(JSON.stringify(file)))).toEqual({ runs: [run], lifts: [lift] });
  });
});

describe('overpassError', () => {
  it('reports a query that timed out or ran out of memory (HTTP 200, partial data)', () => {
    expect(overpassError({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1 after 61 seconds.' }))
      .toMatch(/timed out/);
    expect(overpassError({ elements: [], remark: 'runtime error: Query run out of memory using about 2048 MB of RAM.' }))
      .toMatch(/out of memory/);
  });

  it('accepts a complete answer, and treats a missing element list as an error', () => {
    expect(overpassError(sample)).toBeNull();
    expect(overpassError({ elements: [] })).toBeNull();
    expect(overpassError({})).toMatch(/no elements/);
    expect(overpassError(null)).toMatch(/no elements/);
  });
});
