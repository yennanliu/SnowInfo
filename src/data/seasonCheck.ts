/**
 * Which ticket prices and bus timetables are not marked for the current season:
 * a reminder list for the yearly refresh (`npm run season-check`, and in CI).
 */
import { currentSeason, type ResortDetails } from './details';

export interface StalePart {
  id: string;
  part: 'tickets' | 'bus';
  /** The season the data says it is for, or null when it says none. */
  season: string | null;
  source: string;
}

export function staleParts(all: ResortDetails[], today: string): StalePart[] {
  const season = currentSeason(today);
  return all.flatMap((d) =>
    (['tickets', 'bus'] as const).flatMap((part) => {
      const x = d[part];
      if (!x || x.season === season) return [];
      return [{ id: d.id, part, season: x.season ?? null, source: x.source }];
    }),
  );
}

function summary(all: ResortDetails[], stale: StalePart[], part: StalePart['part'], season: string, label: string): string {
  const total = all.filter((d) => d[part]).length;
  const mine = stale.filter((s) => s.part === part);
  const older = mine.filter((s) => s.season);
  const bySeason = new Map<string, number>();
  for (const s of older) bySeason.set(s.season!, (bySeason.get(s.season!) ?? 0) + 1);
  const seasons = [...bySeason].sort(([a], [b]) => b.localeCompare(a)).map(([s, n]) => `${s}: ${n}`).join(', ');
  return `${label}: ${total - mine.length} of ${total} resorts marked ${season}; ${older.length} older${seasons ? ` (${seasons})` : ''}, ${mine.length - older.length} with no season.`;
}

/** A Markdown report, for the terminal or a GitHub step summary. */
export function seasonReport(all: ResortDetails[], today: string): string {
  const season = currentSeason(today);
  const stale = staleParts(all, today);
  const lines = [
    `## Season check: ${season}`,
    '',
    `- ${summary(all, stale, 'tickets', season, 'Tickets')}`,
    `- ${summary(all, stale, 'bus', season, 'Buses')}`,
    '',
  ];
  if (!stale.length) return [...lines, `All ticket and bus data is marked ${season}.`, ''].join('\n');
  return [
    ...lines,
    'Check these on the official page; set `season` once the page shows this season (see data/README.md).',
    '',
    '| Resort | Data | Marked | Official page |',
    '|---|---|---|---|',
    ...stale.map((s) => `| ${s.id} | ${s.part} | ${s.season ?? 'no season'} | [source](${s.source}) |`),
    '',
  ].join('\n');
}
