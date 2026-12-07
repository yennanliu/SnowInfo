import { displayName, type Lang } from './i18n';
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
  statuses: SnowStatus[];
  sort: SortKey;
  view: ListMode;
}

export const LIST_MODES = ['list', 'map'] as const;
export type ListMode = (typeof LIST_MODES)[number];

export const DEFAULT_FILTERS: Filters = { q: '', regions: [], prefectures: [], statuses: [], sort: 'status', view: 'list' };

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[ \t]+/g, ' ').trim();

function haystack(r: Resort): string {
  return norm(
    [r.name.en, r.name.ja, r.name.zhTW ?? '', r.municipality.en, r.municipality.ja, r.prefecture].join('\n'),
  );
}

export function filterViews(views: ResortView[], f: Filters): ResortView[] {
  const q = norm(f.q);
  return views.filter(({ resort, status }) => {
    if (q && !haystack(resort).includes(q)) return false;
    if (f.regions.length && !f.regions.includes(resort.region)) return false;
    if (f.prefectures.length && !f.prefectures.includes(resort.prefecture)) return false;
    if (f.statuses.length && !f.statuses.includes(status.status)) return false;
    return true;
  });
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
    statuses: list(p.get('status')).filter((s): s is SnowStatus => (SNOW_STATUSES as readonly string[]).includes(s)),
    sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as SortKey) : DEFAULT_FILTERS.sort,
    view: (LIST_MODES as readonly string[]).includes(view ?? '') ? (view as ListMode) : DEFAULT_FILTERS.view,
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.regions.length) p.set('region', f.regions.join(','));
  if (f.prefectures.length) p.set('pref', f.prefectures.join(','));
  if (f.statuses.length) p.set('status', f.statuses.join(','));
  if (f.sort !== DEFAULT_FILTERS.sort) p.set('sort', f.sort);
  if (f.view !== DEFAULT_FILTERS.view) p.set('view', f.view);
  return p.toString().replace(/%2C/g, ',');
}
