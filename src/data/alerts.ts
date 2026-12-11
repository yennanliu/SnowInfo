/**
 * Serious-weather and closure alerts for each resort, from two sources:
 * - JMA (気象庁) weather warnings for the resort's municipality: blizzard, heavy
 *   snow and storm warnings and special warnings. The weather job fetches them
 *   every 3 hours into public/data/alerts.json (see scripts/update-weather.ts).
 * - Closures confirmed by hand from official resort news, in
 *   public/data/closures.json.
 */
import type { Resort } from '../types';

export const ALERT_KINDS = ['blizzard', 'heavy_snow', 'storm', 'closed', 'partly_closed'] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** `special` is a JMA special warning (特別警報): the most serious. */
export const ALERT_LEVELS = ['special', 'warning'] as const;
export type AlertLevel = (typeof ALERT_LEVELS)[number];

export interface ResortAlert {
  kind: AlertKind;
  level: AlertLevel;
  source: 'jma' | 'official';
  /** When JMA issued its latest report (ISO time), or the closure date (YYYY-MM-DD). */
  since: string;
  sourceUrl: string;
  note?: { en: string; zhTW: string };
}

export type AlertsById = Record<string, ResortAlert[]>;

// ---------------------------------------------------------------------------
// JMA warnings

export const JMA_AREA_URL = 'https://www.jma.go.jp/bosai/common/const/area.json';
/**
 * JMA's warning file for one forecast office. Since JMA's new warning system
 * (May 2026) this is warning/data/r8/; the old warning/data/warning/ files
 * stopped updating on 2026-05-28.
 */
export const jmaWarningUrl = (office: string) => `https://www.jma.go.jp/bosai/warning/data/r8/${office}.json`;
export const jmaPageUrl = (area: string) =>
  `https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=${area}&lang=ja`;

/** JMA warning codes shown as alerts. Advisories (注意報) are left out: too common to be news. */
export const JMA_CODES: Record<string, { kind: AlertKind; level: AlertLevel }> = {
  '32': { kind: 'blizzard', level: 'special' }, // 暴風雪特別警報
  '36': { kind: 'heavy_snow', level: 'special' }, // 大雪特別警報
  '35': { kind: 'storm', level: 'special' }, // 暴風特別警報
  '02': { kind: 'blizzard', level: 'warning' }, // 暴風雪警報
  '06': { kind: 'heavy_snow', level: 'warning' }, // 大雪警報
  '05': { kind: 'storm', level: 'warning' }, // 暴風警報
};
/**
 * Whether a warning status means "in force" for a code of the given level:
 * newly issued, continued, or raised to it (注意報から警報, 警報から特別警報).
 * A status that lowers it (警報から注意報) or lifts it (解除) does not count.
 */
function inForce(status: string, level: AlertLevel): boolean {
  if (status === '発表' || status === '継続') return true;
  const to = /から(.+)$/.exec(status)?.[1];
  return level === 'special' ? to === '特別警報' : to === '警報';
}

/**
 * The JMA area (class20) for resorts whose municipality JMA splits into parts, or
 * whose name is shared with a town in another prefecture. Picked from where the
 * slopes are; the rest match their municipality by name.
 */
export const JMA_AREA_PICKS: Record<string, string> = {
  'akan-royal-valley': '0120602', // 釧路市阿寒
  'kokusetsu-akankohan': '0120602', // 釧路市阿寒
  'biwako-valley': '2520102', // 大津市北部
  edelweiss: '0920603', // 日光市藤原
  'nikko-yumoto-onsen': '0920602', // 日光市日光
  'greenpia-onuma': '0134500', // 森町 (Hokkaido)
  'mori-chomin': '0134500', // 森町 (Hokkaido)
  'haboro-chomin-skijo-byu': '0148401', // 羽幌町
  'hidaka-kokusai': '0160101', // 日高町日高 (Hokkaido)
  'mt-norikura': '2020202', // 松本市乗鞍上高地
  'shinshu-matsumoto-nomugitoge': '2020202', // 松本市乗鞍上高地
  'northern-arc-resort': '0120801', // 北見市北見
  'rubeshibe-cho-happodai': '0120801', // 北見市北見
  'wakamatsu-shimin': '0120801', // 北見市北見
  onikobe: '0421502', // 大崎市西部
  'sendai-izumigatake': '0410002', // 仙台市西部
  'spring-valley-sendai-izumi': '0410002', // 仙台市西部
  'tateyama-sanroku': '1620112', // 富山市山間部東
  'ushidake-onsen': '1620113', // 富山市山間部西
  togakushi: '2020112', // 長野市鬼無里戸隠
  'yakumo-choei': '0134601', // 八雲町八雲
};

