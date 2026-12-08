/**
 * SnowInfo query helper for the trip-planner skill. Node 18+, no dependencies.
 *
 * Reads the public SnowInfo data (the same files the website uses) and prints
 * Markdown, or JSON with --json. Run with no arguments for help.
 *
 *   node snowinfo.mjs find --from sapporo --level firstTimer --feature night --sort cost
 *   node snowinfo.mjs resort sapporo-teine --date 2027-02-10 --from sapporo
 *   node snowinfo.mjs audit sapporo-teine
 *   node snowinfo.mjs bases
 */

export const SITE = 'https://yennj12.js.org/SnowInfo/';
export const DEFAULT_DATA = `${SITE}data/`;

/** Same rules as the website (src/data/status.ts). */
export const THRESHOLDS = { openDepthCm: 30, baseDepthCm: 5, snowfall7dCm: 10, readyWindowDays: 14, noSnowWindowDays: 45, overrideMaxAgeDays: 7 };

export const LEVELS = ['firstTimer', 'snowplough', 'sTurns', 'carving', 'steeps', 'expert'];
export const FEATURES = ['night', 'powder', 'moguls', 'forest', 'park', 'longRun', 'family', 'gondola', 'bus'];

/** Places people stay or arrive at. `bus` matches the start of a bus route ("from"). */
export const BASES = {
  sapporo: { name: 'Sapporo Station', lat: 43.0687, lon: 141.3508, bus: /sapporo|札幌|susukino|すすきの|odori|大通|makomanai|真駒内/i },
  'new-chitose': { name: 'New Chitose Airport', lat: 42.7752, lon: 141.6923, bus: /chitose|airport|空港/i },
  otaru: { name: 'Otaru Station', lat: 43.1979, lon: 140.994, bus: /otaru|小樽/i },
  jozankei: { name: 'Jozankei Onsen', lat: 42.9676, lon: 141.1663, bus: /jozankei|定山渓/i },
  niseko: { name: 'Niseko (Hirafu village)', lat: 42.8605, lon: 140.7037, bus: /niseko|hirafu|kutchan|倶知安|ニセコ/i },
  kutchan: { name: 'Kutchan Station', lat: 42.9019, lon: 140.7594, bus: /kutchan|倶知安/i },
  asahikawa: { name: 'Asahikawa Station', lat: 43.7627, lon: 142.3586, bus: /asahikawa|旭川/i },
  'asahikawa-airport': { name: 'Asahikawa Airport', lat: 43.6708, lon: 142.4475, bus: /asahikawa airport|旭川空港/i },
  furano: { name: 'Furano Station', lat: 43.3524, lon: 142.3833, bus: /furano|富良野/i },
  hakodate: { name: 'Hakodate Station', lat: 41.7737, lon: 140.7266, bus: /hakodate|函館/i },
  obihiro: { name: 'Obihiro Station', lat: 42.9173, lon: 143.2045, bus: /obihiro|帯広/i },
  kushiro: { name: 'Kushiro Station', lat: 42.99, lon: 144.382, bus: /kushiro|釧路/i },
  // Honshu, Shikoku and Kyushu: the same gateway points as the website's compare page (src/data/hubs.ts), plus resort towns.
  aomori: { name: 'Aomori Station', lat: 40.8286, lon: 140.7346, bus: /aomori|青森/i },
  morioka: { name: 'Morioka Station', lat: 39.7016, lon: 141.1365, bus: /morioka|盛岡/i },
  sendai: { name: 'Sendai Station', lat: 38.2601, lon: 140.8822, bus: /sendai|仙台/i },
  yamagata: { name: 'Yamagata Station', lat: 38.2484, lon: 140.3276, bus: /yamagata station|山形駅/i },
  niigata: { name: 'Niigata Station', lat: 37.9122, lon: 139.0611, bus: /niigata station|新潟駅/i },
  'echigo-yuzawa': { name: 'Echigo-Yuzawa Station', lat: 36.9357, lon: 138.8094, bus: /echigo[- ]yuzawa|越後湯沢|越後湯澤/i },
  tokyo: { name: 'Tokyo Station', lat: 35.6812, lon: 139.7671, bus: /tokyo|東京|shinjuku|新宿|ikebukuro|池袋|shibuya|渋谷|澀谷|haneda|羽田/i },
  haneda: { name: 'Haneda Airport', lat: 35.5494, lon: 139.7798, bus: /haneda|羽田/i },
  narita: { name: 'Narita Airport', lat: 35.772, lon: 140.3929, bus: /narita|成田/i },
  karuizawa: { name: 'Karuizawa Station', lat: 36.3428, lon: 138.6351, bus: /karuizawa|軽井沢|輕井澤/i },
  nagano: { name: 'Nagano Station', lat: 36.6431, lon: 138.1886, bus: /nagano station|長野駅|長野站/i },
  iiyama: { name: 'Iiyama Station', lat: 36.8452, lon: 138.3594, bus: /iiyama|飯山/i },
  hakuba: { name: 'Hakuba (Happo bus terminal)', lat: 36.6982, lon: 137.8566, bus: /hakuba|白馬/i },
  matsumoto: { name: 'Matsumoto Station', lat: 36.2309, lon: 137.9645, bus: /matsumoto|松本/i },
  kanazawa: { name: 'Kanazawa Station', lat: 36.5781, lon: 136.6476, bus: /kanazawa|金沢|金澤/i },
  nagoya: { name: 'Nagoya Station', lat: 35.1709, lon: 136.8815, bus: /nagoya|名古屋/i },
  kyoto: { name: 'Kyoto Station', lat: 34.9858, lon: 135.7588, bus: /kyoto|京都/i },
  osaka: { name: 'Osaka Station (Umeda)', lat: 34.7025, lon: 135.4959, bus: /osaka|大阪|umeda|梅田|namba|難波/i },
  'kansai-airport': { name: 'Kansai Airport', lat: 34.4338, lon: 135.2263, bus: /kansai airport|関西空港|關西機場/i },
  hiroshima: { name: 'Hiroshima Station', lat: 34.3976, lon: 132.4754, bus: /hiroshima|広島|廣島/i },
  matsuyama: { name: 'Matsuyama Station', lat: 33.8338, lon: 132.7516, bus: /matsuyama|松山/i },
  fukuoka: { name: 'Hakata Station', lat: 33.5897, lon: 130.4207, bus: /fukuoka|福岡|hakata|博多/i },
};

