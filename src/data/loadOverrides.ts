import type { StatusOverride } from '../types';

/** Manual official statuses. A missing or broken file means "no overrides". */
export async function loadOverrides(
  fetchFn: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<Record<string, StatusOverride>> {
  try {
    const res = await fetchFn('./data/status-overrides.json');
    if (!res.ok) return {};
    const list = (await res.json()) as StatusOverride[];
    return Object.fromEntries(list.map((o) => [o.resortId, o]));
  } catch {
    return {};
  }
}
