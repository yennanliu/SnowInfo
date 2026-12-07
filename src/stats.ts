import { filterViews, type Filters, type ResortView } from './filters';

/**
 * Open resorts out of all resorts matching the search and place filters.
 * The status chips are left out, so the total stays the size of the area.
 */
export function openSummary(views: ResortView[], filters: Filters): { open: number; total: number } {
  const inArea = filterViews(views, { ...filters, statuses: [] });
  return { open: inArea.filter((v) => v.status.status === 'open').length, total: inArea.length };
}

/** Resorts with the deepest snow now, deepest first; those with no snow are left out. */
export function deepestSnow(views: ResortView[], n: number): ResortView[] {
  return views
    .filter((v) => (v.conditions?.snowDepthCm ?? 0) > 0)
    .sort((a, b) => (b.conditions?.snowDepthCm ?? 0) - (a.conditions?.snowDepthCm ?? 0))
    .slice(0, n);
}

/** The newest `checkedAt` in the resort list (YYYY-MM-DD), or null when empty. */
export function lastChecked(views: ResortView[]): string | null {
  return views.reduce<string | null>((max, v) => (max === null || v.resort.checkedAt > max ? v.resort.checkedAt : max), null);
}
