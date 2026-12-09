import { describe, expect, it } from 'vitest';
import { classifyTrailMaps, formatTrailMapReport, longSide, MIN_LONG_SIDE } from './trailMaps';

describe('longSide', () => {
  it('takes the larger side, or null for an unknown size', () => {
    expect(longSide({ width: 480, height: 787 })).toBe(787);
    expect(longSide({ width: 2140, height: 1500 })).toBe(2140);
    expect(longSide(null)).toBeNull();
  });
});

describe('classifyTrailMaps', () => {
  const results = [
    { id: 'sapporo-teine', side: 480, pdf: true },
    { id: 'cupid-valley', side: 330, pdf: false },
    { id: 'kiroro-snow-world', side: 1024, pdf: true },
    { id: 'furano', side: 3103, pdf: true },
    { id: 'hakkoda', side: 500, pdf: false },
    { id: 'blocked', side: 'HTTP 403', pdf: true },
  ];

  it('drops small images that have a PDF, smallest first', () => {
    expect(classifyTrailMaps(results).dropImage).toEqual([
      { id: 'sapporo-teine', side: 480 },
      { id: 'kiroro-snow-world', side: 1024 },
    ]);
  });

  it('asks for a larger image when a small one has no PDF', () => {
    expect(classifyTrailMaps(results).findLarger).toEqual([
      { id: 'cupid-valley', side: 330 },
      { id: 'hakkoda', side: 500 },
    ]);
  });

  it('keeps sharp images and reports ones it could not measure', () => {
    const r = classifyTrailMaps(results);
    expect([...r.dropImage, ...r.findLarger].map((x) => x.id)).not.toContain('furano');
    expect(r.failed).toEqual([{ id: 'blocked', reason: 'HTTP 403' }]);
  });

  it('treats exactly the threshold as sharp enough', () => {
    const r = classifyTrailMaps([{ id: 'edge', side: MIN_LONG_SIDE, pdf: true }]);
    expect(r.dropImage).toEqual([]);
    expect(classifyTrailMaps([{ id: 'edge', side: MIN_LONG_SIDE - 1, pdf: true }]).dropImage).toHaveLength(1);
  });

  it('accepts another threshold', () => {
    expect(classifyTrailMaps(results, 600).dropImage.map((x) => x.id)).toEqual(['sapporo-teine']);
  });
});

describe('formatTrailMapReport', () => {
  it('prints each non-empty group as a Markdown list', () => {
    const text = formatTrailMapReport(
      { dropImage: [{ id: 'sapporo-teine', side: 480 }], findLarger: [], failed: [{ id: 'x', reason: 'HTTP 403' }] },
      3,
    );
    expect(text).toContain(`3 measured; long side under ${MIN_LONG_SIDE} px: 1.`);
    expect(text).toContain('## Small image with a PDF: drop the image\n\n- sapporo-teine: 480 px');
    expect(text).toContain('## Could not measure\n\n- x: HTTP 403');
    expect(text).not.toContain('no PDF');
  });
});
