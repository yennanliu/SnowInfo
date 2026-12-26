/**
 * Heights from the Geospatial Information Authority of Japan's elevation tiles
 * (国土地理院 標高タイル, dem_png: the 10 m grid, about 7 m a pixel at zoom 14 in Hokkaido).
 * https://maps.gsi.go.jp/development/ichiran.html#dem
 */
import { fetchWithRetry } from './fetchRetry';
import { decodePng, type Image } from './png';

export const DEM_ZOOM = 14;
const TILE = 256;
const url = (x: number, y: number) => `https://cyberjapandata.gsi.go.jp/xyz/dem_png/${DEM_ZOOM}/${x}/${y}.png`;

/** The tile and the pixel in it that hold a point. */
export function pixelOf(lat: number, lon: number, zoom = DEM_ZOOM): { x: number; y: number; px: number; py: number } {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const x = Math.floor(fx);
  const y = Math.floor(fy);
  return { x, y, px: Math.min(TILE - 1, Math.floor((fx - x) * TILE)), py: Math.min(TILE - 1, Math.floor((fy - y) * TILE)) };
}

/** Metres from a tile's colour: (R·2¹⁶ + G·2⁸ + B) / 100, negative above 2²³, and (128, 0, 0) for no data. */
export function heightOfRgb(r: number, g: number, b: number): number | null {
  const v = r * 65536 + g * 256 + b;
  if (v === 8388608) return null;
  return (v < 8388608 ? v : v - 16777216) / 100;
}

/** Fetches the tiles under `points` and returns a lookup of their heights (null: sea or no data). */
export async function loadHeights(
  points: [number, number][],
  fetchTile: (url: string) => Promise<Uint8Array | null> = defaultFetch,
): Promise<(p: [number, number]) => number | null> {
  const tiles = new Map<string, Image | null>();
  const need = new Map<string, [number, number]>();
  for (const [lat, lon] of points) {
    const { x, y } = pixelOf(lat, lon);
    need.set(`${x}/${y}`, [x, y]);
  }
  const todo = [...need];
  // A few at a time: the tile server is a public service.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job = todo.pop(); job; job = todo.pop()) {
      const bytes = await fetchTile(url(job[1][0], job[1][1]));
      tiles.set(job[0], bytes ? decodePng(bytes) : null);
    }
  }));
  return ([lat, lon]) => {
    const { x, y, px, py } = pixelOf(lat, lon);
    const tile = tiles.get(`${x}/${y}`);
    if (!tile) return null;
    const at = (py * tile.width + px) * tile.channels;
    return heightOfRgb(tile.data[at]!, tile.data[at + 1]!, tile.data[at + 2]!);
  };
}

async function defaultFetch(tileUrl: string): Promise<Uint8Array | null> {
  const res = await fetchWithRetry(tileUrl);
  if (res.status === 404) return null; // all sea
  if (!res.ok) throw new Error(`GSI elevation tile HTTP ${res.status}: ${tileUrl}`);
  return new Uint8Array(await res.arrayBuffer());
}
