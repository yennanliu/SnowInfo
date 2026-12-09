import { checkLink, collectLinks, formatLinkReport, isProblem, siteOf, type Checked } from './links';

const res = (status: number, location?: string) =>
  new Response(status === 204 || (status >= 300 && status < 400) ? null : 'x', { status, headers: location ? { location } : {} });

/** A fake web: each URL answers with the next response in its list. */
function web(pages: Record<string, (Response | Error)[]>) {
  const calls: string[] = [];
  const fetchFn = async (url: string) => {
    calls.push(url);
    const next = pages[url]?.shift();
    if (!next) throw new Error(`unexpected ${url}`);
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetchFn, calls };
}

describe('collectLinks', () => {
  it('gathers each URL once from the resort list and the details files, with who uses it and where', () => {
    const rows = [
      { id: 'a', official_url: 'https://a.jp/', trail_map_pdf: '', facts_source: 'https://a.jp/ https://a.jp/about' },
      { id: 'b', official_url: 'https://shared.jp/', facts_source: '' },
    ];
    const details = [
      { id: 'a', data: { id: 'a', tickets: { source: 'https://a.jp/ticket' }, liveCams: [{ url: 'https://cam.jp/1', label: { en: 'x' } }] } },
      { id: 'c', data: { contact: { form: 'https://shared.jp/', source: 'not a url' } } },
    ];
    const links = collectLinks(rows, details);
    expect([...links.keys()].sort()).toEqual(['https://a.jp/', 'https://a.jp/about', 'https://a.jp/ticket', 'https://cam.jp/1', 'https://shared.jp/']);
    expect(links.get('https://a.jp/')).toEqual({ ids: ['a'], fields: ['official_url', 'facts_source'] });
    expect(links.get('https://shared.jp/')).toEqual({ ids: ['b', 'c'], fields: ['official_url', 'contact.form'] });
    expect(links.get('https://cam.jp/1')?.fields).toEqual(['liveCams.url']);
  });
});

describe('checkLink', () => {
  it('is ok for 2xx, also after redirects on the same site (www, https, a trailing slash)', async () => {
    const { fetchFn } = web({
      'http://a.jp/x': [res(301, 'https://www.a.jp/x')],
      'https://www.a.jp/x': [res(302, '/x/')],
      'https://www.a.jp/x/': [res(200)],
    });
    expect(await checkLink('http://a.jp/x', { fetchFn })).toEqual({ kind: 'ok' });
  });

  it('reports a move to another site with where it ended up', async () => {
    const { fetchFn } = web({ 'https://old.jp/moiwa/': [res(301, 'https://new.jp/')], 'https://new.jp/': [res(200)] });
    expect(await checkLink('https://old.jp/moiwa/', { fetchFn })).toEqual({ kind: 'moved', to: 'https://new.jp/' });
  });

  it('does not count a link shortener landing on its real page as a move', async () => {
    const { fetchFn } = web({ 'https://forms.gle/abc': [res(302, 'https://docs.google.com/forms/d/e/x/viewform')], 'https://docs.google.com/forms/d/e/x/viewform': [res(200)] });
    expect(await checkLink('https://forms.gle/abc', { fetchFn })).toEqual({ kind: 'ok' });
  });

  it('tells gone pages from sites that refuse robots', async () => {
    const { fetchFn } = web({ 'https://a.jp/gone': [res(404)], 'https://a.jp/old': [res(410)], 'https://a.jp/bot': [res(403)] });
    expect(await checkLink('https://a.jp/gone', { fetchFn })).toEqual({ kind: 'broken', code: 404 });
    expect(await checkLink('https://a.jp/old', { fetchFn })).toEqual({ kind: 'broken', code: 410 });
    expect(await checkLink('https://a.jp/bot', { fetchFn })).toEqual({ kind: 'blocked', code: 403 });
  });

  it('retries a server error or a network failure once', async () => {
    const flaky = web({ 'https://a.jp/': [res(503), res(200)] });
    expect(await checkLink('https://a.jp/', { fetchFn: flaky.fetchFn })).toEqual({ kind: 'ok' });
    expect(flaky.calls).toHaveLength(2);
    const cert = () => Object.assign(new Error('fetch failed'), { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } });
    const down = web({ 'https://b.jp/': [cert(), cert()] });
    expect(await checkLink('https://b.jp/', { fetchFn: down.fetchFn })).toEqual({ kind: 'error', detail: 'fetch failed (UNABLE_TO_VERIFY_LEAF_SIGNATURE)' });
  });

  it('gives up on a redirect loop', async () => {
    const loop = { fetchFn: async () => res(302, 'https://a.jp/') };
    expect(await checkLink('https://a.jp/', { ...loop, retries: 0, maxRedirects: 3 })).toEqual({ kind: 'error', detail: 'too many redirects' });
  });
});

describe('formatLinkReport', () => {
  it('sums up and lists the problems first, with the resorts that use each link', () => {
    const results: Checked[] = [
      { url: 'https://a.jp/', ids: ['a'], fields: ['official_url'], status: { kind: 'ok' } },
      { url: 'https://old.jp/', ids: ['m'], fields: ['official_url', 'facts_source'], status: { kind: 'moved', to: 'https://new.jp/' } },
      { url: 'https://a.jp/gone', ids: ['a', 'b'], fields: ['tickets.source'], status: { kind: 'broken', code: 404 } },
      { url: 'https://bot.jp/', ids: ['c'], fields: ['official_url'], status: { kind: 'blocked', code: 403 } },
    ];
    const md = formatLinkReport(results);
    expect(md).toContain('4 links: 1 ok, 1 gone, 1 moved to another site, 1 refused the check, 0 did not answer.');
    expect(md).toContain('- https://a.jp/gone → 404 — a, b (tickets.source)');
    expect(md).toContain('- https://old.jp/ → https://new.jp/ — m (official_url, facts_source)');
    expect(md.indexOf('Gone')).toBeLessThan(md.indexOf('Refused'));
    expect(results.filter(isProblem).map((r) => r.url)).toEqual(['https://old.jp/', 'https://a.jp/gone']);
  });

  it('treats www and bare hosts as one site', () => {
    expect(siteOf('https://www.a.jp/x')).toBe(siteOf('http://a.jp/'));
  });
});
