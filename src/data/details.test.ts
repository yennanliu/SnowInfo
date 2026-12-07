import { coursesFromRuns, courseSummary, currentSeason, formatLength, formatYen, hasDetails, loadDetails, parseDetails } from './details';

const L = (en: string) => ({ en, zhTW: `${en}（中）` });
const good = {
  id: 'furano',
  checkedAt: '2026-12-07',
  liveCams: [{ label: L('Summit'), url: 'https://example.jp/cam' }],
  courses: [{ name: 'D1コース', nameEn: 'D1', level: 'beginner', lengthM: 795, maxSlopeDeg: 26, avgSlopeDeg: 12, feature: L('Gentle') }],
  coursesSource: 'https://example.jp/courses',
  access: { car: L('2 h from Sapporo'), transit: null, source: 'https://example.jp/access' },
  tickets: {
    season: '2026-27',
    rows: [{ type: 'day', label: L('1-day'), adult: 6800, child: 3400 }],
    notes: L('Child = elementary'),
    source: 'https://example.jp/tickets',
  },
};

describe('parseDetails', () => {
  it('accepts a complete file and drops nulls', () => {
    const { details, errors } = parseDetails(good);
    expect(errors).toEqual([]);
    expect(details?.access).toEqual({ car: L('2 h from Sapporo'), source: 'https://example.jp/access' });
    expect(details?.tickets?.rows[0]?.adult).toBe(6800);
    expect(details && hasDetails(details)).toBe(true);
  });

  it('allows a course without a level', () => {
    const { details, errors } = parseDetails({ ...good, courses: [{ name: 'A', lengthM: 500 }] });
    expect(errors).toEqual([]);
    expect(details?.courses).toEqual([{ name: 'A', lengthM: 500 }]);
  });

  it('reports bad values with where they are', () => {
    const { errors } = parseDetails({
      ...good,
      liveCams: [{ label: L('x'), url: 'javascript:alert(1)' }],
      courses: [{ name: 'A', level: 'black', maxSlopeDeg: 10, avgSlopeDeg: 20 }],
      tickets: { ...good.tickets, season: '26/27', rows: [{ type: 'day', label: L('x'), adult: 12.5 }, { type: 'day', label: L('y') }] },
    });
    expect(errors).toEqual([
      'liveCams[0] needs label {en, zhTW} and an http(s) url',
      'courses[0].level is not one of beginner, intermediate, advanced, expert',
      'courses[0] average slope is steeper than its maximum',
      'tickets.rows[0].adult must be whole yen',
      'tickets.rows[0] has no price',
      'tickets.rows[1] has no price',
    ]);
  });

  it('needs a source for courses, access and tickets', () => {
    const { errors } = parseDetails({ ...good, coursesSource: undefined, access: { car: L('x') }, tickets: { rows: [] } });
    expect(errors).toEqual([
      'coursesSource must be the official page the courses came from',
      'access needs a source url',
      'tickets needs rows and a source url',
    ]);
  });

  it('has nothing to show when every part is empty', () => {
    const { details } = parseDetails({ id: 'x', checkedAt: '2026-12-07', liveCams: [], courses: [] });
    expect(details && hasDetails(details)).toBe(false);
  });
});

describe('loadDetails', () => {
  const respond = (body: unknown, ok = true) => () => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

  it('loads a resort file', async () => {
    expect((await loadDetails('furano', respond(good)))?.courses).toHaveLength(1);
  });

  it('returns null when missing, empty or for another resort', async () => {
    expect(await loadDetails('furano', respond(null, false))).toBeNull();
    expect(await loadDetails('furano', respond({ id: 'furano', checkedAt: '2026-12-07' }))).toBeNull();
    expect(await loadDetails('zao', respond(good))).toBeNull();
    expect(await loadDetails('furano', () => Promise.reject(new Error('offline')))).toBeNull();
  });
});

describe('formatting', () => {
  it('formats yen and lengths', () => {
    expect(formatYen(6800)).toBe('¥6,800');
    expect(formatLength(795)).toBe('795 m');
    expect(formatLength(1410)).toBe('1,410 m');
    expect(formatLength(2345)).toBe('2.3 km');
  });
});

describe('coursesFromRuns', () => {
  it('joins OSM segments by name, sums their length and keeps the hardest level', () => {
    const courses = coursesFromRuns({
      runs: [
        { name: 'Panorama', difficulty: 'easy', line: [[43, 142], [43.001, 142]] },
        { name: 'Panorama', difficulty: 'intermediate', line: [[43.001, 142], [43.002, 142]] },
        { name: 'Wall', difficulty: 'expert', line: [[43, 142.1], [43.0005, 142.1]] },
        { difficulty: 'easy', line: [[43, 142], [43.01, 142]] },
        { name: 'Glade', difficulty: 'unknown', line: [[43, 142], [43.0002, 142]] },
      ],
      lifts: [],
    });
    expect(courses.map((c) => [c.name, c.level, c.lengthM])).toEqual([
      ['Panorama', 'intermediate', 222],
      ['Wall', 'expert', 56],
      ['Glade', undefined, 22],
    ]);
  });
});

describe('currentSeason', () => {
  it('starts a new season in July', () => {
    expect(currentSeason('2026-12-07')).toBe('2026-27');
    expect(currentSeason('2027-03-01')).toBe('2026-27');
    expect(currentSeason('2027-07-01')).toBe('2027-28');
    expect(currentSeason('2099-08-01')).toBe('2099-00');
  });
});

describe('courseSummary', () => {
  it('counts levels and finds the longest and steepest', () => {
    expect(
      courseSummary([
        { name: 'a', level: 'beginner', lengthM: 800, maxSlopeDeg: 12 },
        { name: 'b', level: 'beginner', lengthM: 2400 },
        { name: 'c', level: 'expert', maxSlopeDeg: 38 },
        { name: 'd' },
      ]),
    ).toEqual({ count: 4, longestM: 2400, steepestDeg: 38, byLevel: { beginner: 2, intermediate: 0, advanced: 0, expert: 1, unknown: 1 } });
  });
});
