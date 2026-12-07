import type { ResortDetails } from './details';
import type { PisteData } from './pistes';
import { matchesProfile, resortProfile } from './profile';

const details = (patch: Partial<ResortDetails>): ResortDetails => ({
  id: 'x', checkedAt: '2026-12-01', liveCams: [], courses: [], ...patch,
});
const line: [number, number][] = [[43, 142], [43.01, 142]]; // about 1.1 km

describe('resortProfile', () => {
  it('reads the level fit and features from the official course list', () => {
    const p = resortProfile(details({
      courses: [
        { name: 'ファミリーコース', level: 'beginner', lengthM: 600 },
        { name: 'B', level: 'beginner', feature: { en: 'Wide slope for lessons', zhTW: '' } },
        { name: 'C', level: 'intermediate', lengthM: 3200, feature: { en: 'Long cruise through the woods', zhTW: '' } },
        { name: 'コブ斜面', level: 'advanced', maxSlopeDeg: 32 },
        { name: 'E', level: 'expert', feature: { en: 'Ungroomed powder run', zhTW: '' } },
      ],
      tickets: { rows: [{ type: 'night', label: { en: 'Night', zhTW: '夜間' } }], source: 'https://x' },
      bus: { routes: [{ operator: { en: 'a', zhTW: 'a' }, from: { en: 'b', zhTW: 'b' }, url: 'https://x' }], source: 'https://x' } as NonNullable<ResortDetails['bus']>,
    }), null, undefined);
    expect(p).not.toBeNull();
    expect(p!.source).toBe('official');
    expect(p!.fit?.firstTimer).toBeGreaterThanOrEqual(2);
    expect(p!.features).toEqual(['night', 'powder', 'moguls', 'forest', 'longRun', 'family', 'bus']);
  });

  it('falls back to OpenStreetMap runs and lifts', () => {
    const pistes: PisteData = {
      runs: [
        { name: 'A', difficulty: 'easy', line },
        { name: 'B', difficulty: 'easy', line },
        { name: 'C', difficulty: 'intermediate', line },
        { name: 'D', difficulty: 'freeride', line },
      ],
      lifts: [{ type: 'gondola', line }],
    };
    const p = resortProfile(null, pistes, undefined)!;
    expect(p.source).toBe('osm');
    expect(p.features).toEqual(['powder', 'gondola']);
  });

  it('uses the resort facts for a long run, and gives null with nothing to go on', () => {
    expect(resortProfile(null, null, 3.5)?.features).toEqual(['longRun']);
    expect(resortProfile(null, null, undefined)).toBeNull();
    expect(resortProfile(details({}), { runs: [], lifts: [] }, 1)).toBeNull();
  });

  it('does not read "parking" as a terrain park', () => {
    const p = resortProfile(details({
      courses: [
        { name: 'A', level: 'beginner', feature: { en: 'Next to the parking', zhTW: '' } },
        { name: 'B', level: 'beginner', feature: { en: 'Mini park with small jumps', zhTW: '' } },
      ],
    }), null, undefined)!;
    expect(p.features).toEqual(['park']);
  });
});

describe('matchesProfile', () => {
  const p = { source: 'official' as const, fit: { firstTimer: 3, snowplough: 3, sTurns: 2, carving: 1, steeps: 0, expert: 0 } as const, features: ['night' as const] };
  it('needs a good fit (2+) for every chosen level and every chosen feature', () => {
    expect(matchesProfile(p, ['firstTimer', 'sTurns'], ['night'])).toBe(true);
    expect(matchesProfile(p, ['carving'], [])).toBe(false);
    expect(matchesProfile(p, [], ['park'])).toBe(false);
    expect(matchesProfile(undefined, [], [])).toBe(true);
    expect(matchesProfile(undefined, ['firstTimer'], [])).toBe(false);
  });
});
