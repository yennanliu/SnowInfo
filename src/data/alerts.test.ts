import {
  alertsJson, closureAlerts, closureProblems, fetchJmaAlerts, jmaAreaAlerts, jmaAreaFor, jmaOfficeOf, jmaPageUrl,
  JMA_AREA_URL, jmaProblem, jmaWarningUrl, loadAlerts, mergeAlerts, readAlertsFile, sortAlerts, validateClosures,
  type JmaAreaFile, type JmaWarningFile, type JmaWarningReport, type ResortAlert,
} from './alerts';

const area: JmaAreaFile = {
  offices: { '016000': { name: '石狩・空知・後志地方' }, '200000': { name: '長野県' } },
  class10s: { '016010': { parent: '016000' }, '200010': { parent: '200000' } },
  class15s: { '016011': { parent: '016010' }, '200011': { parent: '200010' } },
  class20s: {
    '0139500': { name: 'ニセコ町', parent: '016011' },
    '0140000': { name: '倶知安町', parent: '016011' },
    '2020111': { name: '長野市長野', parent: '200011' },
    '2020112': { name: '長野市鬼無里戸隠', parent: '200011' },
    '2048500': { name: '白馬村', parent: '200011' },
  },
};
const place = (id: string, ja: string) => ({ id, municipality: { en: '', ja } });

describe('jmaAreaFor', () => {
  it('matches the municipality by name', () => {
    expect(jmaAreaFor(place('niseko', 'ニセコ町'), area)).toBe('0139500');
  });

  it('matches a municipality JMA names with a suffix when only one area starts with it', () => {
    const a = { class20s: { '0148401': { name: '羽幌町', parent: 'x' }, '0148402': { name: '羽幌町天売焼尻', parent: 'x' }, '0120801': { name: '北見市北見', parent: 'x' } } };
    expect(jmaAreaFor(place('x', '羽幌町'), a)).toBe('0148401');
    expect(jmaAreaFor(place('y', '北見市'), a)).toBe('0120801');
  });

  it('uses the hand pick for a split municipality, and gives up on an unpicked one', () => {
    expect(jmaAreaFor(place('togakushi', '長野市'), area)).toBe('2020112');
    expect(jmaAreaFor(place('somewhere-else', '長野市'), area)).toBeNull();
    expect(jmaAreaFor(place('nowhere', '架空町'), area)).toBeNull();
  });

  it('gives up when a hand pick is no longer in JMA’s list', () => {
    expect(jmaAreaFor(place('edelweiss', '日光市'), area)).toBeNull();
  });
});

describe('jmaOfficeOf', () => {
  it('walks up to the forecast office', () => {
    expect(jmaOfficeOf('0139500', area)).toBe('016000');
    expect(jmaOfficeOf('9999999', area)).toBeNull();
  });
});

type Kinds = Record<string, { code?: string; status: string }[]>;
/** One JMA report; warning/data/r8/<office>.json holds the latest report of each type. */
const report = (kinds: Kinds, reportDatetime = '2026-12-10T16:00:00+09:00', dataTypeCode = 'VPWW61'): JmaWarningReport => ({
  reportDatetime,
  dataTypeCode,
  warning: {
    class10Items: [{ areaCode: '016010', kinds: [{ code: '02', status: '発表' }] }],
    class20Items: Object.entries(kinds).map(([areaCode, k]) => ({ areaCode, kinds: k })),
  },
});
const file = (kinds: Kinds): JmaWarningFile => [report(kinds)];

