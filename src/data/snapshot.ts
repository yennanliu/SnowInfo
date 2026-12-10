import type { Conditions, Resort, StatusOverride } from '../types';
import { parseCsv } from './csv';
import { computeStatus, todayInJapan } from './status';

/** public/data/conditions.json: the latest weather, saved by the scheduled workflow. */
export interface Snapshot {
  fetchedAt: string;
  source: 'open-meteo';
  conditions: Record<string, Conditions>;
}

export const SNAPSHOT_PATH = './data/conditions.json';
/** The workflow runs every 3 hours; older snapshots are replaced by a live fetch. */
export const SNAPSHOT_MAX_AGE_MS = 4 * 60 * 60 * 1000;
/** Tolerated clock difference between the runner and the reader. */
const CLOCK_SKEW_MS = 10 * 60 * 1000;

export function snapshotUsable(s: Snapshot, resortIds: readonly string[], now: Date): boolean {
  const age = now.getTime() - Date.parse(s.fetchedAt);
  if (!(age >= -CLOCK_SKEW_MS && age < SNAPSHOT_MAX_AGE_MS)) return false;
  return resortIds.every((id) => id in s.conditions);
}

/**
 * public/data/conditions.json as written by the weather job: sorted by id, one
 * resort per line, so each run's diff shows which resorts changed.
 */
export function snapshotJson(fetchedAt: string, conditions: Record<string, Conditions>): string {
  const body = Object.keys(conditions)
    .sort()
    .map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(conditions[id])}`)
    .join(',\n');
  return `{\n  "fetchedAt": ${JSON.stringify(fetchedAt)},\n  "source": "open-meteo",\n  "conditions": {\n${body}\n  }\n}\n`;
}

/** Columns of data/history/YYYY-MM.csv: one row per resort per day (Japan time). */
export const HISTORY_COLUMNS = [
  'date', 'id', 'status', 'snow_depth_cm', 'snowfall_today_cm', 'snowfall_7d_cm',
  'forecast_3d_cm', 'temp_c', 'fetched_at',
] as const;
export type HistoryRow = Record<(typeof HISTORY_COLUMNS)[number], string>;

const num = (n: number) => (Number.isFinite(n) ? String(n) : '');

export function historyRows(
  resorts: Resort[],
  conditions: Record<string, Conditions>,
  overrides: Record<string, StatusOverride>,
  now: Date,
): HistoryRow[] {
  const date = todayInJapan(now);
  return resorts.flatMap((r) => {
    const c = conditions[r.id];
    if (!c) return [];
    const today = c.daily.find((d) => d.kind === 'today');
    return [{
      date,
      id: r.id,
      status: computeStatus(r, c, overrides[r.id] ?? null, date).status,
      snow_depth_cm: num(c.snowDepthCm),
      snowfall_today_cm: today ? num(today.cm) : '',
      snowfall_7d_cm: num(c.snowfall7dCm),
      forecast_3d_cm: num(c.forecast3dCm),
      temp_c: num(c.tempC),
      fetched_at: c.fetchedAt,
    }];
  });
}

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Adds rows to an existing history CSV, replacing any row for the same date and resort. */
export function mergeHistory(existingCsv: string, rows: HistoryRow[]): string {
  const byKey = new Map<string, HistoryRow>();
  const key = (r: HistoryRow) => `${r.date}|${r.id}`;
  for (const r of existingCsv.trim() ? (parseCsv(existingCsv) as HistoryRow[]) : []) byKey.set(key(r), r);
  for (const r of rows) byKey.set(key(r), r);
  const sorted = [...byKey.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const lines = [HISTORY_COLUMNS.join(','), ...sorted.map((r) => HISTORY_COLUMNS.map((c) => cell(r[c] ?? '')).join(','))];
  return `${lines.join('\n')}\n`;
}
