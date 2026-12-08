import { describe, expect, it } from 'vitest';
import type { BusRoute } from './details';
import { BASES } from '../../.agents/skills/snowinfo-trip-planner/scripts/snowinfo.mjs';
import { busFrom, hubById, HUBS, nearestHub, straightKm } from './hubs';

const loc = { en: 'x', zhTW: 'x' };
const route = (from: string, adult?: number, free?: boolean): BusRoute => ({
  operator: loc, from: { en: from, zhTW: from }, to: loc, url: 'https://x', minutes: 60,
  ...(adult ? { adult } : {}), ...(free ? { free } : {}),
});

describe('hubs', () => {
  it('has unique ids and points inside Japan', () => {
    expect(new Set(HUBS.map((h) => h.id)).size).toBe(HUBS.length);
    for (const h of HUBS) {
      expect(h.lat).toBeGreaterThan(24);
      expect(h.lat).toBeLessThan(46);
      expect(h.lon).toBeGreaterThan(122);
      expect(h.lon).toBeLessThan(146);
    }
  });

  it('matches the AI skill\'s --from bases', () => {
    for (const h of HUBS) {
      const b = BASES[h.id];
      expect(b, h.id).toBeDefined();
      expect([b!.lat, b!.lon]).toEqual([h.lat, h.lon]);
      expect(b!.bus.source).toBe(h.bus.source);
    }
  });

  it('finds the cheapest bus from a hub, free buses first', () => {
    const sapporo = hubById('sapporo')!;
    expect(busFrom([route('Otaru', 500), route('Sapporo Station', 1800), route('Susukino', 1500)], sapporo)?.adult).toBe(1500);
    expect(busFrom([route('Sapporo Station', 1800), route('Odori', undefined, true)], sapporo)?.free).toBe(true);
    expect(busFrom([route('Otaru', 500)], sapporo)).toBeNull();
    expect(busFrom(undefined, sapporo)).toBeNull();
    expect(busFrom([route('Echigo-Yuzawa Station', 750), route('Shinjuku Expressway Bus Terminal', 3500)], hubById('echigo-yuzawa')!)?.adult).toBe(750);
    expect(busFrom([route('Shinjuku Expressway Bus Terminal', 3500)], hubById('tokyo')!)?.adult).toBe(3500);
  });

  it('picks the hub whose farthest resort is nearest', () => {
    const teine = { lat: 43.08, lon: 141.2 };
    const kiroro = { lat: 43.08, lon: 140.99 };
    const naeba = { lat: 36.79, lon: 138.78 };
    const kagura = { lat: 36.85, lon: 138.72 };
    const happo = { lat: 36.70, lon: 137.83 };
    expect(nearestHub([teine, kiroro]).id).toBe('sapporo');
    expect(nearestHub([naeba, kagura]).id).toBe('echigo-yuzawa');
    expect(nearestHub([happo]).id).toBe('nagano');
    expect(nearestHub([]).id).toBe('sapporo');
  });

  it('measures the straight-line distance', () => {
    expect(straightKm({ lat: 43.0687, lon: 141.3508 }, { lat: 43.0687, lon: 141.3508 })).toBe(0);
    expect(straightKm({ lat: 43.0687, lon: 141.3508 }, { lat: 43.0806, lon: 141.1964 })).toBeCloseTo(13, 0);
  });
});