/* ---------- small helpers ---------- */

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
/** Straight-line distance in km. */
export function distanceKm(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** Today in Japan (UTC+9), YYYY-MM-DD. */
export const todayInJapan = (now = new Date()) => new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);

/** "2026-27" for any date from July 2026 to June 2027. */
export function seasonOf(date) {
  const y = Number(date.slice(0, 4));
  const start = Number(date.slice(5, 7)) >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** A base name or "lat,lon" as a point. */
export function parsePlace(text) {
  if (!text) return null;
  const base = BASES[text.toLowerCase()];
  if (base) return { key: text.toLowerCase(), ...base };
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (m) return { key: 'point', name: `${m[1]},${m[2]}`, lat: Number(m[1]), lon: Number(m[2]), bus: null };
  throw new Error(`Unknown place "${text}". Use one of: ${Object.keys(BASES).join(', ')}, or "lat,lon".`);
}

/* ---------- the website's status rules ---------- */

export function computeStatus(resort, cond, override, today, t = THRESHOLDS) {
  if (override && daysBetween(override.updatedAt, today) >= 0 && daysBetween(override.updatedAt, today) < t.overrideMaxAgeDays) {
    return { status: override.status, source: 'official' };
  }
  const est = (status) => ({ status, source: 'estimated' });
  if (resort.availability === 'not_operating') return est('off_season');
  const snowy = (c) => c.snowDepthCm >= t.baseDepthCm || c.snowfall7dCm >= t.snowfall7dCm;
  const s = resort.season;
  if (!s) {
    if (!cond) return est('off_season');
    if (snowy(cond)) return est('base_building');
    return est([11, 12, 1, 2, 3, 4].includes(Number(today.slice(5, 7))) ? 'no_snow' : 'off_season');
  }
  if (today > s.plannedClose) return est('season_ended');
  const inSeason = today >= s.plannedOpen;
  const toOpen = daysBetween(today, s.plannedOpen);
  if (!cond) return est(inSeason ? 'open' : toOpen <= t.readyWindowDays ? 'ready_to_open' : 'off_season');
  const deep = cond.snowDepthCm >= t.openDepthCm;
  if (inSeason && deep) return est('open');
  if (!inSeason && toOpen <= t.readyWindowDays && deep) return est('ready_to_open');
  if (snowy(cond)) return est('base_building');
  if (inSeason || toOpen <= t.noSnowWindowDays) return est('no_snow');
  return est('off_season');
}

/** Whether a trip date falls in the resort's planned season. */
export function seasonOn(resort, date) {
  if (resort.availability === 'not_operating') return 'not operating this season';
  const s = resort.season;
  if (!s) return 'dates not announced';
  if (date < s.plannedOpen) return `before planned opening (${s.plannedOpen}${s.approximate ? ', approximate' : ''})`;
  if (date > s.plannedClose) return `after planned closing (${s.plannedClose}${s.approximate ? ', approximate' : ''})`;
  return `in planned season (${s.plannedOpen} to ${s.plannedClose}${s.approximate ? ', approximate' : ''})`;
}

/* ---------- prices and buses ---------- */

/** The regular adult day pass: the cheapest "day" row that is not a spring or special price. */
export function dayPass(details) {
  const rows = details?.tickets?.rows ?? [];
  const regular = rows.filter((r) => r.type === 'day' && r.adult && !/spring|春|special|early|期間|限定/i.test(r.label.en + r.label.zhTW));
  const pick = (regular.length ? regular : rows.filter((r) => r.type === 'day' && r.adult)).sort((a, b) => a.adult - b.adult)[0];
  return pick ? { adult: pick.adult, child: pick.child ?? null, label: pick.label.en, season: details.tickets.season ?? null, source: details.tickets.source } : null;
}

/** Bus routes from a base, cheapest first. Package fares sort after regular ones. */
export function busesFrom(details, base) {
  if (!base?.bus) return [];
  return (details?.bus?.routes ?? [])
    .filter((r) => base.bus.test(r.from.en) || base.bus.test(r.from.zhTW))
    .map((r) => ({
      from: r.from.en, operator: r.operator.en, minutes: r.minutes ?? null,
      adult: r.free ? 0 : r.adult ?? null, free: Boolean(r.free), reservation: Boolean(r.reservation),
      package: r.fareType === 'package', note: r.note?.en ?? null, url: r.url, season: details.bus.season ?? null,
    }))
    .sort((a, b) => Number(a.package) - Number(b.package) || (a.adult ?? 1e9) - (b.adult ?? 1e9));
}

/** Rough cost of one ski day for one adult: day pass plus a return bus from the base, when both are known. */
export function dayCost(pass, bus) {
  if (!pass) return null;
  if (!bus || bus.adult == null) return { total: pass.adult, parts: `day pass ¥${pass.adult}`, includesBus: false };
  if (bus.package) return { total: pass.adult, parts: `day pass ¥${pass.adult}; bus is a tour package (¥${bus.adult}), not added`, includesBus: false };
  return { total: pass.adult + 2 * bus.adult, parts: `day pass ¥${pass.adult} + bus ¥${bus.adult} × 2`, includesBus: true };
}

/* ---------- typical weather for a date (10-season normals) ---------- */

/** Index into a normals array (day 0 = October 1 of the season's first year). */
export function normalsIndex(date) {
  const start = `${seasonOf(date).slice(0, 4)}-10-01`;
  return daysBetween(start, date);
}

export function typicalOn(normals, date) {
  const i = normalsIndex(date);
  if (!normals || i < 0 || i >= normals.snow.length) return null;
  const week = normals.snow.slice(Math.max(0, i - 3), i + 4);
  return {
    seasons: normals.seasons,
    weekSnowfallCm: Math.round(week.reduce((a, b) => a + b, 0)),
    seasonSnowfallSoFarCm: { mean: Math.round(normals.cumMean[i]), min: Math.round(normals.cumMin[i]), max: Math.round(normals.cumMax[i]) },
    tMaxC: normals.tMax[i], tMinC: normals.tMin[i],
  };
}

/* ---------- data access ---------- */

export function makeLoader(base = DEFAULT_DATA, fetchFn = globalThis.fetch) {
  const cache = new Map();
  const isUrl = /^https?:/.test(base);
  const root = base.endsWith('/') ? base : `${base}/`;
  const get = (path) => {
    if (!cache.has(path)) {
      cache.set(path, (async () => {
        if (isUrl) {
          const res = await fetchFn(root + path);
          if (res.status === 404) return null;
          // Some static hosts answer a missing file with their HTML page instead of a 404.
          if (res.ok && /text\/html/i.test(res.headers?.get?.('content-type') ?? '')) return null;
          if (!res.ok) throw new Error(`${root + path}: HTTP ${res.status}`);
          return res.json();
        }
        const fsModule = 'node:fs/promises'; // a variable, so browser bundlers leave it alone
        const { readFile } = await import(/* @vite-ignore */ fsModule);
        try {
          return JSON.parse(await readFile(root + path, 'utf8'));
        } catch (e) {
          if (e.code === 'ENOENT') return null;
          throw e;
        }
      })());
    }
    return cache.get(path);
  };
  return {
    resorts: () => get('resorts.json'),
    conditions: () => get('conditions.json'),
    overrides: () => get('status-overrides.json').then((x) => x ?? []),
    details: (id) => get(`details/${id}.json`),
    normals: (id) => get(`normals/${id}.json`),
    pistes: (id) => get(`pistes/${id}.json`),
    transfers: () => get('transfers.json'),
  };
}

const pool = async (items, n, fn) => {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
};

/* ---------- commands ---------- */

export const pageUrl = (id) => `${SITE}resort/${id}/`;

/** Resorts matching the filters, with the numbers a trip plan needs. */
export async function find(load, opts) {
  const today = opts.today ?? todayInJapan();
  const date = opts.date ?? today;
  const from = parsePlace(opts.from);
  const [resorts, cond, overrides] = await Promise.all([load.resorts(), load.conditions(), load.overrides()]);
  const conditions = cond?.conditions ?? {};
  let rows = resorts.filter((r) => {
    if (opts.region && r.region !== opts.region) return false;
    if (opts.q && !`${r.id} ${r.name.en} ${r.name.ja} ${r.name.zhTW ?? ''} ${r.municipality.en} ${r.municipality.ja}`.toLowerCase().includes(opts.q.toLowerCase())) return false;
    for (const l of opts.level ?? []) if ((r.profile?.fit?.[l] ?? 0) < 2) return false;
    for (const f of opts.feature ?? []) if (!r.profile?.features.includes(f)) return false;
    return true;
  });
  const needDetails = Boolean(from || opts.maxDayPass || opts.sort === 'cost' || opts.sort === 'price');
  const details = needDetails ? await pool(rows, 8, (r) => load.details(r.id)) : rows.map(() => null);
  let out = rows.map((r, i) => {
    const c = conditions[r.id] ?? null;
    const override = overrides.find((o) => o.resortId === r.id) ?? null;
    const pass = dayPass(details[i]);
    const buses = busesFrom(details[i], from);
    const km = from ? Math.round(distanceKm(from, r.location)) : null;
    return {
      id: r.id, name: r.name.en, nameZhTW: r.name.zhTW ?? null, nameJa: r.name.ja, town: r.municipality.en,
      statusToday: computeStatus(r, c, override, today),
      onDate: date !== today ? seasonOn(r, date) : null,
      snowDepthCm: c?.snowDepthCm ?? null, snowfall7dCm: c?.snowfall7dCm ?? null, forecast3dCm: c?.forecast3dCm ?? null,
      km, dayPass: pass, bus: buses[0] ?? null, dayCost: dayCost(pass, buses[0]),
      levels: r.profile?.fit ?? null, features: r.profile?.features ?? [],
      stats: r.stats ?? null, elevation: r.elevation ?? null, page: pageUrl(r.id), official: r.links.official ?? null,
    };
  });
  if (opts.maxKm) out = out.filter((x) => x.km != null && x.km <= opts.maxKm);
  if (opts.maxDayPass) out = out.filter((x) => x.dayPass && x.dayPass.adult <= opts.maxDayPass);
  if (opts.open) out = out.filter((x) => ['open', 'ready_to_open'].includes(x.statusToday.status) || (x.onDate ?? '').startsWith('in planned'));
  const by = {
    snow: (a, b) => (b.snowDepthCm ?? -1) - (a.snowDepthCm ?? -1),
    fresh: (a, b) => (b.snowfall7dCm ?? -1) - (a.snowfall7dCm ?? -1),
    distance: (a, b) => (a.km ?? 1e9) - (b.km ?? 1e9),
    price: (a, b) => (a.dayPass?.adult ?? 1e9) - (b.dayPass?.adult ?? 1e9),
    // A cost with the bus counted beats one that leaves travel out, however cheap the pass.
    cost: (a, b) => Number(Boolean(b.dayCost?.includesBus)) - Number(Boolean(a.dayCost?.includesBus)) || (a.dayCost?.total ?? 1e9) - (b.dayCost?.total ?? 1e9),
    size: (a, b) => (b.stats?.runs ?? -1) - (a.stats?.runs ?? -1),
  }[opts.sort ?? (from ? 'distance' : 'snow')];
  if (!by) throw new Error(`Unknown sort "${opts.sort}". Use snow, fresh, distance, price, cost or size.`);
  out.sort(by);
  return { today, date, from: from?.name ?? null, weatherFetchedAt: cond?.fetchedAt ?? null, total: out.length, resorts: out.slice(0, opts.limit ?? 15) };
}

/** Everything known about one resort. */
export async function resort(load, id, opts = {}) {
  const today = opts.today ?? todayInJapan();
  const from = parsePlace(opts.from);
  const [resorts, cond, overrides, details, normals] = await Promise.all([
    load.resorts(), load.conditions(), load.overrides(), load.details(id), load.normals(id),
  ]);
  const r = resorts.find((x) => x.id === id);
  if (!r) {
    const close = resorts.filter((x) => `${x.id} ${x.name.en} ${x.name.ja}`.toLowerCase().includes(id.toLowerCase().split('-')[0])).slice(0, 5).map((x) => x.id);
    throw new Error(`No resort "${id}".${close.length ? ` Did you mean: ${close.join(', ')}?` : ' Use `find --q <name>` to look it up.'}`);
  }
  const c = cond?.conditions?.[id] ?? null;
  const override = overrides.find((o) => o.resortId === id) ?? null;
  return {
    id, names: r.name, town: `${r.municipality.en} (${r.municipality.ja})`, location: r.location,
    page: pageUrl(id), official: r.links.official ?? null, intro: r.intro?.en ?? null,
    season: r.season, seasonNote: r.seasonNote, availability: r.availability,
    statusToday: computeStatus(r, c, override, today),
    onDate: opts.date ? seasonOn(r, opts.date) : null,
    typicalOnDate: opts.date ? typicalOn(normals, opts.date) : null,
    snowNow: c ? { ...c, daily: undefined, fetchedAt: cond.fetchedAt, note: 'Open-Meteo model estimate at the resort coordinates, not a measurement. base and summit, when present, are estimates at the height of the lowest and highest lift stations: use the summit for the snow up top.' } : null,
    forecastDaily: c?.daily ?? [],
    elevation: r.elevation ?? null, stats: r.stats ?? null, profile: r.profile ?? null,
    from: from ? { name: from.name, straightKm: Math.round(distanceKm(from, r.location)), buses: busesFrom(details, from) } : null,
    tickets: details?.tickets ?? null, dayPass: dayPass(details),
    busRoutes: details?.bus ?? null, access: details?.access ?? null,
    courses: (details?.courses ?? []).map((x) => ({ name: x.nameEn ?? x.name, ja: x.name, zhTW: x.nameZhTW ?? null, level: x.level ?? null, lengthM: x.lengthM ?? null, maxSlopeDeg: x.maxSlopeDeg ?? null })),
    liveCams: details?.liveCams ?? [], trailMap: r.trailMap ?? null, detailsCheckedAt: details?.checkedAt ?? null,
  };
}

/** How far the data for one resort can be trusted, field by field. */
export async function audit(load, id, opts = {}) {
  const today = opts.today ?? todayInJapan();
  const season = seasonOf(today);
  const [resorts, cond, overrides, details, normals] = await Promise.all([
    load.resorts(), load.conditions(), load.overrides(), load.details(id), load.normals(id),
  ]);
  const r = resorts.find((x) => x.id === id);
  if (!r) throw new Error(`No resort "${id}".`);
  const checks = [];
  const add = (field, grade, why, source = null) => checks.push({ field, grade, why, source });
  const age = (d) => daysBetween(d.slice(0, 10), today);

  add('Season dates', r.season ? (r.season.approximate ? 'medium' : 'high') : 'low',
    r.season ? `${r.seasonNote} (list checked ${r.checkedAt}, ${age(r.checkedAt)} days ago${r.season.approximate ? '; "early/mid/late" dates' : ''})` : 'No dates announced', r.links.official ?? r.links.snowjapan ?? null);

  const ov = overrides.find((o) => o.resortId === id);
  const fresh = ov && age(ov.updatedAt) < THRESHOLDS.overrideMaxAgeDays;
  add('Open / closed status', fresh ? 'high' : 'low',
    fresh ? `Confirmed from official news ${ov.updatedAt}` : 'Estimated from season dates and modelled snow depth; check the resort site before going', fresh ? ov.sourceUrl ?? null : r.links.official ?? null);

  const c = cond?.conditions?.[id];
  const hours = cond ? (Date.parse(today + 'T12:00:00+09:00') - Date.parse(cond.fetchedAt)) / 3600000 : Infinity;
  add('Snow depth and forecast', !c ? 'missing' : hours > 24 ? 'low' : 'medium',
    !c ? 'No weather data' : `Open-Meteo model at the resort coordinates, fetched ${cond.fetchedAt}; a model, not a measurement, and often below the slopes`, 'https://open-meteo.com/');

  add('Typical weather (normals)', normals ? 'medium' : 'missing',
    normals ? `${normals.seasons} seasons of ERA5 reanalysis, computed ${normals.computedAt.slice(0, 10)}` : 'Not saved yet; the site computes it in the browser', null);

  if (!details) {
    add('Tickets, buses, courses', 'missing', 'No details file: read the official site', r.links.official ?? null);
  } else {
    const t = details.tickets;
    add('Ticket prices', !t ? 'missing' : t.season === season ? 'high' : 'medium',
      !t ? 'Not listed' : `Season ${t.season ?? 'not stated'}${t.season && t.season !== season ? ` (current is ${season})` : ''}; read ${details.checkedAt}`, t?.source ?? null);
    const b = details.bus;
    if (b) {
      const pkg = b.routes.filter((x) => x.fareType === 'package').length;
      add('Bus routes and fares', b.season === season ? (pkg ? 'medium' : 'high') : 'low',
        `Season ${b.season ?? 'not stated'}${b.season && b.season !== season ? ` (current is ${season}; timetable may change)` : ''}; ${b.routes.length} routes${pkg ? `, ${pkg} sold as tour packages` : ''}${b.routes.some((x) => x.reservation) ? '; some need booking' : ''}`, b.source);
    } else {
      add('Bus routes and fares', 'missing', 'No bus data: check the official access page', details.access?.source ?? null);
    }
    add('Course list', details.courses.length ? 'high' : 'missing', details.courses.length ? `${details.courses.length} official courses` : 'No official list', details.coursesSource ?? null);
  }
  add('Level fit and features', !r.profile ? 'missing' : r.profile.source === 'official' ? 'medium' : 'low',
    !r.profile ? 'No course data to judge from' : `Rule of thumb from ${r.profile.source === 'official' ? 'the official course list' : 'OpenStreetMap runs'}; not a resort rating`, null);
  add('Trail map', r.trailMap?.imageUrl ? 'high' : r.trailMap ? 'medium' : 'missing',
    r.trailMap?.imageUrl ? 'Official image' : r.trailMap ? 'Official PDF or page only' : 'None found', r.trailMap?.officialPage ?? null);
  add('Hotels', 'missing', 'SnowInfo has no hotel data: search live, see references/planning.md', null);

  const score = { high: 3, medium: 2, low: 1, missing: 0 };
  const known = checks.filter((x) => x.grade !== 'missing');
  return {
    id, name: r.name.en, today, season, checks,
    overall: known.length ? Math.round((known.reduce((s, x) => s + score[x.grade], 0) / known.length / 3) * 100) : 0,
  };
}

/** Data coverage over all resorts. */
export async function auditAll(load, opts = {}) {
  const today = opts.today ?? todayInJapan();
  const season = seasonOf(today);
  const [resorts, cond] = await Promise.all([load.resorts(), load.conditions()]);
  const details = await pool(resorts, 8, (r) => load.details(r.id));
  const normals = await pool(resorts, 8, (r) => load.normals(r.id));
  const n = (f) => resorts.filter(f).length;
  const di = (f) => details.filter((d) => d && f(d)).length;
  return {
    today, season, resorts: resorts.length, weatherFetchedAt: cond?.fetchedAt ?? null,
    withSeasonDates: n((r) => r.season), approximateDates: n((r) => r.season?.approximate),
    withDetails: details.filter(Boolean).length,
    ticketsThisSeason: di((d) => d.tickets?.season === season), ticketsOlderOrUnstated: di((d) => d.tickets && d.tickets.season !== season),
    busThisSeason: di((d) => d.bus?.season === season), busOlderOrUnstated: di((d) => d.bus && d.bus.season !== season),
    packageBusRoutes: details.reduce((s, d) => s + (d?.bus?.routes.filter((x) => x.fareType === 'package').length ?? 0), 0),
    withProfile: n((r) => r.profile), withLevelFit: n((r) => r.profile?.fit),
    trailMapImage: n((r) => r.trailMap?.imageUrl), trailMapPdfOrPage: n((r) => r.trailMap && !r.trailMap.imageUrl),
    withNormals: normals.filter(Boolean).length,
  };
}

/* ---------- Markdown output ---------- */

const yen = (n) => (n == null ? '–' : `¥${n.toLocaleString('en-US')}`);
const cell = (v) => String(v ?? '–').replace(/\|/g, '/');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

export function findMarkdown(res) {
  const lines = [`Today (Japan): ${res.today}${res.date !== res.today ? ` · trip date ${res.date}` : ''}${res.from ? ` · from ${res.from}` : ''} · weather fetched ${res.weatherFetchedAt ?? 'n/a'} · ${res.total} match, showing ${res.resorts.length}`, ''];
  lines.push(table(
    ['Resort', 'Status today', ...(res.date !== res.today ? ['On trip date'] : []), 'Snow / 7d / next 3d (cm)', ...(res.from ? ['Km (straight)', 'Bus from base'] : []), 'Day pass', 'Day cost', 'Features', 'Page'],
    res.resorts.map((x) => [
      `${x.name}${x.nameZhTW ? ` (${x.nameZhTW})` : ''} \`${x.id}\``,
      `${x.statusToday.status} (${x.statusToday.source})`,
      ...(res.date !== res.today ? [x.onDate] : []),
      x.snowDepthCm == null ? '–' : `${x.snowDepthCm} / ${x.snowfall7dCm} / ${x.forecast3dCm}`,
      ...(res.from ? [x.km, x.bus ? `${x.bus.package ? 'tour package ' : ''}${x.bus.free ? 'free' : x.bus.adult == null ? 'fare ?' : yen(x.bus.adult)}, ${x.bus.minutes ?? '?'} min${x.bus.reservation ? ', book ahead' : ''}` : 'none listed'] : []),
      x.dayPass ? `${yen(x.dayPass.adult)} (${x.dayPass.season ?? 'season?'})` : '–',
      x.dayCost ? `${yen(x.dayCost.total)}${x.dayCost.includesBus ? ' incl. bus' : ''}` : '–',
      x.features.join(', ') || '–',
      x.page,
    ]),
  ));
  return lines.join('\n');
}

/** Airport and city transfers (public/data/transfers.json), optionally only those touching one base. */
export async function transfers(load, opts = {}) {
  const file = (await load.transfers?.()) ?? { checkedAt: null, routes: [] };
  const routes = opts.from ? file.routes.filter((r) => r.from === opts.from || r.to === opts.from) : file.routes;
  return { checkedAt: file.checkedAt, routes };
}

export function transfersMarkdown(t) {
  const yen = (n) => (n ? `¥${n.toLocaleString('en-US')}` : '–');
  if (!t.routes.length) return 'No transfers saved for that place. Search the operators\' own pages, and say the fare is from a search.';
  return [
    `Transfers from the official pages, checked ${t.checkedAt}. One-way fares.`, '',
    table(['From → to', 'How', 'Stops', 'Adult', 'Child', 'Note', 'Source'], t.routes.map((r) => [
      `${BASES[r.from]?.name ?? r.from} → ${BASES[r.to]?.name ?? r.to}`, r.operator.en, r.stops.en,
      r.reserved ? `${yen(r.adult)} (reserved ${yen(r.reserved)})` : yen(r.adult), yen(r.child), r.note.en, r.sources.join(' '),
    ])),
  ].join('\n');
}

export function auditMarkdown(a) {
  return [
    `Data audit for ${a.name} (\`${a.id}\`), ${a.today}, season ${a.season}. Overall confidence ${a.overall}/100 (fields with data).`, '',
    table(['Field', 'Confidence', 'Why', 'Check at'], a.checks.map((c) => [c.field, c.grade, c.why, c.source ?? '–'])),
  ].join('\n');
}

/* ---------- CLI ---------- */

const HELP = `SnowInfo trip-planner helper (data: ${DEFAULT_DATA})

Commands
  find      Resorts matching filters, with snow, distance, prices and buses
  resort    Everything about one resort: <id>
  audit     How trustworthy one resort's data is: <id>, or --all for coverage
  bases     Places you can use with --from
  transfers Airport and city transfer fares (bus, train); --from <base> to filter

Options
  --from <base|lat,lon>     Distance, buses and day cost from here (see \`bases\`)
  --date YYYY-MM-DD         Trip date: planned season on that day, typical snow
  --level a,b               ${LEVELS.join(', ')}
  --feature a,b             ${FEATURES.join(', ')}
  --max-km N                Straight-line km from --from
  --max-day-pass N          Adult day pass at most ¥N
  --open                    Open or about to open today (or in season on --date)
  --q text                  Name or town contains text (any language)
  --region <name>           hokkaido, tohoku, kanto, chubu, kansai, chugoku, shikoku, kyushu
  --sort snow|fresh|distance|price|cost|size
  --limit N                 Rows to show (default 15)
  --data <url|dir>          Data location (default: the live site; a repo's public/data also works)
  --json                    JSON instead of Markdown`;

export function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { opts._.push(a); continue; }
    const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (key === 'json' || key === 'open' || key === 'all' || key === 'help') { opts[key] = true; continue; }
    const v = argv[++i];
    if (v === undefined) throw new Error(`${a} needs a value`);
    opts[key] = ['level', 'feature'].includes(key) ? v.split(',').map((s) => s.trim()).filter(Boolean)
      : ['maxKm', 'maxDayPass', 'limit'].includes(key) ? Number(v) : v;
  }
  for (const l of opts.level ?? []) if (!LEVELS.includes(l)) throw new Error(`Unknown level "${l}". Use: ${LEVELS.join(', ')}`);
  for (const f of opts.feature ?? []) if (!FEATURES.includes(f)) throw new Error(`Unknown feature "${f}". Use: ${FEATURES.join(', ')}`);
  if (opts.date && !/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) throw new Error('--date must be YYYY-MM-DD');
  return opts;
}

