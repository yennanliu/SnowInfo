// @vitest-environment node
// Integration test: the committed CSV must always be valid and parse sensibly.
import { readFileSync } from 'node:fs';
import { formatCsv } from '../src/data/csv';
import { rowToResort, TRAIL_MAP_MIN_PX, validateRows } from '../src/data/resortList';
import { loadResortList, RESORT_LIST_PATH } from './loadResortList';

const { header, rows } = loadResortList();
const resorts = rows.map(rowToResort);

describe('data/resort-list.csv', () => {
  it('passes validation', () => {
    expect(validateRows(rows, header)).toEqual([]);
  });

  it('gives every planned resort a season that opens before it closes, within 8 months', () => {
    for (const r of resorts.filter((x) => x.availability === 'planned')) {
      expect(r.season, r.id).not.toBeNull();
      const open = Date.parse(r.season!.plannedOpen);
      const close = Date.parse(r.season!.plannedClose);
      expect(close, r.id).toBeGreaterThan(open);
      expect((close - open) / 864e5, r.id).toBeLessThan(245);
    }
  });

  it('round-trips byte for byte, so npm run trail-maps rewrites only the sizes it changes', () => {
    const text = readFileSync(RESORT_LIST_PATH, 'utf-8');
    expect(formatCsv(header, rows, text.includes('\r\n') ? '\r\n' : '\n')).toBe(text);
  });

  it('records the size of every trail map image and shows none that is blurry next to a PDF', () => {
    const withImage = rows.filter((r) => r.trail_map_image);
    expect(withImage.length).toBeGreaterThan(100);
    for (const r of withImage) {
      const px = Number(r.trail_map_image_px);
      expect(px, r.id).toBeGreaterThan(0);
      if (r.trail_map_pdf) expect(px, r.id).toBeGreaterThanOrEqual(TRAIL_MAP_MIN_PX);
    }
  });

  it('only has seasons in the 2026-27 winter', () => {
    for (const r of resorts) {
      if (!r.season) continue;
      expect(r.season.plannedOpen >= '2026-10-01', r.id).toBe(true);
      expect(r.season.plannedClose <= '2027-06-30', r.id).toBe(true);
    }
  });
});