describe('jmaAreaAlerts', () => {
  it('keeps blizzard, heavy-snow and storm warnings in force, most serious first', () => {
    const out = jmaAreaAlerts(file({
      '0139500': [{ code: '06', status: '継続' }, { code: '32', status: '発表' }, { code: '13', status: '発表' }],
      '0140000': [{ code: '02', status: '解除' }, { code: '12', status: '継続' }, { status: '発表警報・注意報はなし' }],
    }));
    expect(out).toEqual({
      '0139500': [
        { kind: 'blizzard', level: 'special', source: 'jma', since: '2026-12-10T16:00:00+09:00', sourceUrl: jmaPageUrl('0139500') },
        { kind: 'heavy_snow', level: 'warning', source: 'jma', since: '2026-12-10T16:00:00+09:00', sourceUrl: jmaPageUrl('0139500') },
      ],
    });
  });

  it('counts an upgrade to a warning as in force, and a downgrade from one as not', () => {
    const out = jmaAreaAlerts(file({
      '0139500': [{ code: '06', status: '注意報から警報' }, { code: '05', status: '警報から注意報' }],
      '0140000': [{ code: '36', status: '警報から特別警報' }, { code: '02', status: '特別警報から警報' }],
    }));
    expect(out['0139500']?.map((a) => a.kind)).toEqual(['heavy_snow']);
    expect(out['0140000']?.map((a) => `${a.kind}/${a.level}`)).toEqual(['heavy_snow/special', 'blizzard/warning']);
  });

  it('joins the reports of every type, each dated by its own report', () => {
    const out = jmaAreaAlerts([
      report({ '0139500': [{ code: '05', status: '発表' }] }, '2026-12-10T10:00:00+09:00', 'VPWW55'),
      report({ '0139500': [{ code: '06', status: '継続' }] }, '2026-12-10T16:00:00+09:00', 'VPWW61'),
      report({ '0139500': [{ code: '05', status: '解除' }] }, '2026-12-09T08:00:00+09:00', 'VPWW58'),
    ]);
    expect(out['0139500']?.map((a) => `${a.kind}@${a.since}`)).toEqual([
      'heavy_snow@2026-12-10T16:00:00+09:00',
      'storm@2026-12-10T10:00:00+09:00',
    ]);
  });
});

describe('jmaProblem', () => {
  const now = new Date('2026-12-11T01:00:00Z');
  it('is fine when a report is recent', () => {
    expect(jmaProblem({ failedOffices: ['200000'], officeCount: 2, newestReport: '2026-12-11T09:00:00+09:00' }, now)).toBeNull();
    expect(jmaProblem({ failedOffices: [], officeCount: 0, newestReport: null }, now)).toBeNull();
  });
  it('flags a source whose newest report is days old', () => {
    expect(jmaProblem({ failedOffices: [], officeCount: 2, newestReport: '2026-05-28T04:03:00+09:00' }, now)).toMatch(/stale/);
  });
  it('flags every office failing, or no report at all', () => {
    expect(jmaProblem({ failedOffices: ['016000', '200000'], officeCount: 2, newestReport: null }, now)).toMatch(/no JMA office/);
    expect(jmaProblem({ failedOffices: [], officeCount: 2, newestReport: null }, now)).toMatch(/no JMA report/);
  });
});

describe('fetchJmaAlerts', () => {
  it('fetches each office once and returns alerts by resort', async () => {
    const urls: string[] = [];
    const fetchJson = async (url: string) => {
      urls.push(url);
      if (url === JMA_AREA_URL) return area;
      if (url === jmaWarningUrl('016000')) return file({ '0139500': [{ code: '02', status: '発表' }] });
      throw new Error('down');
    };
    const out = await fetchJmaAlerts(
      [place('niseko', 'ニセコ町'), place('kutchan', '倶知安町'), place('hakuba', '白馬村'), place('lost', '架空町')],
      fetchJson,
    );
    expect(Object.keys(out.alerts)).toEqual(['niseko']);
    expect(out.alerts.niseko?.[0]?.kind).toBe('blizzard');
    expect(out.unmatched).toEqual(['lost']);
    expect(out.failedOffices).toEqual(['200000']);
    expect(urls.filter((u) => u === jmaWarningUrl('016000'))).toHaveLength(1);
    expect(out.newestReport).toBe('2026-12-10T16:00:00+09:00');
  });

  it('reads the r8 warning files', () => {
    expect(jmaWarningUrl('016000')).toBe('https://www.jma.go.jp/bosai/warning/data/r8/016000.json');
  });

  it('counts an office whose file is not a list of reports as failed', async () => {
    const out = await fetchJmaAlerts([place('niseko', 'ニセコ町')], async (url) =>
      url === JMA_AREA_URL ? area : { reportDatetime: '2026-05-28T04:03:00+09:00', areaTypes: [] },
    );
    expect(out.failedOffices).toEqual(['016000']);
    expect(out.newestReport).toBeNull();
  });

  it('fails when the area list is not what it expects', async () => {
    await expect(fetchJmaAlerts([], async () => ({}))).rejects.toThrow(/area list/);
  });
});

const blizzard: ResortAlert = { kind: 'blizzard', level: 'warning', source: 'jma', since: '2026-12-10T16:00:00+09:00', sourceUrl: 'https://www.jma.go.jp/x' };