/** The slice of JMA's area.json used here. */
export interface JmaAreaFile {
  offices: Record<string, { name: string }>;
  class10s: Record<string, { parent: string }>;
  class15s: Record<string, { parent: string }>;
  class20s: Record<string, { name: string; parent: string }>;
}

/**
 * The slice of one JMA warning report used here. JMA splits its warnings into
 * several report types (dataTypeCode VPWW55, VPWW56, ...); an office's file
 * holds the latest report of each type.
 */
export interface JmaWarningReport {
  reportDatetime: string;
  dataTypeCode?: string;
  warning: {
    /** Wider areas (class10); not used, resorts are placed by class20 area. */
    class10Items?: { areaCode: string; kinds?: { code?: string; status: string }[] }[];
    class20Items?: { areaCode: string; kinds?: { code?: string; status: string }[] }[];
  };
}

/** A JMA warning file (warning/data/r8/<office>.json). */
export type JmaWarningFile = JmaWarningReport[];

type Placed = Pick<Resort, 'id' | 'municipality'>;

/** The JMA class20 area a resort is in, or null when its municipality can't be matched. */
export function jmaAreaFor(resort: Placed, area: Pick<JmaAreaFile, 'class20s'>): string | null {
  const pick = JMA_AREA_PICKS[resort.id];
  if (pick) return pick in area.class20s ? pick : null;
  const name = resort.municipality.ja;
  if (!name) return null;
  const entries = Object.entries(area.class20s);
  const exact = entries.filter(([, a]) => a.name === name);
  if (exact.length === 1) return exact[0]![0];
  if (exact.length > 1) return null;
  const prefixed = entries.filter(([, a]) => a.name.startsWith(name));
  return prefixed.length === 1 ? prefixed[0]![0] : null;
}

/** The forecast office (warning file) that covers a class20 area. */
export function jmaOfficeOf(code: string, area: JmaAreaFile): string | null {
  const c15 = area.class20s[code]?.parent;
  const c10 = c15 ? area.class15s[c15]?.parent : undefined;
  const office = c10 ? area.class10s[c10]?.parent : undefined;
  return office && office in area.offices ? office : null;
}

/**
 * Warnings in force for each class20 area of one warning file, joined over its
 * reports. A warning in more than one report is dated by the newest.
 */
export function jmaAreaAlerts(file: JmaWarningFile): Record<string, ResortAlert[]> {
  const byArea: Record<string, ResortAlert[]> = {};
  const newestFirst = [...file].sort((a, b) => Date.parse(b.reportDatetime) - Date.parse(a.reportDatetime));
  for (const report of newestFirst) {
    for (const item of report.warning.class20Items ?? []) {
      if (!/^\d{7}$/.test(item.areaCode)) continue;
      const alerts = (byArea[item.areaCode] ??= []);
      for (const k of item.kinds ?? []) {
        const def = k.code ? JMA_CODES[k.code] : undefined;
        if (!def || !inForce(k.status, def.level)) continue;
        if (alerts.some((x) => x.kind === def.kind && x.level === def.level)) continue;
        alerts.push({ ...def, source: 'jma', since: report.reportDatetime, sourceUrl: jmaPageUrl(item.areaCode) });
      }
    }
  }
  const out: Record<string, ResortAlert[]> = {};
  for (const [code, alerts] of Object.entries(byArea)) if (alerts.length) out[code] = sortAlerts(alerts);
  return out;
}

