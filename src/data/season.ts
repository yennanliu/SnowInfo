import type { Season } from '../types';

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const QUALIFIER_DAY = { early: 5, mid: 15, late: 25 } as const;
type Qualifier = keyof typeof QUALIFIER_DAY;

interface DatePart {
  month: number; // 1-12
  year: number | null;
  day: number | null; // exact day, if given
  qualifiers: Qualifier[]; // e.g. ['mid', 'late'] for "mid- to late"
}

const PART_RE = new RegExp(
  String.raw`^(?:[a-z]+day\s+)?` + // optional weekday
    String.raw`(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?` + // optional day
    String.raw`((?:(?:early|mid|late)[\s-]*(?:to[\s-]*)?)*)` + // optional qualifiers
    `(${MONTHS.join('|')})` +
    String.raw`(?:\s+(\d{4}))?$`,
);

function parsePart(text: string): DatePart | null {
  const m = PART_RE.exec(text.trim().toLowerCase());
  if (!m) return null;
  const [, day, quals = '', month = '', year] = m;
  return {
    month: MONTHS.indexOf(month) + 1,
    year: year ? Number(year) : null,
    day: day ? Number(day) : null,
    qualifiers: (quals.match(/early|mid|late/g) ?? []) as Qualifier[],
  };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function dayFor(part: DatePart, year: number, edge: 'open' | 'close'): number {
  if (part.day !== null) return part.day;
  const q = edge === 'open' ? part.qualifiers[0] : part.qualifiers.at(-1);
  if (q) return QUALIFIER_DAY[q];
  return edge === 'open' ? 1 : lastDayOfMonth(year, part.month);
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function serial(year: number, month: number): number {
  return year * 12 + (month - 1);
}

/**
 * Turn a source season description such as "Late December 2026 until mid-March 2027"
 * into ISO dates. Returns null when the text has no dates ("Unconfirmed").
 * Fixes year typos that would make a season negative or longer than a year.
 */
export function parseSeasonNote(note: string): Season | null {
  const sides = note.split(/\s+(?:until|through)\s+/i);
  if (sides.length !== 2) return null;
  const open = parsePart(sides[0] ?? '');
  const close = parsePart(sides[1] ?? '');
  if (!open || !close) return null;

  let openYear = open.year;
  let closeYear = close.year;
  if (openYear === null && closeYear === null) return null;
  if (openYear === null) openYear = open.month > close.month ? closeYear! - 1 : closeYear!;
  if (closeYear === null) closeYear = close.month < open.month ? openYear + 1 : openYear;

  const span = serial(closeYear, close.month) - serial(openYear, open.month);
  if (span > 11 || span < 0) {
    // One of the years is a typo. Trust the side that gives the 2026-27 style
    // winter: an opening in Aug-Dec belongs to the year before the closing.
    if (open.month >= 8) {
      if (span > 11) openYear = closeYear - 1;
      else closeYear = openYear + 1;
    } else if (span > 11) {
      openYear = closeYear;
    } else {
      closeYear = openYear;
    }
  }

  return {
    plannedOpen: iso(openYear, open.month, dayFor(open, openYear, 'open')),
    plannedClose: iso(closeYear, close.month, dayFor(close, closeYear, 'close')),
    approximate: open.day === null || close.day === null,
  };
}
