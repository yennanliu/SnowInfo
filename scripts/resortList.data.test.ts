// @vitest-environment node
// Integration test: the committed CSV must always be valid and parse sensibly.
import { rowToResort, validateRows } from '../src/data/resortList';
import { loadResortList } from './loadResortList';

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

  it('offers the PDF, not a blurry image, where a resort publishes a sharp PDF map', () => {
    // Their images were under 1200 px on the long side (npm run trail-maps); see data/README.md.
    const pdfFirst = [
      'sapporo-teine', 'iwate-kogen', 'pirika', 'mount-racey', 'akakura-onsen', 'wassamu-higashiyama',
      'hakuba-tsugaike', 'engaru-rock-valley', 'kiroro-snow-world', 'jangle-jungle', 'hakodate-nanae-snow-park',
    ];
    for (const id of pdfFirst) {
      const tm = resorts.find((r) => r.id === id)?.trailMap;
      expect(tm?.imageUrl, id).toBeUndefined();
      expect(tm?.pdfUrl, id).toMatch(/^https:\/\/.+\.pdf$/);
    }
    expect(resorts.find((r) => r.id === 'sapporo-teine')?.trailMap?.pdfUrl).toBe(
      'https://sapporo-teine.com/snow/wp-content/themes/teine-snow/files/course/course_map.pdf',
    );
  });

  it('only has seasons in the 2026-27 winter', () => {
    for (const r of resorts) {
      if (!r.season) continue;
      expect(r.season.plannedOpen >= '2026-10-01', r.id).toBe(true);
      expect(r.season.plannedClose <= '2027-06-30', r.id).toBe(true);
    }
  });
});
