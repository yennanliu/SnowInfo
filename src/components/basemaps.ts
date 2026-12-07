import type { Lang } from '../i18n';

/** A tile source for Leaflet. `google` is set for Google tiles, whose attribution is fetched per view. */
export interface Basemap {
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string;
  google?: { session: string; key: string };
}

export type BasemapKind = 'standard' | 'terrain';
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/** Used when no Google Maps key is set, or Google refuses it. */
export const FREE_TILES: Record<BasemapKind, Basemap> = {
  standard: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  terrain: {
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | Style &copy; <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)',
    maxZoom: 17,
  },
};

/** The Google Maps key baked in at build time; empty means free tiles. */
export const GOOGLE_KEY: string = import.meta.env.VITE_GOOGLE_MAPS_KEY ?? '';

const GOOGLE_API = 'https://tile.googleapis.com';

export function sessionRequest(kind: BasemapKind, lang: Lang) {
  const base = { mapType: kind === 'terrain' ? 'terrain' : 'roadmap', language: lang, region: 'JP', scale: 'scaleFactor2x', highDpi: true };
  // Google's terrain tiles need the road layer on top.
  return kind === 'terrain' ? { ...base, layerTypes: ['layerRoadmap'] } : base;
}

async function googleBasemap(kind: BasemapKind, key: string, lang: Lang, fetchFn: FetchFn): Promise<Basemap> {
  const res = await fetchFn(`${GOOGLE_API}/v1/createSession?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sessionRequest(kind, lang)),
  });
  if (!res.ok) throw new Error(`Google Map Tiles session failed: ${res.status}`);
  const { session } = (await res.json()) as { session: string };
  return {
    url: `${GOOGLE_API}/v1/2dtiles/{z}/{x}/{y}?session=${session}&key=${encodeURIComponent(key)}`,
    attribution: 'Google Maps',
    maxZoom: 20,
    google: { session, key },
  };
}

/** Google tiles when a key works, else the free tiles. Never rejects. */
export async function chooseBasemaps(opts: { key: string; lang: Lang; terrain: boolean; fetchFn: FetchFn }): Promise<{
  standard: Basemap;
  terrain: Basemap | null;
}> {
  const free = { standard: FREE_TILES.standard, terrain: opts.terrain ? FREE_TILES.terrain : null };
  if (!opts.key) return free;
  try {
    const [standard, terrain] = await Promise.all([
      googleBasemap('standard', opts.key, opts.lang, opts.fetchFn),
      opts.terrain ? googleBasemap('terrain', opts.key, opts.lang, opts.fetchFn) : Promise.resolve(null),
    ]);
    return { standard, terrain };
  } catch {
    return free;
  }
}

export interface Box {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** The data-provider credit Google requires for the area on screen. */
export async function googleCopyright(
  google: { session: string; key: string },
  zoom: number,
  box: Box,
  fetchFn: (url: string) => Promise<Response>,
): Promise<string> {
  const params = new URLSearchParams({
    session: google.session, key: google.key, zoom: String(zoom),
    north: String(box.north), south: String(box.south), east: String(box.east), west: String(box.west),
  });
  const res = await fetchFn(`${GOOGLE_API}/tile/v1/viewport?${params.toString()}`);
  if (!res.ok) return '';
  const data = (await res.json()) as { copyright?: string };
  return data.copyright ?? '';
}
