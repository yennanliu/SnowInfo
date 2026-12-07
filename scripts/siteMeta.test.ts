// @vitest-environment node
// The link-preview tags in index.html must point at the deployed site and an image that exists.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITE_TITLE } from '../src/pages/ResortDetail';

const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const html = readFileSync(root('index.html'), 'utf-8');
const meta = (attr: 'property' | 'name', key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];
const SITE = 'https://yennj12.js.org/SnowInfo/';

describe('index.html site meta', () => {
  it.each(['og:title', 'og:description', 'og:site_name', 'og:image:alt'])('has %s', (key) => {
    expect(meta('property', key)).toBeTruthy();
  });

  it('has the title resort pages restore', () => {
    expect(html).toContain(`<title>${SITE_TITLE}</title>`);
  });

  it('points og:url and the canonical link at the site', () => {
    expect(meta('property', 'og:url')).toBe(SITE);
    expect(html).toContain(`<link rel="canonical" href="${SITE}" />`);
  });

  it('uses an absolute image URL for a file in public/', () => {
    for (const url of [meta('property', 'og:image'), meta('name', 'twitter:image')]) {
      expect(url?.startsWith(SITE)).toBe(true);
      expect(existsSync(root(`public/${url!.slice(SITE.length)}`))).toBe(true);
    }
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
  });

  it('has valid JSON-LD', () => {
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    expect(JSON.parse(json!)).toMatchObject({ '@type': 'WebSite', url: SITE });
  });
});
