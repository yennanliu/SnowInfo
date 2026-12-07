import type { Resort } from '../types';

type FetchFn = (input: string) => Promise<Response>;

/** Loads the resort list generated from data/resort-list.csv at build time. */
export async function loadResorts(fetchFn: FetchFn = (u) => fetch(u)): Promise<Resort[]> {
  const res = await fetchFn('./data/resorts.json');
  if (!res.ok) throw new Error(`Could not load resorts (HTTP ${res.status})`);
  return (await res.json()) as Resort[];
}