/** The newest report time in a warning file, or null when it has none. */
export function newestJmaReport(file: JmaWarningFile): string | null {
  const times = file.map((r) => r.reportDatetime).filter((t) => !Number.isNaN(Date.parse(t)));
  return times.length ? times.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function isWarningReport(v: unknown): v is JmaWarningReport {
  if (!isObj(v) || typeof v.reportDatetime !== 'string' || !isObj(v.warning)) return false;
  const items = v.warning.class20Items;
  if (items === undefined) return true;
  return Array.isArray(items) && items.every((i) => isObj(i) && typeof i.areaCode === 'string' && (i.kinds === undefined || Array.isArray(i.kinds)));
}

function isWarningFile(v: unknown): v is JmaWarningFile {
  return Array.isArray(v) && v.length > 0 && v.every(isWarningReport);
}

function isAreaFile(v: unknown): v is JmaAreaFile {
  return isObj(v) && isObj(v.offices) && isObj(v.class10s) && isObj(v.class15s) && isObj(v.class20s);
}

/**
 * Fetches JMA's area list and the warning file of every office with a resort,
 * and returns the warnings in force at each resort. A failed office file only
 * loses that office's resorts (listed in `failedOffices`).
 */
export async function fetchJmaAlerts(
  resorts: Placed[],
  fetchJson: (url: string) => Promise<unknown>,
): Promise<{ alerts: AlertsById; unmatched: string[]; failedOffices: string[]; officeCount: number; newestReport: string | null }> {
  const area = await fetchJson(JMA_AREA_URL);
  if (!isAreaFile(area)) throw new Error('JMA sent an unexpected area list');
  const unmatched: string[] = [];
  const placed: { id: string; code: string; office: string }[] = [];
  for (const r of resorts) {
    const code = jmaAreaFor(r, area);
    const office = code ? jmaOfficeOf(code, area) : null;
    if (code && office) placed.push({ id: r.id, code, office });
    else unmatched.push(r.id);
  }
  const offices = [...new Set(placed.map((p) => p.office))].sort();
  const failedOffices: string[] = [];
  const byArea: Record<string, ResortAlert[]> = {};
  let newestReport: string | null = null;
  await Promise.all(
    offices.map(async (office) => {
      try {
        const file = await fetchJson(jmaWarningUrl(office));
        if (!isWarningFile(file)) throw new Error('unexpected file');
        Object.assign(byArea, jmaAreaAlerts(file));
        const newest = newestJmaReport(file);
        if (newest && (!newestReport || Date.parse(newest) > Date.parse(newestReport))) newestReport = newest;
      } catch {
        failedOffices.push(office);
      }
    }),
  );
  const alerts: AlertsById = {};
  for (const p of placed) {
    const a = byArea[p.code];
    if (a?.length) alerts[p.id] = a;
  }
  return { alerts, unmatched, failedOffices: failedOffices.sort(), officeCount: offices.length, newestReport };
}

// ---------------------------------------------------------------------------
// public/data/alerts.json

export const ALERTS_PATH = './data/alerts.json';
/** The weather job aims to run every 3 hours; an older file is out of date and not shown. */
export const ALERTS_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 10 * 60 * 1000;

/**
 * JMA reports somewhere in Japan many times a day. When even the newest report
 * of all offices is this old, the source has stopped updating (as the old
 * warning files did when JMA changed its system) and the job should say so.
 */
export const JMA_STALE_MS = 2 * 24 * 60 * 60 * 1000;

/** Why the JMA warnings can't be trusted this run, or null when they can. */
export function jmaProblem(
  { failedOffices, officeCount, newestReport }: { failedOffices: readonly string[]; officeCount: number; newestReport: string | null },
  now: Date,
): string | null {
  if (officeCount > 0 && failedOffices.length === officeCount) return `no JMA office file could be read (${officeCount} offices)`;
  if (newestReport === null) return officeCount > 0 ? 'no JMA report in any office file' : null;
  const age = now.getTime() - Date.parse(newestReport);
  if (age > JMA_STALE_MS) return `the newest JMA warning report is from ${newestReport}: the source looks stale`;
  return null;
}

/** public/data/alerts.json as the weather job writes it: one resort per line, sorted by id. */
export function alertsJson(fetchedAt: string, alerts: AlertsById): string {
  const ids = Object.keys(alerts).sort();
  const body = ids.map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(alerts[id])}`).join(',\n');
  return `{\n  "fetchedAt": ${JSON.stringify(fetchedAt)},\n  "source": "jma",\n  "alerts": {${ids.length ? `\n${body}\n  ` : ''}}\n}\n`;
}

const isNote = (v: unknown) => isObj(v) && typeof v.en === 'string' && typeof v.zhTW === 'string';

function readAlert(v: unknown): ResortAlert | null {
  if (!isObj(v)) return null;
  if (!(ALERT_KINDS as readonly unknown[]).includes(v.kind) || !(ALERT_LEVELS as readonly unknown[]).includes(v.level)) return null;
  if ((v.source !== 'jma' && v.source !== 'official') || typeof v.since !== 'string') return null;
  if (typeof v.sourceUrl !== 'string' || !v.sourceUrl.startsWith('https://')) return null;
  if (v.note !== undefined && !isNote(v.note)) return null;
  return v as unknown as ResortAlert;
}

/** The alerts in a saved alerts.json, checked; empty when the file is malformed or out of date. */
export function readAlertsFile(v: unknown, now: Date): AlertsById {
  if (!isObj(v) || typeof v.fetchedAt !== 'string' || !isObj(v.alerts)) return {};
  const age = now.getTime() - Date.parse(v.fetchedAt);
  if (!(age >= -CLOCK_SKEW_MS && age < ALERTS_MAX_AGE_MS)) return {};
  const out: AlertsById = {};
  for (const [id, list] of Object.entries(v.alerts)) {
    if (!Array.isArray(list)) continue;
    const alerts = list.map(readAlert).filter((a): a is ResortAlert => a !== null);
    if (alerts.length) out[id] = alerts;
  }
  return out;
}

// ---------------------------------------------------------------------------
// public/data/closures.json

export const CLOSURES_PATH = './data/closures.json';
export const CLOSURE_KINDS = ['closed', 'partly_closed'] as const;
export type ClosureKind = (typeof CLOSURE_KINDS)[number];

/** A closure confirmed by hand from official resort news. */
export interface Closure {
  resortId: string;
  kind: ClosureKind;
  /** First day closed, YYYY-MM-DD (Japan time). */
  from: string;
  /** Last day closed, YYYY-MM-DD; just `from` when absent. */
  until?: string;
  sourceUrl: string;
  note?: { en: string; zhTW: string };
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Problems with one closure entry; pass `resortIds` to check the id too. */
export function closureProblems(c: unknown, resortIds?: ReadonlySet<string>): string[] {
  if (!isObj(c)) return ['must be an object'];
  const errors: string[] = [];
  const id = String(c.resortId ?? '');
  if (!id) errors.push('needs a resortId');
  else if (resortIds && !resortIds.has(id)) errors.push(`unknown resortId "${id}"`);
  if (!(CLOSURE_KINDS as readonly unknown[]).includes(c.kind)) errors.push(`kind must be one of ${CLOSURE_KINDS.join(', ')}`);
  if (!isDate(c.from)) errors.push('from must be YYYY-MM-DD');
  if (c.until !== undefined && !(isDate(c.until) && isDate(c.from) && c.until >= c.from)) {
    errors.push('until must be YYYY-MM-DD, on or after from');
  }
  if (typeof c.sourceUrl !== 'string' || !c.sourceUrl.startsWith('https://')) errors.push('sourceUrl must start with https://');
  if (c.note !== undefined && !isNote(c.note)) errors.push('note needs both en and zhTW');
  return errors;
}

/** Checks public/data/closures.json. Returns problems; empty when valid. */
export function validateClosures(data: unknown, resortIds: ReadonlySet<string>): string[] {
  if (!Array.isArray(data)) return ['closures.json must be a JSON array'];
  return data.flatMap((c: unknown, i) => closureProblems(c, resortIds).map((e) => `[${i}]: ${e}`));
}

/** Closures in effect today, as alerts by resort id. */
export function closureAlerts(closures: Closure[], today: string): AlertsById {
  const out: AlertsById = {};
  for (const c of closures) {
    if (today < c.from || today > (c.until ?? c.from)) continue;
    (out[c.resortId] ??= []).push({
      kind: c.kind,
      level: 'warning',
      source: 'official',
      since: c.from,
      sourceUrl: c.sourceUrl,
      ...(c.note ? { note: c.note } : {}),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Both together

const rank = (a: ResortAlert) =>
  (a.level === 'special' ? 0 : 2) + (a.kind === 'closed' ? 1 : a.kind === 'partly_closed' ? 3 : 2);

/** Most serious first: special warnings, closures, warnings, then partial closures. */
export function sortAlerts(alerts: ResortAlert[]): ResortAlert[] {
  return [...alerts].sort((a, b) => rank(a) - rank(b));
}

export function mergeAlerts(...sources: AlertsById[]): AlertsById {
  const out: AlertsById = {};
  for (const s of sources) for (const [id, list] of Object.entries(s)) out[id] = [...(out[id] ?? []), ...list];
  for (const id of Object.keys(out)) out[id] = sortAlerts(out[id]!);
  return out;
}

async function getJson(fetchFn: (url: string) => Promise<Response>, url: string): Promise<unknown> {
  try {
    const res = await fetchFn(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** JMA warnings and today's closures for every resort. Missing or broken files mean no alerts. */
export async function loadAlerts(
  fetchFn: (url: string) => Promise<Response>,
  now: Date,
  today: string,
): Promise<AlertsById> {
  const [jma, closures] = await Promise.all([getJson(fetchFn, ALERTS_PATH), getJson(fetchFn, CLOSURES_PATH)]);
  const valid = Array.isArray(closures) ? closures.filter((c: unknown): c is Closure => closureProblems(c).length === 0) : [];
  return mergeAlerts(readAlertsFile(jma, now), closureAlerts(valid, today));
}
