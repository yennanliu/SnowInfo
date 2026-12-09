import { coursesFromRuns, runsForCourse, courseSummary, currentSeason, formatLength, formatYen, hasDetails, loadDetails, parseDetails, telHref } from './details';
import type { Run } from './pistes';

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

describe('parseDetails: course names in Chinese', () => {
  it('keeps a zh-TW course name', () => {
    const { details, errors } = parseDetails({ ...good, courses: [{ name: 'パノラマコース', nameZhTW: '全景雪道' }] });
    expect(errors).toEqual([]);
    expect(details?.courses[0]?.nameZhTW).toBe('全景雪道');
  });

  it('reports an empty zh-TW name', () => {
    expect(parseDetails({ ...good, courses: [{ name: 'A', nameZhTW: ' ' }] }).errors).toEqual(['courses[0].nameZhTW must be text']);
  });
});

describe('parseDetails: buses', () => {
  const route = {
    operator: L('Chuo Bus'), from: L('New Chitose Airport'), to: L('Hirafu'),
    minutes: 180, adult: 2600, child: 1300, url: 'https://bus.example.jp/route',
  };
  const bus = {
    season: '2026-27',
    routes: [route, { operator: L('Resort'), from: L('Kutchan Station'), free: true, url: 'https://example.jp/shuttle' }],
    source: 'https://example.jp/access',
  };

  it('accepts routes with fares and free shuttles', () => {
    const { details, errors } = parseDetails({ ...good, bus });
    expect(errors).toEqual([]);
    expect(details?.bus?.routes).toHaveLength(2);
    expect(details?.bus?.routes[1]?.free).toBe(true);
    expect(details?.bus?.season).toBe('2026-27');
  });

  it('counts as something to show on its own', () => {
    const { details } = parseDetails({ id: 'x', checkedAt: '2026-12-07', bus });
    expect(details && hasDetails(details)).toBe(true);
  });

  it('reports bad routes and keeps the good ones', () => {
    const { details, errors } = parseDetails({
      ...good,
      bus: {
        source: 'https://example.jp/access',
        routes: [route, { ...route, adult: 99.5 }, { ...route, url: 'ftp://x' }, { ...route, from: 'Sapporo' }, { ...route, minutes: -3 }],
      },
    });
    expect(errors).toEqual([
      'bus.routes[1].adult must be whole yen',
      'bus.routes[2] needs operator and from {en, zhTW} and an http(s) url',
      'bus.routes[3] needs operator and from {en, zhTW} and an http(s) url',
      'bus.routes[4].minutes must be a number from 0 to 600',
    ]);
    expect(details?.bus?.routes).toHaveLength(1);
  });

  it('needs a source url', () => {
    expect(parseDetails({ ...good, bus: { routes: [route] } }).errors).toEqual(['bus needs routes and a source url']);
  });

  it('marks tour-package prices', () => {
    const { details, errors } = parseDetails({ ...good, bus: { ...bus, routes: [{ ...route, fareType: 'package' }, { ...route, fareType: 'tour' }] } });
    expect(errors).toEqual(['bus.routes[1].fareType must be "package"']);
    expect(details?.bus?.routes[0]?.fareType).toBe('package');
  });
});

describe('parseDetails: contact', () => {
  const base = { id: 'teine', checkedAt: '2026-12-09' };
  const source = 'https://sapporo-teine.com/snow/';

  it('keeps a phone, email and form with their source', () => {
    const { details, errors } = parseDetails({
      ...base,
      contact: { phone: '011-681-3191', email: 'info@teine.jp', form: 'https://sapporo-teine.com/contact/', source },
    });
    expect(errors).toEqual([]);
    expect(details?.contact).toEqual({ phone: '011-681-3191', email: 'info@teine.jp', form: 'https://sapporo-teine.com/contact/', source });
    expect(hasDetails(details!)).toBe(true);
  });

  it('accepts a contact with only a form', () => {
    expect(parseDetails({ ...base, contact: { form: 'https://x.jp/inquiry', source } }).details?.contact).toEqual({ form: 'https://x.jp/inquiry', source });
  });

  it('rejects numbers, emails and forms that are not right, and a contact with no way to reach anyone', () => {
    expect(parseDetails({ ...base, contact: { phone: '+81 11 681 3191', source } }).errors).toEqual(['contact.phone must look like 011-681-3191', 'contact needs a phone, email or form']);
    expect(parseDetails({ ...base, contact: { phone: '011-681-3191', email: 'info at teine', source } }).errors).toEqual(['contact.email is not an email address']);
    expect(parseDetails({ ...base, contact: { form: 'http://x.jp/form', phone: '011-681-3191', source } }).errors).toEqual(['contact.form must be an https url']);
    expect(parseDetails({ ...base, contact: { phone: '011-681-3191' } }).errors).toEqual(['contact needs a source url']);
  });
});

