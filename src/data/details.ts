/**
 * Extra facts for a resort page, read from the resort's official site:
 * live cameras, the course list, how to get there and lift ticket prices.
 * One file per resort in public/data/details/<id>.json; any part may be missing.
 */

import { distanceM, type Difficulty, type PisteData, type Run } from './pistes';

export interface Localized {
  en: string;
  zhTW: string;
}

export const COURSE_LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export interface Course {
  /** Name as the resort writes it, usually Japanese. */
  name: string;
  nameEn?: string;
  /** Name in Traditional Chinese, translated for this site. */
  nameZhTW?: string;
  level?: CourseLevel;
  lengthM?: number;
  maxSlopeDeg?: number;
  avgSlopeDeg?: number;
  feature?: Localized;
}

export interface LiveCam {
  label: Localized;
  url: string;
}

export const ACCESS_KINDS = ['car', 'transit', 'airport', 'parking'] as const;
export type AccessKind = (typeof ACCESS_KINDS)[number];

export type Access = Partial<Record<AccessKind, Localized>> & { source: string };

export const TICKET_TYPES = ['day', 'half', 'hours', 'night', 'single', 'season', 'other'] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export interface TicketRow {
  type: TicketType;
  label: Localized;
  adult?: number;
  child?: number;
  senior?: number;
}

export interface Tickets {
  /** Season the prices are for, such as "2026-27". */
  season?: string;
  rows: TicketRow[];
  notes?: Localized;
  source: string;
}

/** One bus route to the resort, as its operator or the resort publishes it. */
export interface BusRoute {
  operator: Localized;
  /** Where you board. */
  from: Localized;
  /** The stop at the resort. */
  to?: Localized;
  /** One-way ride time. */
  minutes?: number;
  /** One-way fares in yen. */
  adult?: number;
  child?: number;
  free?: boolean;
  reservation?: boolean;
  /** 'package': sold as a tour package (旅行代金), not a regular bus fare. */
  fareType?: 'package';
  note?: Localized;
  /** Official page this route was read from. */
  url: string;
}

export interface Bus {
  /** Season the timetable and fares are for, such as "2026-27". */
  season?: string;
  routes: BusRoute[];
  source: string;
}

/** How to reach the ski area, as its official site gives it. */
export interface Contact {
  /** Japanese format, as the site writes it: 011-681-3191. */
  phone?: string;
  email?: string;
  /** The official enquiry form. */
  form?: string;
  /** Official page the phone and email were read from. */
  source: string;
}

/** One ski area of a resort that is really several on one ticket, such as Shiga Kogen's 18. */
export interface SkiArea {
  /** As the official site writes it, usually Japanese. */
  name: string;
  nameEn?: string;
  nameZhTW?: string;
  /** The group of linked areas it belongs to, if the site groups them. */
  zone?: Localized;
  lifts?: number;
  runs?: number;
  baseM?: number;
  topM?: number;
  longestM?: number;
  /** The area's official course map. */
  trailMap?: string;
  /** The area's official page. */
  url: string;
  note?: Localized;
}

/** 011-681-3191, 0120-12-3456, 0570-000-000: a Japanese number with its area code. */
export const PHONE_RE = /^0\d{1,4}-\d{1,4}-\d{3,4}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** "tel:+81116813191" for a Japanese number, so it dials from abroad too. */
export const telHref = (phone: string): string => `tel:+81${phone.replace(/\D/g, '').slice(1)}`;

