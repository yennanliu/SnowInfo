import type { Resort } from '../types';

export const sampleResort: Resort = {
  id: 'furano',
  name: { ja: '富良野スキー場', en: 'Furano Ski Area' },
  region: 'hokkaido',
  prefecture: 'Hokkaido',
  municipality: { en: 'Furano City', ja: '富良野市' },
  location: { lat: 43.33, lon: 142.35 },
  availability: 'planned',
  season: { plannedOpen: '2026-11-28', plannedClose: '2027-05-05', approximate: false },
  seasonNote: 'Saturday 28th November 2026 until Wednesday 5th May 2027',
  listedOn: ['snowjapan-hokkaido'],
  links: { snowjapan: 'https://www.snowjapan.com/ski-areas-in-japan/hokkaido/furano-city/furano' },
  checkedAt: '2026-12-07',
};

export function makeResort(over: Partial<Resort> = {}): Resort {
  return { ...sampleResort, ...over };
}