describe('telHref', () => {
  it('dials the number with Japan’s country code', () => {
    expect(telHref('011-681-3191')).toBe('tel:+81116813191');
    expect(telHref('0120-12-3456')).toBe('tel:+81120123456');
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

describe('runsForCourse', () => {
  const run = (name?: string): Run => ({ ...(name ? { name } : {}), difficulty: 'easy', line: [[43, 142], [43.01, 142.01]] });
  const runs = [run('D1'), run('シティビュークルーズ'), run('ストロべリーA'), run(undefined), run('パノラマ'), run('第2パノラマ'), run('ﾊﾟﾉﾗﾏ')];

  it('matches by name, ignoring "コース", width, case and kana style', () => {
    expect(runsForCourse({ name: 'D1コース' }, runs)).toEqual([0]);
    expect(runsForCourse({ name: 'シティビュークルーズ', nameEn: 'City View Cruise (HZ-1)' }, runs)).toEqual([1]);
    expect(runsForCourse({ name: 'ストロベリーＡコース' }, runs)).toEqual([2]);
  });

  it('finds every piece of a run, but not runs that only share part of a name', () => {
    expect(runsForCourse({ name: 'パノラマコース' }, runs)).toEqual([4, 6]);
  });

  it('matches the English name too', () => {
    expect(runsForCourse({ name: '別名', nameEn: 'D1' }, runs)).toEqual([0]);
  });

  it('finds nothing for unnamed or unknown courses', () => {
    expect(runsForCourse({ name: '北壁' }, runs)).toEqual([]);
    expect(runsForCourse({ name: 'コース' }, runs)).toEqual([]);
  });
});

describe('parseDetails: ski areas', () => {
  const base = { id: 'shiga-kogen', checkedAt: '2026-12-09' };
  const areasSource = 'https://www.shigakogen-ski.or.jp/lift/index.php';
  const giant = {
    name: 'ジャイアントスキー場', nameEn: 'Giant', nameZhTW: '巨人滑雪場',
    zone: { en: 'Sun Valley', zhTW: '太陽谷' }, lifts: 2, runs: 3, baseM: 1330, topM: 1590, longestM: 1000,
    trailMap: 'https://x.jp/giant.svg', url: 'https://x.jp/lift/giant/', note: { en: 'Race slope', zhTW: '競賽雪道' },
  };

  it('keeps each area with its numbers, map and page', () => {
    const { details, errors } = parseDetails({ ...base, areas: [giant, { name: '渋峠スキー場', url: 'https://x.jp/s/' }], areasSource });
    expect(errors).toEqual([]);
    expect(details?.areas).toEqual([giant, { name: '渋峠スキー場', url: 'https://x.jp/s/' }]);
    expect(details?.areasSource).toBe(areasSource);
    expect(details && hasDetails(details)).toBe(true);
  });

  it('rejects areas without a page, bad numbers, a base above the top, and a missing source', () => {
    expect(parseDetails({ ...base, areas: [{ name: 'x' }], areasSource }).errors).toEqual(['areas[0] needs a name and an official url']);
    expect(parseDetails({ ...base, areas: [{ ...giant, lifts: 2.5, zone: 'Sun Valley' }], areasSource }).errors).toEqual([
      'areas[0].zone needs en and zhTW',
      'areas[0].lifts must be a whole number from 1 to 100',
    ]);
    expect(parseDetails({ ...base, areas: [{ ...giant, baseM: 1600 }], areasSource }).errors).toEqual(['areas[0] base is above its top']);
    expect(parseDetails({ ...base, areas: [giant] }).errors).toEqual(['areasSource must be the official page listing the areas']);
  });
});
