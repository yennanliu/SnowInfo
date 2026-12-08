/**
 * Gateway cities and stations people ski from, all over Japan. The compare
 * page measures distance and finds buses from one of them; the AI skill's
 * `--from` bases (scripts/snowinfo.mjs) use the same points.
 */
import type { BusRoute } from './details';

export interface Hub {
  id: string;
  name: { en: string; zhTW: string };
  lat: number;
  lon: number;
  /** Matches the boarding stop ("from") of a bus route that starts here. */
  bus: RegExp;
}

export const HUBS: readonly Hub[] = [
  { id: 'sapporo', name: { en: 'Sapporo', zhTW: '札幌' }, lat: 43.0687, lon: 141.3508, bus: /sapporo|札幌|susukino|すすきの|odori|大通|makomanai|真駒内/i },
  { id: 'asahikawa', name: { en: 'Asahikawa', zhTW: '旭川' }, lat: 43.7627, lon: 142.3586, bus: /asahikawa|旭川/i },
  { id: 'hakodate', name: { en: 'Hakodate', zhTW: '函館' }, lat: 41.7737, lon: 140.7266, bus: /hakodate|函館/i },
  { id: 'aomori', name: { en: 'Aomori', zhTW: '青森' }, lat: 40.8286, lon: 140.7346, bus: /aomori|青森/i },
  { id: 'morioka', name: { en: 'Morioka', zhTW: '盛岡' }, lat: 39.7016, lon: 141.1365, bus: /morioka|盛岡/i },
  { id: 'sendai', name: { en: 'Sendai', zhTW: '仙台' }, lat: 38.2601, lon: 140.8822, bus: /sendai|仙台/i },
  { id: 'yamagata', name: { en: 'Yamagata', zhTW: '山形' }, lat: 38.2484, lon: 140.3276, bus: /yamagata station|山形駅/i },
  { id: 'niigata', name: { en: 'Niigata', zhTW: '新潟' }, lat: 37.9122, lon: 139.0611, bus: /niigata station|新潟駅/i },
  { id: 'echigo-yuzawa', name: { en: 'Echigo-Yuzawa', zhTW: '越後湯澤' }, lat: 36.9357, lon: 138.8094, bus: /echigo[- ]yuzawa|越後湯沢|越後湯澤/i },
  { id: 'tokyo', name: { en: 'Tokyo', zhTW: '東京' }, lat: 35.6812, lon: 139.7671, bus: /tokyo|東京|shinjuku|新宿|ikebukuro|池袋|shibuya|渋谷|澀谷|haneda|羽田/i },
  { id: 'nagano', name: { en: 'Nagano', zhTW: '長野' }, lat: 36.6431, lon: 138.1886, bus: /nagano station|長野駅|長野站/i },
  { id: 'matsumoto', name: { en: 'Matsumoto', zhTW: '松本' }, lat: 36.2309, lon: 137.9645, bus: /matsumoto|松本/i },
  { id: 'kanazawa', name: { en: 'Kanazawa', zhTW: '金澤' }, lat: 36.5781, lon: 136.6476, bus: /kanazawa|金沢|金澤/i },
  { id: 'nagoya', name: { en: 'Nagoya', zhTW: '名古屋' }, lat: 35.1709, lon: 136.8815, bus: /nagoya|名古屋/i },
  { id: 'kyoto', name: { en: 'Kyoto', zhTW: '京都' }, lat: 34.9858, lon: 135.7588, bus: /kyoto|京都/i },
  { id: 'osaka', name: { en: 'Osaka', zhTW: '大阪' }, lat: 34.7025, lon: 135.4959, bus: /osaka|大阪|umeda|梅田|namba|難波/i },
  { id: 'hiroshima', name: { en: 'Hiroshima', zhTW: '廣島' }, lat: 34.3976, lon: 132.4754, bus: /hiroshima|広島|廣島/i },
  { id: 'matsuyama', name: { en: 'Matsuyama', zhTW: '松山' }, lat: 33.8338, lon: 132.7516, bus: /matsuyama|松山/i },
  { id: 'fukuoka', name: { en: 'Fukuoka', zhTW: '福岡' }, lat: 33.5897, lon: 130.4207, bus: /fukuoka|福岡|hakata|博多/i },
];

export const hubById = (id: string | null | undefined): Hub | undefined => HUBS.find((h) => h.id === id);

type Point = { lat: number; lon: number };

export function straightKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** The hub whose farthest resort is nearest: a fair common start for the resorts given. */
export function nearestHub(points: Point[]): Hub {
  if (!points.length) return HUBS[0]!;
  let best = HUBS[0]!;
  let bestKm = Number.POSITIVE_INFINITY;
  for (const h of HUBS) {
    const far = Math.max(...points.map((p) => straightKm(h, p)));
    if (far < bestKm) {
      best = h;
      bestKm = far;
    }
  }
  return best;
}

/** The cheapest bus from a hub: free ones first, then by adult fare. */
export function busFrom(routes: BusRoute[] | undefined, hub: Hub): BusRoute | null {
  const from = (routes ?? []).filter((r) => hub.bus.test(`${r.from.en} ${r.from.zhTW}`));
  const cost = (r: BusRoute) => (r.free ? 0 : r.adult ?? Number.POSITIVE_INFINITY);
  return from.sort((a, b) => cost(a) - cost(b))[0] ?? null;
}
