import {
  LIST_SOURCES, REGIONS, SEASON_AVAILABILITY,
  type ListSource, type Region, type Resort, type SeasonAvailability,
} from '../types';
import { parseSeasonNote } from './season';

/** Columns of data/resort-list.csv, in order. */
export const CSV_COLUMNS = [
  'id', 'name_ja', 'name_en', 'name_zh_tw', 'prefecture', 'region',
  'municipality_en', 'municipality_ja', 'lat', 'lon', 'season_2026_27',
  'season_note', 'listed_on', 'navitime_url', 'snowjapan_url',
  'official_url', 'trail_map_image', 'trail_map_pdf', 'trail_map_page',
  'notes', 'checked_at',
] as const;

const REQUIRED = [
  'id', 'name_ja', 'name_en', 'prefecture', 'region', 'lat', 'lon',
  'season_2026_27', 'listed_on', 'checked_at',
] as const;

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Rough bounding box around Japan's ski areas.
const LAT_RANGE = [30, 45.6] as const;
const LON_RANGE = [129, 146] as const;

type Row = Record<string, string>;

const get = (r: Row, col: string): string => (r[col] ?? '').trim();

function splitSources(value: string): string[] {
  return value.split('|').map((s) => s.trim()).filter(Boolean);
}

export function rowToResort(r: Row): Resort {
  const availability = get(r, 'season_2026_27') as SeasonAvailability;
  const seasonNote = get(r, 'season_note');
  const links: Resort['links'] = {};
  if (get(r, 'navitime_url')) links.navitime = get(r, 'navitime_url');
  if (get(r, 'snowjapan_url')) links.snowjapan = get(r, 'snowjapan_url');
  if (get(r, 'official_url')) links.official = get(r, 'official_url');

  const resort: Resort = {
    id: get(r, 'id'),
    name: { ja: get(r, 'name_ja'), en: get(r, 'name_en') },
    region: get(r, 'region') as Region,
    prefecture: get(r, 'prefecture'),
    municipality: { en: get(r, 'municipality_en'), ja: get(r, 'municipality_ja') },
    location: { lat: Number(get(r, 'lat')), lon: Number(get(r, 'lon')) },
    availability,
    season: availability === 'not_operating' ? null : parseSeasonNote(seasonNote),
    seasonNote,
    listedOn: splitSources(get(r, 'listed_on')) as ListSource[],
    links,
    checkedAt: get(r, 'checked_at'),
  };
  if (get(r, 'name_zh_tw')) resort.name.zhTW = get(r, 'name_zh_tw');
  if (get(r, 'notes')) resort.notes = get(r, 'notes');
  const page = get(r, 'trail_map_page');
  if (page) {
    resort.trailMap = { officialPage: page };
    if (get(r, 'trail_map_image')) resort.trailMap.imageUrl = get(r, 'trail_map_image');
    if (get(r, 'trail_map_pdf')) resort.trailMap.pdfUrl = get(r, 'trail_map_pdf');
  }
  return resort;
}

/** Returns a list of human-readable problems; empty when the rows are valid. */
export function validateRows(rows: Row[], header: readonly string[]): string[] {
  if (header.join(',') !== CSV_COLUMNS.join(',')) {
    return [`header must be: ${CSV_COLUMNS.join(',')}`];
  }
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  rows.forEach((r, i) => {
    const id = get(r, 'id');
    const at = `line ${i + 2} (${id || '?'})`;
    const fail = (msg: string) => errors.push(`${at}: ${msg}`);

    for (const col of REQUIRED) if (!get(r, col)) fail(`${col} is empty`);

    if (id && !ID_RE.test(id)) fail('id must be lowercase-kebab-case');
    if (id && seenIds.has(id)) fail('duplicate id');
    seenIds.add(id);

    const nameKey = `${get(r, 'name_ja')}|${get(r, 'municipality_ja')}`;
    if (get(r, 'name_ja') && seenNames.has(nameKey)) fail('duplicate name_ja + municipality_ja');
    seenNames.add(nameKey);

    const region = get(r, 'region');
    if (region && !(REGIONS as readonly string[]).includes(region)) fail(`unknown region "${region}"`);

    const availability = get(r, 'season_2026_27');
    if (availability && !(SEASON_AVAILABILITY as readonly string[]).includes(availability)) {
      fail(`season_2026_27 must be one of ${SEASON_AVAILABILITY.join(', ')}`);
    }
    const season = parseSeasonNote(get(r, 'season_note'));
    if (availability === 'planned' && !season) {
      fail('planned season has no parseable dates in season_note');
    }
    if (season && season.plannedClose <= season.plannedOpen) {
      fail(`season closes (${season.plannedClose}) on or before it opens (${season.plannedOpen})`);
    }

    const sources = splitSources(get(r, 'listed_on'));
    for (const s of sources) {
      if (!(LIST_SOURCES as readonly string[]).includes(s)) fail(`unknown listed_on "${s}"`);
    }
    if (sources.includes('navitime') && !get(r, 'navitime_url')) {
      fail('listed on navitime but navitime_url is empty');
    }
    if (sources.includes('snowjapan-hokkaido') && !get(r, 'snowjapan_url')) {
      fail('listed on snowjapan-hokkaido but snowjapan_url is empty');
    }

    const lat = Number(get(r, 'lat'));
    const lon = Number(get(r, 'lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) fail('lat/lon must be numbers');
    else if (lat < LAT_RANGE[0] || lat > LAT_RANGE[1] || lon < LON_RANGE[0] || lon > LON_RANGE[1]) {
      fail('lat/lon outside Japan');
    }

    const checked = get(r, 'checked_at');
    if (checked && (!/^\d{4}-\d{2}-\d{2}$/.test(checked) || Number.isNaN(Date.parse(checked)))) {
      fail('checked_at must be YYYY-MM-DD');
    }

    for (const col of ['navitime_url', 'snowjapan_url', 'official_url', 'trail_map_image', 'trail_map_pdf', 'trail_map_page']) {
      const v = get(r, col);
      if (v && !v.startsWith('https://')) fail(`${col} must start with https://`);
    }
    if ((get(r, 'trail_map_image') || get(r, 'trail_map_pdf')) && !get(r, 'trail_map_page')) {
      fail('trail_map_page is required when trail_map_image or trail_map_pdf is set');
    }
  });
  return errors;
}