describe('alerts.json', () => {
  const now = new Date('2026-12-10T08:00:00Z');

  it('round-trips through the file', () => {
    const text = alertsJson(now.toISOString(), { b: [blizzard], a: [blizzard] });
    expect(text.indexOf('"a"')).toBeLessThan(text.indexOf('"b"'));
    expect(readAlertsFile(JSON.parse(text), now)).toEqual({ a: [blizzard], b: [blizzard] });
    expect(JSON.parse(alertsJson(now.toISOString(), {}))).toEqual({ fetchedAt: now.toISOString(), source: 'jma', alerts: {} });
  });

  it('ignores an out-of-date or malformed file and malformed entries', () => {
    const old = JSON.parse(alertsJson('2026-12-09T20:00:00Z', { a: [blizzard] }));
    expect(readAlertsFile(old, now)).toEqual({});
    expect(readAlertsFile(null, now)).toEqual({});
    const mixed = { fetchedAt: now.toISOString(), alerts: { a: [{ ...blizzard, kind: 'tornado' }, blizzard], b: [{ ...blizzard, sourceUrl: 'http://x' }], c: 'x' } };
    expect(readAlertsFile(mixed, now)).toEqual({ a: [blizzard] });
  });
});

const closure = { resortId: 'furano', kind: 'closed', from: '2026-12-10', sourceUrl: 'https://example.jp/news' };

describe('closures', () => {
  it('validates entries', () => {
    expect(closureProblems(closure, new Set(['furano']))).toEqual([]);
    expect(closureProblems({ ...closure, resortId: 'x' }, new Set(['furano']))).toEqual(['unknown resortId "x"']);
    expect(closureProblems({ ...closure, kind: 'open', from: 'today', until: '2026-12-01', sourceUrl: 'http://x', note: { en: 'x' } })).toHaveLength(5);
    expect(closureProblems({ ...closure, until: '2026-12-09' })).toEqual(['until must be YYYY-MM-DD, on or after from']);
    expect(validateClosures({}, new Set())).toEqual(['closures.json must be a JSON array']);
    expect(validateClosures([closure, 'x'], new Set(['furano']))).toEqual(['[1]: must be an object']);
  });

  it('shows a closure only on its days', () => {
    const c = { ...closure, kind: 'closed' as const, until: '2026-12-11', note: { en: 'Blizzard', zhTW: '暴風雪' } };
    expect(closureAlerts([c], '2026-12-09')).toEqual({});
    expect(closureAlerts([c], '2026-12-12')).toEqual({});
    expect(closureAlerts([c], '2026-12-11')).toEqual({
      furano: [{ kind: 'closed', level: 'warning', source: 'official', since: '2026-12-10', sourceUrl: closure.sourceUrl, note: c.note }],
    });
  });
});

describe('sortAlerts and mergeAlerts', () => {
  it('puts special warnings, then closures, then warnings, then partial closures', () => {
    const partly = { ...blizzard, kind: 'partly_closed' as const, source: 'official' as const };
    const closed = { ...partly, kind: 'closed' as const };
    const special = { ...blizzard, level: 'special' as const };
    expect(sortAlerts([partly, blizzard, closed, special])).toEqual([special, closed, blizzard, partly]);
    expect(mergeAlerts({ a: [partly] }, { a: [closed], b: [blizzard] })).toEqual({ a: [closed, partly], b: [blizzard] });
  });
});

describe('loadAlerts', () => {
  const now = new Date('2026-12-10T08:00:00Z');
  const respond = (body: Record<string, unknown>) => async (url: string) =>
    url in body ? new Response(JSON.stringify(body[url])) : new Response('', { status: 404 });

  it('merges JMA warnings with today’s valid closures', async () => {
    const fetchFn = respond({
      './data/alerts.json': JSON.parse(alertsJson(now.toISOString(), { furano: [blizzard] })),
      './data/closures.json': [closure, { ...closure, resortId: 'bad', sourceUrl: 'x' }],
    });
    const out = await loadAlerts(fetchFn, now, '2026-12-10');
    expect(out.furano?.map((a) => a.kind)).toEqual(['closed', 'blizzard']);
    expect(out.bad).toBeUndefined();
  });

  it('treats missing files and network errors as no alerts', async () => {
    await expect(loadAlerts(respond({}), now, '2026-12-10')).resolves.toEqual({});
    await expect(loadAlerts(async () => { throw new Error('offline'); }, now, '2026-12-10')).resolves.toEqual({});
  });
});
