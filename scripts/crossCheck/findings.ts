/**
 * What the cross-source data check found. Each finding compares one fact from
 * our data (source A) with the same fact from another source (source B).
 */

export type Area = 'weather' | 'tickets' | 'resort';

/**
 * error: the two sources disagree by more than either could explain; fix the data.
 * warn: worth a look; the sources may just measure different things.
 */
export type Level = 'error' | 'warn';

export interface Finding {
  area: Area;
  id: string;
  level: Level;
  /** Short name of the check, such as "snow depth vs AMeDAS". */
  check: string;
  /** What source A says. */
  a: string;
  /** What source B says. */
  b: string;
  note?: string;
}

/** How many facts each check compared, so a quiet report still says what it covered. */
export type Coverage = Record<string, { compared: number; agreed: number; skipped?: number }>;

export interface CheckResult {
  findings: Finding[];
  coverage: Coverage;
}

export const merge = (...results: CheckResult[]): CheckResult => ({
  findings: results.flatMap((r) => r.findings),
  coverage: Object.assign({}, ...results.map((r) => r.coverage)) as Coverage,
});

const AREA_TITLE: Record<Area, string> = { weather: 'Weather', tickets: 'Lift tickets', resort: 'Resort data' };
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function formatReport(result: CheckResult, opts: { generatedAt: string; sources: string[] }): string {
  const { findings, coverage } = result;
  const errors = findings.filter((f) => f.level === 'error').length;
  const lines = [
    '## Data cross-check',
    '',
    `${opts.generatedAt} · ${errors} errors, ${findings.length - errors} warnings.`,
    '',
    'Sources compared:',
    ...opts.sources.map((s) => `- ${s}`),
    '',
    '| Check | Compared | Agree | Skipped |',
    '|---|---:|---:|---:|',
    ...Object.entries(coverage).map(([k, c]) => `| ${k} | ${c.compared} | ${c.agreed} | ${c.skipped ?? 0} |`),
  ];
  for (const area of ['resort', 'tickets', 'weather'] as const) {
    const list = findings
      .filter((f) => f.area === area)
      .sort((x, y) => (x.level === y.level ? x.id.localeCompare(y.id) : x.level === 'error' ? -1 : 1));
    if (!list.length) continue;
    lines.push('', `### ${AREA_TITLE[area]}`, '', '| | Resort | Check | Our data (A) | Other source (B) | Note |', '|---|---|---|---|---|---|');
    for (const f of list) {
      lines.push(`| ${f.level === 'error' ? '❌' : '⚠️'} | ${f.id} | ${cell(f.check)} | ${cell(f.a)} | ${cell(f.b)} | ${cell(f.note ?? '')} |`);
    }
  }
  return lines.join('\n');
}