async function main(argv) {
  const opts = parseArgs(argv);
  const [cmd, arg] = opts._;
  if (!cmd || opts.help) return console.log(HELP);
  const load = makeLoader(opts.data ?? DEFAULT_DATA);
  const print = (x, md) => console.log(opts.json ? JSON.stringify(x, null, 2) : md(x));
  if (cmd === 'bases') return print(BASES, (b) => table(['--from', 'Place', 'Lat, lon'], Object.entries(b).map(([k, v]) => [k, v.name, `${v.lat}, ${v.lon}`])));
  if (cmd === 'transfers') return print(await transfers(load, opts), transfersMarkdown);
  if (cmd === 'find') return print(await find(load, opts), findMarkdown);
  if (cmd === 'resort') {
    if (!arg) throw new Error('resort needs an id; use `find --q <name>` to look one up');
    return console.log(JSON.stringify(await resort(load, arg, opts), null, 2));
  }
  if (cmd === 'audit') {
    if (opts.all) return print(await auditAll(load, opts), (x) => table(['Measure', 'Value'], Object.entries(x)));
    if (!arg) throw new Error('audit needs an id, or --all');
    return print(await audit(load, arg, opts), auditMarkdown);
  }
  throw new Error(`Unknown command "${cmd}"\n\n${HELP}`);
}

// Also imported by the website's AI page, where there is no `process`.
const isMain = typeof process !== 'undefined' && (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('snowinfo.mjs'));
if (isMain) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  });
}
