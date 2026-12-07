import { displayName, prefectureZh, t, type Lang } from './i18n';
import { resortSearchText, searchKey } from './search';
import { REGIONS, SNOW_STATUSES, type Conditions, type Region, type Resort, type SnowStatus, type StatusResult } from './types';

export interface ResortView {
  resort: Resort;
  status: StatusResult;
  conditions: Conditions | null;
}

export const SORTS = ['status', 'snow', 'name', 'opening'] as const;
export type SortKey = (typeof SORTS)[number];

export interface Filters {
  q: string;
  regions: Region[];
  prefectures: string[];
  /** City, town or village, by English name (municipality.en). */
  towns: string[];
  statuses: SnowStatus[];
  /** Only resorts with fresh snow: at least FRESH_SNOW_CM in the last 7 days. */
  fresh: boolean;
  sort: SortKey;
  view: ListMode;
}

export const LIST_MODES = ['list', 'map'] as const;
export type ListMode = (typeof LIST_MODES)[number];

export const DEFAULT_FILTERS: Filters = {
  q: '', regions: [], prefectures: [], towns: [], statuses: [], fresh: false, sort: 'status', view: 'list',
};

export const FRESH_SNOW_CM = 10;

export function filterViews(views: ResortView[], f: Filters): ResortView[] {
  const q = searchKey(f.q);
  return views.filter(({ resort, status, conditions }) => {
    if (q && !resortSearchText(resort).includes(q)) return false;
    if (f.regions.length && !f.regions.includes(resort.region)) return false;
    if (f.prefectures.length && !f.prefectures.includes(resort.prefecture)) return false;
    if (f.towns.length && !f.towns.includes(resort.municipality.en)) return false;
    if (f.statuses.length && !f.statuses.includes(status.status)) return false;
    if (f.fresh && (conditions?.snowfall7dCm ?? 0) < FRESH_SNOW_CM) return false;
    return true;
  });
}

/** How many resorts have each status, among those matching every filter but the status chips. */
export function statusCounts(views: ResortView[], f: Filters): Record<SnowStatus, number> {
  const counts = Object.fromEntries(SNOW_STATUSES.map((s) => [s, 0])) as Record<SnowStatus, number>;
  for (const v of filterViews(views, { ...f, statuses: [] })) counts[v.status.status] += 1;
  return counts;
}

export interface FilterToken {
  key: string;
  label: string;
  remove: (f: Filters) => Filters;
}

/** The active filters as removable tokens: search, region, prefecture, town, statuses, fresh snow. */
export function activeTokens(f: Filters, lang: Lang, towns: TownOption[]): FilterToken[] {
  const tokens: FilterToken[] = [];
  if (f.q) tokens.push({ key: 'q', label: `“${f.q}”`, remove: (x) => ({ ...x, q: '' }) });
  for (const r of f.regions) {
    tokens.push({ key: `region:${r}`, label: t(lang, `region.${r}`), remove: (x) => ({ ...x, regions: x.regions.filter((y) => y !== r), prefectures: [], towns: [] }) });
  }
  for (const p of f.prefectures) {
    const label = (lang === 'zh-TW' && prefectureZh(p)) || p;
    tokens.push({ key: `pref:${p}`, label, remove: (x) => ({ ...x, prefectures: x.prefectures.filter((y) => y !== p), towns: [] }) });
  }
  for (const town of f.towns) {
    const label = towns.find((o) => o.value === town)?.label ?? town;
    tokens.push({ key: `town:${town}`, label, remove: (x) => ({ ...x, towns: x.towns.filter((y) => y !== town) }) });
  }
  for (const s of f.statuses) {
    tokens.push({ key: `status:${s}`, label: t(lang, `status.${s}`), remove: (x) => ({ ...x, statuses: x.statuses.filter((y) => y !== s) }) });
  }
  if (f.fresh) tokens.push({ key: 'fresh', label: t(lang, 'filters.fresh'), remove: (x) => ({ ...x, fresh: false }) });
  return tokens;
}

export interface TownOption {
  value: string;
  label: string;
  count: number;
}

/** Cities and towns with resorts, within the chosen region and prefecture; most resorts first. */
export function townOptions(views: ResortView[], f: Filters, lang: Lang): TownOption[] {
  const byTown = new Map<string, TownOption>();
  for (const { resort } of views) {
    if (f.regions.length && !f.regions.includes(resort.region)) continue;
    if (f.prefectures.length && !f.prefectures.includes(resort.prefecture)) continue;
    const { en, ja } = resort.municipality;
    const option = byTown.get(en) ?? { value: en, label: lang === 'en' ? en : ja, count: 0 };
    option.count += 1;
    byTown.set(en, option);
  }
  const collator = new Intl.Collator(lang === 'zh-TW' ? 'zh-Hant' : 'en');
  return [...byTown.values()].sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));
}

const STATUS_RANK: Record<SnowStatus, number> = Object.fromEntries(
  SNOW_STATUSES.map((s, i) => [s, i]),
) as Record<SnowStatus, number>;

export function sortViews(views: ResortView[], sort: SortKey, lang: Lang): ResortView[] {
  const collator = new Intl.Collator(lang === 'zh-TW' ? 'zh-Hant' : 'en');
  const byName = (a: ResortView, b: ResortView) =>
    collator.compare(displayName(a.resort, lang).primary, displayName(b.resort, lang).primary);
  const cmp: Record<SortKey, (a: ResortView, b: ResortView) => number> = {
    status: (a, b) => STATUS_RANK[a.status.status] - STATUS_RANK[b.status.status],
    snow: (a, b) => (b.conditions?.snowDepthCm ?? -1) - (a.conditions?.snowDepthCm ?? -1),
    name: () => 0,
    opening: (a, b) =>
      (a.resort.season?.plannedOpen ?? '9999').localeCompare(b.resort.season?.plannedOpen ?? '9999'),
  };
  return [...views].sort((a, b) => cmp[sort](a, b) || byName(a, b));
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);

export function queryToFilters(query: string): Filters {
  const p = new URLSearchParams(query);
  const sort = p.get('sort');
  const view = p.get('view');
  return {
    q: p.get('q') ?? '',
    regions: list(p.get('region')).filter((r): r is Region => (REGIONS as readonly string[]).includes(r)),
    prefectures: list(p.get('pref')),
    towns: list(p.get('town')),
    statuses: list(p.get('status')).filter((s): s is SnowStatus => (SNOW_STATUSES as readonly string[]).includes(s)),
    fresh: p.get('fresh') === '1',
    sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as SortKey) : DEFAULT_FILTERS.sort,
    view: (LIST_MODES as readonly string[]).includes(view ?? '') ? (view as ListMode) : DEFAULT_FILTERS.view,
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.regions.length) p.set('region', f.regions.join(','));
  if (f.prefectures.length) p.set('pref', f.prefectures.join(','));
  if (f.towns.length) p.set('town', f.towns.join(','));
  if (f.statuses.length) p.set('status', f.statuses.join(','));
  if (f.fresh) p.set('fresh', '1');
  if (f.sort !== DEFAULT_FILTERS.sort) p.set('sort', f.sort);
  if (f.view !== DEFAULT_FILTERS.view) p.set('view', f.view);
  return p.toString().replace(/%2C/g, ',');
}