export interface ResortDetails {
  id: string;
  /** YYYY-MM-DD the official site was read. */
  checkedAt: string;
  liveCams: LiveCam[];
  courses: Course[];
  coursesSource?: string;
  access?: Access;
  tickets?: Tickets;
  bus?: Bus;
  contact?: Contact;
  areas?: SkiArea[];
  /** Official page listing the areas. */
  areasSource?: string;
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isUrl = (x: unknown): x is string => typeof x === 'string' && /^https?:\/\/\S+$/.test(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';
const isLocalized = (x: unknown): x is Localized => isObj(x) && isText(x.en) && isText(x.zhTW);
const isNum = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0 && x <= max;

/**
 * Checks and tidies one details file: drops null and empty parts, and reports
 * anything malformed. Returns null details when the file can't be used at all.
 */
export function parseDetails(raw: unknown): { details: ResortDetails | null; errors: string[] } {
  const errors: string[] = [];
  if (!isObj(raw) || !isText(raw.id)) return { details: null, errors: ['not an object with an id'] };
  if (typeof raw.checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.checkedAt)) errors.push('checkedAt must be YYYY-MM-DD');
  const out: ResortDetails = { id: raw.id, checkedAt: String(raw.checkedAt), liveCams: [], courses: [] };

  const list = (key: string): unknown[] => {
    const v = raw[key];
    if (v == null) return [];
    if (!Array.isArray(v)) {
      errors.push(`${key} must be a list`);
      return [];
    }
    return v;
  };

  list('liveCams').forEach((c, i) => {
    if (isObj(c) && isLocalized(c.label) && isUrl(c.url)) out.liveCams.push({ label: c.label, url: c.url });
    else errors.push(`liveCams[${i}] needs label {en, zhTW} and an http(s) url`);
  });

  list('courses').forEach((c, i) => {
    if (!isObj(c) || !isText(c.name)) return errors.push(`courses[${i}] needs a name`);
    const course: Course = { name: c.name };
    if (isText(c.nameEn)) course.nameEn = c.nameEn;
    if (c.nameZhTW != null) {
      if (isText(c.nameZhTW)) course.nameZhTW = c.nameZhTW;
      else errors.push(`courses[${i}].nameZhTW must be text`);
    }
    if (c.level != null) {
      if ((COURSE_LEVELS as readonly unknown[]).includes(c.level)) course.level = c.level as CourseLevel;
      else errors.push(`courses[${i}].level is not one of ${COURSE_LEVELS.join(', ')}`);
    }
    const num = (k: 'lengthM' | 'maxSlopeDeg' | 'avgSlopeDeg', max: number) => {
      if (c[k] == null) return;
      if (isNum(c[k], max)) course[k] = c[k];
      else errors.push(`courses[${i}].${k} must be a number from 0 to ${max}`);
    };
    num('lengthM', 15000);
    num('maxSlopeDeg', 60);
    num('avgSlopeDeg', 60);
    if (course.maxSlopeDeg && course.avgSlopeDeg && course.avgSlopeDeg > course.maxSlopeDeg) {
      errors.push(`courses[${i}] average slope is steeper than its maximum`);
    }
    if (c.feature != null) {
      if (isLocalized(c.feature)) course.feature = c.feature;
      else errors.push(`courses[${i}].feature needs en and zhTW`);
    }
    out.courses.push(course);
  });
  if (out.courses.length) {
    if (isUrl(raw.coursesSource)) out.coursesSource = raw.coursesSource;
    else errors.push('coursesSource must be the official page the courses came from');
  }

  if (raw.access != null) {
    const a = raw.access;
    if (!isObj(a) || !isUrl(a.source)) errors.push('access needs a source url');
    else {
      const access: Access = { source: a.source };
      for (const k of ACCESS_KINDS) {
        if (a[k] == null) continue;
        if (isLocalized(a[k])) access[k] = a[k];
        else errors.push(`access.${k} needs en and zhTW`);
      }
      if (ACCESS_KINDS.some((k) => access[k])) out.access = access;
    }
  }

  if (raw.tickets != null) {
    const tk = raw.tickets;
    if (!isObj(tk) || !isUrl(tk.source) || !Array.isArray(tk.rows)) errors.push('tickets needs rows and a source url');
    else {
      const rows: TicketRow[] = [];
      tk.rows.forEach((r: unknown, i: number) => {
        if (!isObj(r) || !(TICKET_TYPES as readonly unknown[]).includes(r.type) || !isLocalized(r.label)) {
          return errors.push(`tickets.rows[${i}] needs a known type and a label`);
        }
        const row: TicketRow = { type: r.type as TicketType, label: r.label };
        for (const k of ['adult', 'child', 'senior'] as const) {
          if (r[k] == null) continue;
          if (isNum(r[k], 500000) && Number.isInteger(r[k])) row[k] = r[k];
          else errors.push(`tickets.rows[${i}].${k} must be whole yen`);
        }
        if (row.adult === undefined && row.child === undefined && row.senior === undefined) {
          return errors.push(`tickets.rows[${i}] has no price`);
        }
        rows.push(row);
      });
      if (rows.length) {
        const tickets: Tickets = { rows, source: tk.source };
        if (tk.season != null) {
          if (typeof tk.season === 'string' && /^\d{4}-\d{2}$/.test(tk.season)) tickets.season = tk.season;
          else errors.push('tickets.season must look like 2026-27');
        }
        if (tk.notes != null) {
          if (isLocalized(tk.notes)) tickets.notes = tk.notes;
          else errors.push('tickets.notes needs en and zhTW');
        }
        out.tickets = tickets;
      }
    }
  }

  if (raw.bus != null) {
    const b = raw.bus;
    if (!isObj(b) || !isUrl(b.source) || !Array.isArray(b.routes)) errors.push('bus needs routes and a source url');
    else {
      const routes: BusRoute[] = [];
      b.routes.forEach((r: unknown, i: number) => {
        if (!isObj(r) || !isLocalized(r.operator) || !isLocalized(r.from) || !isUrl(r.url)) {
          return errors.push(`bus.routes[${i}] needs operator and from {en, zhTW} and an http(s) url`);
        }
        const route: BusRoute = { operator: r.operator, from: r.from, url: r.url };
        let ok = true;
        const bad = (msg: string) => {
          ok = false;
          errors.push(`bus.routes[${i}]${msg}`);
        };
        for (const k of ['to', 'note'] as const) {
          if (r[k] == null) continue;
          if (isLocalized(r[k])) route[k] = r[k];
          else bad(`.${k} needs en and zhTW`);
        }
        if (r.minutes != null) {
          if (isNum(r.minutes, 600)) route.minutes = r.minutes;
          else bad('.minutes must be a number from 0 to 600');
        }
        for (const k of ['adult', 'child'] as const) {
          if (r[k] == null) continue;
          if (isNum(r[k], 100000) && Number.isInteger(r[k])) route[k] = r[k];
          else bad(`.${k} must be whole yen`);
        }
        if (r.fareType != null) {
          if (r.fareType === 'package') route.fareType = 'package';
          else bad('.fareType must be "package"');
        }
        for (const k of ['free', 'reservation'] as const) {
          if (r[k] == null) continue;
          if (typeof r[k] === 'boolean') route[k] = r[k];
          else bad(`.${k} must be true or false`);
        }
        if (ok) routes.push(route);
      });
      if (routes.length) {
        const bus: Bus = { routes, source: b.source };
        if (b.season != null) {
          if (typeof b.season === 'string' && /^\d{4}-\d{2}$/.test(b.season)) bus.season = b.season;
          else errors.push('bus.season must look like 2026-27');
        }
        out.bus = bus;
      }
    }
  }

  if (raw.contact != null) {
    const c = raw.contact;
    if (!isObj(c) || !isUrl(c.source)) errors.push('contact needs a source url');
    else {
      const contact: Contact = { source: c.source };
      if (c.phone != null) {
        if (typeof c.phone === 'string' && PHONE_RE.test(c.phone)) contact.phone = c.phone;
        else errors.push('contact.phone must look like 011-681-3191');
      }
      if (c.email != null) {
        if (typeof c.email === 'string' && EMAIL_RE.test(c.email)) contact.email = c.email;
        else errors.push('contact.email is not an email address');
      }
      if (c.form != null) {
        if (typeof c.form === 'string' && c.form.startsWith('https://') && isUrl(c.form)) contact.form = c.form;
        else errors.push('contact.form must be an https url');
      }
      if (contact.phone || contact.email || contact.form) out.contact = contact;
      else errors.push('contact needs a phone, email or form');
    }
  }

  const areas: SkiArea[] = [];
  list('areas').forEach((a, i) => {
    if (!isObj(a) || !isText(a.name) || !isUrl(a.url)) return errors.push(`areas[${i}] needs a name and an official url`);
    const area: SkiArea = { name: a.name, url: a.url };
    for (const k of ['nameEn', 'nameZhTW'] as const) {
      if (a[k] == null) continue;
      if (isText(a[k])) area[k] = a[k];
      else errors.push(`areas[${i}].${k} must be text`);
    }
    for (const k of ['zone', 'note'] as const) {
      if (a[k] == null) continue;
      if (isLocalized(a[k])) area[k] = a[k];
      else errors.push(`areas[${i}].${k} needs en and zhTW`);
    }
    for (const [k, max] of [['lifts', 100], ['runs', 200], ['baseM', 4000], ['topM', 4000], ['longestM', 15000]] as const) {
      if (a[k] == null) continue;
      if (isNum(a[k], max) && Number.isInteger(a[k])) area[k] = a[k];
      else errors.push(`areas[${i}].${k} must be a whole number from 1 to ${max}`);
    }
    if (area.baseM && area.topM && area.baseM > area.topM) errors.push(`areas[${i}] base is above its top`);
    if (a.trailMap != null) {
      if (isUrl(a.trailMap)) area.trailMap = a.trailMap;
      else errors.push(`areas[${i}].trailMap must be an http(s) url`);
    }
    areas.push(area);
  });
  if (areas.length) {
    out.areas = areas;
    if (isUrl(raw.areasSource)) out.areasSource = raw.areasSource;
    else errors.push('areasSource must be the official page listing the areas');
  }

  return { details: out, errors };
}

/** True when a details file has anything to show. */
export const hasDetails = (d: ResortDetails): boolean =>
  d.liveCams.length > 0 || d.courses.length > 0 || Boolean(d.access) || Boolean(d.tickets) || Boolean(d.bus) || Boolean(d.contact) || Boolean(d.areas);

/** The saved details for a resort, or null when there are none. */
export async function loadDetails(
  id: string,
  fetchFn: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<ResortDetails | null> {
  try {
    const res = await fetchFn(`./data/details/${id}.json`);
    if (!res.ok) return null;
    const { details } = parseDetails(await res.json());
    return details && details.id === id && hasDetails(details) ? details : null;
  } catch {
    return null;
  }
}

/** ¥6,800 */
export const formatYen = (n: number): string => `¥${n.toLocaleString('en-US')}`;

/** 1,410 m, or 2.3 km from 2,000 m up. */
export const formatLength = (m: number): string =>
  m >= 2000 ? `${(Math.round(m / 100) / 10).toLocaleString('en-US')} km` : `${m.toLocaleString('en-US')} m`;

const LEVEL_OF: Record<Difficulty, CourseLevel | undefined> = {
  novice: 'beginner', easy: 'beginner', intermediate: 'intermediate', advanced: 'advanced',
  expert: 'expert', freeride: 'expert', unknown: undefined,
};

/** Named OSM runs as courses, for resorts without an official list. */
export function coursesFromRuns(d: PisteData): Course[] {
  const byName = new Map<string, { length: number; rank: number }>();
  for (const r of d.runs) {
    if (!r.name) continue;
    const level = LEVEL_OF[r.difficulty];
    const rank = level ? COURSE_LEVELS.indexOf(level) : -1;
    const length = r.line.slice(1).reduce((sum, p, i) => sum + distanceM(r.line[i]!, p), 0);
    const seen = byName.get(r.name);
    byName.set(r.name, { length: (seen?.length ?? 0) + length, rank: Math.max(seen?.rank ?? -1, rank) });
  }
  return [...byName].map(([name, { length, rank }]) => {
    const course: Course = { name, lengthM: Math.round(length) };
    const level = COURSE_LEVELS[rank];
    return level ? { ...course, level } : course;
  });
}

/** "2026-27" for any day from July 2026 to June 2027. */
export function currentSeason(today: string): string {
  const y = Number(today.slice(0, 4));
  const start = Number(today.slice(5, 7)) >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export interface CourseSummary {
  count: number;
  longestM?: number;
  steepestDeg?: number;
  byLevel: Record<CourseLevel | 'unknown', number>;
}

export function courseSummary(courses: Course[]): CourseSummary {
  const byLevel = { beginner: 0, intermediate: 0, advanced: 0, expert: 0, unknown: 0 };
  for (const c of courses) byLevel[c.level ?? 'unknown'] += 1;
  const max = (xs: (number | undefined)[]) => {
    const ns = xs.filter((x): x is number => x !== undefined);
    return ns.length ? Math.max(...ns) : undefined;
  };
  const longestM = max(courses.map((c) => c.lengthM));
  const steepestDeg = max(courses.map((c) => c.maxSlopeDeg));
  return { count: courses.length, ...(longestM ? { longestM } : {}), ...(steepestDeg ? { steepestDeg } : {}), byLevel };
}

/**
 * A name reduced for matching: full/half width and case folded, hiragana as
 * katakana, and without spaces, punctuation, long-vowel marks, bracketed codes
 * such as "(HZ-1)", or words like コース and "course".
 */
export function matchKey(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/[(（[［][^)）\]］]*[)）\]］]/g, '')
    .replace(/コース|ゲレンデ|スロープ|course|run|slope/g, '')
    .replace(/[\s・ー\-_.,'’!?~〜]/g, '');
}

/** Indexes of the OpenStreetMap runs that are this course, by name; often several pieces of one run. */
export function runsForCourse(course: Pick<Course, 'name' | 'nameEn'>, runs: Run[]): number[] {
  const keys = new Set([course.name, course.nameEn].filter((n): n is string => Boolean(n)).map(matchKey).filter(Boolean));
  if (!keys.size) return [];
  return runs.flatMap((r, i) => (r.name && keys.has(matchKey(r.name)) ? [i] : []));
}
