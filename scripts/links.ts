/**
 * Finds official links that stopped working or moved to another site: the
 * resort list's URLs and every URL in public/data/details. A site that moved
 * (a redirect to another host) usually means a new operator or a new site,
 * so the data around it needs a fresh look, like Sapporo Moiwayama in 2025.
 */

export interface LinkUse {
  /** Resort ids that use the link. */
  ids: string[];
  /** Where in the data it sits: "official_url", "tickets.source", ... */
  fields: string[];
}

export type LinkStatus =
  /** Answers 2xx, perhaps after redirects on the same site. */
  | { kind: 'ok' }
  /** Ends up on another site. */
  | { kind: 'moved'; to: string }
  /** 404 or 410: the page is gone. */
  | { kind: 'broken'; code: number }
  /** 401, 403, 429 and the like: the site refuses robots, so it can't be judged. */
  | { kind: 'blocked'; code: number }
  /** 5xx, a timeout or a network error, even after a retry. */
  | { kind: 'error'; detail: string };

export interface Checked extends LinkUse {
  url: string;
  status: LinkStatus;
}

const CSV_URL_FIELDS = ['official_url', 'navitime_url', 'snowjapan_url', 'trail_map_image', 'trail_map_pdf', 'trail_map_page'] as const;
/** CSV fields that hold several URLs separated by spaces. */
const CSV_URL_LIST_FIELDS = ['facts_source'] as const;

const isUrl = (s: string) => /^https?:\/\/\S+$/.test(s);

/** Every link in the resort list and details files, once each, with who uses it and where. */
export function collectLinks(rows: Record<string, string>[], details: { id: string; data: unknown }[]): Map<string, LinkUse> {
  const links = new Map<string, LinkUse>();
  const add = (url: string, id: string, field: string) => {
    if (!isUrl(url)) return;
    const use = links.get(url) ?? { ids: [], fields: [] };
    if (!use.ids.includes(id)) use.ids.push(id);
    if (!use.fields.includes(field)) use.fields.push(field);
    links.set(url, use);
  };
  for (const row of rows) {
    const id = row.id ?? '';
    for (const f of CSV_URL_FIELDS) add(row[f] ?? '', id, f);
    for (const f of CSV_URL_LIST_FIELDS) for (const u of (row[f] ?? '').split(/\s+/)) add(u, id, f);
  }
  const walk = (x: unknown, id: string, path: string) => {
    if (typeof x === 'string') add(x, id, path);
    else if (Array.isArray(x)) x.forEach((v) => walk(v, id, path));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, id, path ? `${path}.${k}` : k);
  };
  for (const d of details) walk(d.data, d.id, '');
  return links;
}

/** Link shorteners: they always send you to another site, which is not a move. */
const SHORTENERS = new Set(['forms.gle', 'goo.gl', 'bit.ly', 'youtu.be', 't.co', 'lin.ee', 'tinyurl.com', 'x.gd']);

/** "www.example.jp" and "example.jp" are one site. */
export const siteOf = (url: string): string => new URL(url).hostname.replace(/^www\./, '');

export interface CheckOptions {
  fetchFn?: (url: string, init: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  maxRedirects?: number;
  retries?: number;
}

/** A browser-like request; many Japanese sites refuse HEAD or unknown clients, so this is a GET whose body is dropped. */
const INIT: RequestInit = {
  method: 'GET',
  redirect: 'manual',
  headers: { 'user-agent': 'Mozilla/5.0 (compatible; SnowInfo link check)', accept: 'text/html,application/pdf,image/*,*/*' },
};

/** "timeout", or the message with its cause: "fetch failed (UNABLE_TO_VERIFY_LEAF_SIGNATURE)". */
function errorText(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  if (e.name === 'TimeoutError') return 'timeout';
  const cause = (e as { cause?: { code?: string } }).cause;
  return cause?.code ? `${e.message} (${cause.code})` : e.message;
}

export async function checkLink(url: string, opts: CheckOptions = {}): Promise<LinkStatus> {
  const { fetchFn = fetch, timeoutMs = 20_000, maxRedirects = 6, retries = 1 } = opts;
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      let at = url;
      for (let hop = 0; hop <= maxRedirects; hop++) {
        const res = await fetchFn(at, { ...INIT, signal: AbortSignal.timeout(timeoutMs) });
        void res.body?.cancel().catch(() => {});
        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
          at = new URL(location, at).href;
          continue;
        }
        if (res.status >= 200 && res.status < 300) {
          return siteOf(at) === siteOf(url) || SHORTENERS.has(siteOf(url)) ? { kind: 'ok' } : { kind: 'moved', to: at };
        }
        if (res.status === 404 || res.status === 410) return { kind: 'broken', code: res.status };
        if (res.status >= 400 && res.status < 500) return { kind: 'blocked', code: res.status };
        lastError = `HTTP ${res.status}`;
        break;
      }
      if (!lastError) lastError = 'too many redirects';
    } catch (e) {
      lastError = errorText(e);
    }
  }
  return { kind: 'error', detail: lastError };
}

/** Problems worth a person's time: gone or moved. Blocked and flaky links are listed but don't fail the check. */
export const isProblem = (c: Checked) => c.status.kind === 'broken' || c.status.kind === 'moved';

export function formatLinkReport(results: Checked[]): string {
  const of = (kind: LinkStatus['kind']) => results.filter((r) => r.status.kind === kind);
  const used = (r: Checked) => `${r.ids.join(', ')} (${r.fields.join(', ')})`;
  const lines = [
    '## Official link check',
    '',
    `${results.length} links: ${of('ok').length} ok, ${of('broken').length} gone, ${of('moved').length} moved to another site, ` +
      `${of('blocked').length} refused the check, ${of('error').length} did not answer.`,
  ];
  const section = (title: string, rows: Checked[], detail: (r: Checked) => string) => {
    if (!rows.length) return;
    lines.push('', `### ${title}`, '');
    for (const r of rows) lines.push(`- ${r.url} → ${detail(r)} — ${used(r)}`);
  };
  section('Gone (404/410): find the new page', of('broken'), (r) => (r.status.kind === 'broken' ? `${r.status.code}` : ''));
  section('Moved to another site: check who runs it now and update the data', of('moved'), (r) => (r.status.kind === 'moved' ? r.status.to : ''));
  section('Did not answer (check by hand if it repeats)', of('error'), (r) => (r.status.kind === 'error' ? r.status.detail : ''));
  section('Refused the check (not a problem by itself)', of('blocked'), (r) => (r.status.kind === 'blocked' ? `${r.status.code}` : ''));
  return lines.join('\n');
}
