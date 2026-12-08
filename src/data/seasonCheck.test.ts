import type { ResortDetails } from './details';
import { seasonReport, staleParts } from './seasonCheck';

const d = (id: string, tickets?: string | null, bus?: string | null): ResortDetails => ({
  id, checkedAt: '2026-12-07', liveCams: [], courses: [],
  ...(tickets !== undefined ? { tickets: { ...(tickets ? { season: tickets } : {}), rows: [], source: 'https://t' } } : {}),
  ...(bus !== undefined ? { bus: { ...(bus ? { season: bus } : {}), routes: [], source: 'https://b' } } : {}),
});

describe('staleParts', () => {
  it('lists ticket and bus data not marked for the current season', () => {
    const all = [d('a', '2026-27', '2026-27'), d('b', '2025-26'), d('c', null, '2024-25'), d('e')];
    expect(staleParts(all, '2026-12-07')).toEqual([
      { id: 'b', part: 'tickets', season: '2025-26', source: 'https://t' },
      { id: 'c', part: 'tickets', season: null, source: 'https://t' },
      { id: 'c', part: 'bus', season: '2024-25', source: 'https://b' },
    ]);
  });
});

describe('seasonReport', () => {
  it('counts and lists them in Markdown', () => {
    const all = [d('a', '2026-27', '2026-27'), d('b', '2025-26', null)];
    const md = seasonReport(all, '2026-12-07');
    expect(md).toMatch(/^## Season check: 2026-27/);
    expect(md).toContain('Tickets: 1 of 2 resorts marked 2026-27; 1 older (2025-26: 1), 0 with no season.');
    expect(md).toContain('Buses: 1 of 2 resorts marked 2026-27; 0 older, 1 with no season.');
    expect(md).toContain('| b | tickets | 2025-26 | [source](https://t) |');
    expect(md).toContain('| b | bus | no season | [source](https://b) |');
  });

  it('says so when everything is current', () => {
    expect(seasonReport([d('a', '2026-27')], '2026-12-07')).toContain('All ticket and bus data is marked 2026-27.');
  });
});
