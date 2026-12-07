// @vitest-environment node
import { makeResort } from '../src/test/fixtures';
import { sharePageHtml, sitemapXml } from './sharePages';

const resort = makeResort({
  id: 'furano',
  name: { ja: '富良野スキー場', en: 'Furano Ski Area', zhTW: '富良野滑雪場' },
  season: { plannedOpen: '2026-12-15', plannedClose: '2027-03-31', approximate: true },
});
const conditions = { snowDepthCm: 85, snowfall7dCm: 31.6, forecast3dCm: 4, daily: [], tempC: -5, fetchedAt: '2026-12-07T00:00:00Z' };
const meta = (html: string, key: string) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

describe('sharePageHtml', () => {
  const html = sharePageHtml(resort, conditions);

  it('previews the resort: names, season and snow, in English and Chinese', () => {
    expect(html).toContain('<title>Furano Ski Area · 富良野滑雪場 — SnowInfo</title>');
    expect(meta(html, 'og:title')).toBe('Furano Ski Area · 富良野滑雪場 — SnowInfo');
    expect(meta(html, 'og:description')).toContain('Season ~Dec 15 – ~Mar 31. Snow ~85 cm, +32 cm in 7 days.');
    expect(meta(html, 'og:description')).toContain('積雪約 85 cm');
    expect(meta(html, 'og:url')).toBe('https://yennj12.js.org/SnowInfo/resort/furano/');
    expect(meta(html, 'og:image')).toBe('https://yennj12.js.org/SnowInfo/og-image.jpg');
  });

  it('sends people on to the app page', () => {
    expect(html).toContain('location.replace("../../#/resort/furano")');
    expect(html).toContain('<a href="../../#/resort/furano">');
  });

  it('leaves out snow when there is no weather, and escapes text', () => {
    const odd = sharePageHtml({ ...resort, name: { ja: 'A&B', en: 'A "B" <C>' } }, undefined);
    expect(meta(odd, 'og:description')).not.toContain('Snow');
    expect(odd).toContain('<title>A &quot;B&quot; &lt;C&gt; · A&amp;B — SnowInfo</title>');
  });
});

describe('sitemapXml', () => {
  it('lists the home page and each resort page', () => {
    const xml = sitemapXml(['furano'], '2026-12-07');
    expect(xml).toContain('<loc>https://yennj12.js.org/SnowInfo/</loc>');
    expect(xml).toContain('<loc>https://yennj12.js.org/SnowInfo/resort/furano/</loc><lastmod>2026-12-07</lastmod>');
  });
});
