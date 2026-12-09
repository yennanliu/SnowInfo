/**
 * Lift tickets, saved data vs the official page today: our prices (source A,
 * public/data/details) against the ticket page they came from, fetched now
 * (source B). Every price we hold should appear on the page. When some do
 * not, an LLM (if a key is set) reads the page and says, row by row, whether
 * the page shows the same price, another one, or none, and which season it is
 * for. Prices shown only in images or PDFs can't be read and are skipped.
 */
import type { Tickets } from '../../src/data/details';
import type { Llm } from '../llm';
import type { CheckResult, Finding } from './findings';

/** Visible text of an HTML page, with numbers put back together ("5 , 500" -> "5,500") and full-width forms folded. */
export function pageText(html: string): string {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&yen;|&#165;|&#xa5;/gi, '¥')
    .replace(/&amp;/g, '&')
    .normalize('NFKC')
    .replace(/(\d)\s*[,，.]\s*(?=\d{3}(?!\d))/g, '$1,')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every amount on the page that could be a price: 100 yen or more. */
export function pricesOn(text: string): Set<number> {
  const out = new Set<number>();
  for (const m of text.matchAll(/\d{1,3}(?:,\d{3})+|\d{3,6}/g)) {
    const n = Number(m[0].replace(/,/g, ''));
    if (n >= 100) out.add(n);
  }
  return out;
}

export interface TicketInput {
  id: string;
  tickets: Tickets;
  /** The source page's visible text, or why it could not be read. */
  page: { text: string } | { error: string };
}

/** Our prices the page doesn't show, as "1-day pass adult ¥5,500". */
export function missingPrices(t: Tickets, onPage: Set<number>): { row: number; what: string; yen: number }[] {
  const out: { row: number; what: string; yen: number }[] = [];
  t.rows.forEach((r, i) => {
    for (const k of ['adult', 'child', 'senior'] as const) {
      const yen = r[k];
      if (yen !== undefined && !onPage.has(yen)) out.push({ row: i, what: `${r.label.en} ${k}`, yen });
    }
  });
  return out;
}

const yen = (n: number) => `¥${n.toLocaleString('en')}`;

export interface LlmVerdict {
  /** Season the page's prices are for, as "2026-27", or null when it doesn't say. */
  season: string | null;
  rows: { index: number; verdict: 'same' | 'different' | 'absent'; page?: { adult?: number | null; child?: number | null; senior?: number | null } }[];
}

export function llmPrompt(t: Tickets, text: string): string {
  const rows = t.rows.map((r, i) => ({ index: i, label: r.label.en, adult: r.adult, child: r.child, senior: r.senior }));
  return [
    'You check lift ticket prices for a Japanese ski resort against its official web page.',
    'Below are the prices we have saved, then the visible text of the official ticket page.',
    'For each saved row, find the same ticket on the page (match by meaning, e.g. 1日券 = 1-day pass, 大人 = adult, 小人/子供 = child, シニア = senior).',
    'verdict: "same" if the page shows the same prices for it, "different" if the page shows other prices for that ticket (give them in "page"), "absent" if the page does not list that ticket.',
    'Also give "season": the ski season the page\'s prices are for, as "YYYY-YY" (e.g. "2026-27"), or null if the page does not say.',
    'Answer only JSON: {"season": string|null, "rows": [{"index": number, "verdict": "same"|"different"|"absent", "page": {"adult": number|null, "child": number|null, "senior": number|null}}]}',
    '',
    `Saved (season ${t.season ?? 'not set'}): ${JSON.stringify(rows)}`,
    '',
    `Page text: ${text.slice(0, 20_000)}`,
  ].join('\n');
}

export async function compareTickets(inputs: TicketInput[], llm: Llm | null, llmMax = 40): Promise<CheckResult> {
  const findings: Finding[] = [];
  const add = (f: Omit<Finding, 'area'>) => findings.push({ area: 'tickets', ...f });
  const cov = { compared: 0, agreed: 0, skipped: 0 };
  const llmCov = { compared: 0, agreed: 0, skipped: 0 };
  let calls = 0;

  for (const r of inputs) {
    if ('error' in r.page) {
      cov.skipped++;
      continue;
    }
    const onPage = pricesOn(r.page.text);
    if (onPage.size === 0) {
      // Prices only in images or a PDF: nothing to compare as text.
      cov.skipped++;
      continue;
    }
    cov.compared++;
    const missing = missingPrices(r.tickets, onPage);
    if (!missing.length) {
      cov.agreed++;
      continue;
    }
    if (llm && calls < llmMax) {
      calls++;
      try {
        const v = await llm.json<LlmVerdict>(llmPrompt(r.tickets, r.page.text));
        llmCov.compared++;
        // "different" counts only where the page gives another amount; a price the page leaves out is not a change.
        const bad = v.rows.filter((x) => {
          const row = r.tickets.rows[x.index];
          return x.verdict === 'different' && row && (['adult', 'child', 'senior'] as const).some((k) => row[k] !== undefined && x.page?.[k] != null && x.page[k] !== row[k]);
        });
        const absent = v.rows.filter((x) => x.verdict === 'absent');
        for (const x of bad) {
          const row = r.tickets.rows[x.index];
          if (!row) continue;
          const ours = (['adult', 'child', 'senior'] as const).filter((k) => row[k] !== undefined).map((k) => `${k} ${yen(row[k]!)}`).join(', ');
          const theirs = (['adult', 'child', 'senior'] as const).flatMap((k) => (x.page?.[k] != null ? [`${k} ${yen(x.page[k])}`] : [])).join(', ');
          add({ id: r.id, level: 'error', check: `price: ${row.label.en}`, a: ours, b: `${theirs || 'other prices'} on the page`, note: `read by ${llm.name}; ${r.tickets.source}` });
        }
        if (absent.length) {
          add({
            id: r.id, level: 'warn', check: 'tickets not on the page',
            a: absent.map((x) => r.tickets.rows[x.index]?.label.en).filter(Boolean).join('; '), b: 'not in the page text',
            note: `read by ${llm.name}; the prices may be in an image, or the ticket gone; ${r.tickets.source}`,
          });
        }
        if (v.season && r.tickets.season && v.season !== r.tickets.season) {
          add({ id: r.id, level: 'warn', check: 'ticket season', a: r.tickets.season, b: `${v.season} on the page`, note: `read by ${llm.name}` });
        }
        if (!bad.length && !absent.length) {
          llmCov.agreed++;
          cov.agreed++;
        }
        continue;
      } catch (e) {
        llmCov.skipped++;
        add({ id: r.id, level: 'warn', check: 'LLM check failed', a: '', b: (e as Error).message });
      }
    } else if (llm) llmCov.skipped++;
    add({
      id: r.id, level: 'warn', check: 'prices not found on the page',
      a: missing.slice(0, 4).map((m) => `${m.what} ${yen(m.yen)}`).join('; ') + (missing.length > 4 ? ` and ${missing.length - 4} more` : ''),
      b: 'not in the page text', note: r.tickets.source,
    });
  }
  const coverage: CheckResult['coverage'] = { 'Tickets: saved prices vs official page': cov };
  if (llm) coverage[`Tickets: pages read by ${llm.name}`] = llmCov;
  return { findings, coverage };
}
