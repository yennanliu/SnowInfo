import type { StatusOverride } from '../types';
import { overrideProblems } from './validateOverrides';

/**
 * Manual official statuses. A missing or broken file means "no overrides"; an
 * entry that would fail `npm run validate-data` is left out rather than trusted.
 */
export async function loadOverrides(
  fetchFn: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<Record<string, StatusOverride>> {
  try {
    const res = await fetchFn('./data/status-overrides.json');
    if (!res.ok) return {};
    const list: unknown = await res.json();
    if (!Array.isArray(list)) return {};
    const valid = list.filter((o: unknown): o is StatusOverride => overrideProblems(o).length === 0);
    return Object.fromEntries(valid.map((o) => [o.resortId, o]));
  } catch {
    return {};
  }
}
