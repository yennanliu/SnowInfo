/**
 * Small static pages, one per resort at resort/<id>/index.html, so a shared link
 * previews that resort (title, description) in chat apps and social sites, which
 * read meta tags but don't run the app. People are sent on to the app's
 * #/resort/<id> page by a script; crawlers don't run it.
 */
import { seasonSummary } from '../src/format';
import { SITE_URL, resortShareUrl } from '../src/site';
import type { Conditions, Resort } from '../src/types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function shareDescription(r: Resort, c: Conditions | undefined): { en: string; zh: string } {
  const en: string[] = [`${r.municipality.en}, ${r.prefecture}.`, `Season ${seasonSummary(r, 'en')}.`];
  const zh: string[] = [`雪季 ${seasonSummary(r, 'zh-TW')}。`];
  if (c) {
    en.push(`Snow ~${c.snowDepthCm} cm, +${Math.round(c.snowfall7dCm)} cm in 7 days.`);
    zh.push(`積雪約 ${c.snowDepthCm} cm，7 日降雪 ${Math.round(c.snowfall7dCm)} cm。`);
  }
  return { en: en.join(' '), zh: zh.join('') };
}

export function sharePageHtml(r: Resort, c: Conditions | undefined, site = SITE_URL): string {
  const names = [r.name.en, r.name.zhTW, r.name.ja].filter((n, i, all): n is string => Boolean(n) && all.indexOf(n) === i);
  const title = `${names.slice(0, 2).join(' · ')} — SnowInfo`;
  const d = shareDescription(r, c);
  const description = `${d.en} ${d.zh}`;
  const url = resortShareUrl(r.id, site);
  const app = `../../#/resort/${encodeURIComponent(r.id)}`;
  const image = new URL('og-image.jpg', site).href;
  const tags: [string, string, string][] = [
    ['name', 'description', description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'SnowInfo'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', title],
    ['property', 'og:locale', 'en_US'],
    ['property', 'og:locale:alternate', 'zh_TW'],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<link rel="canonical" href="${esc(url)}" />
${tags.map(([attr, key, value]) => `<meta ${attr}="${key}" content="${esc(value)}" />`).join('\n')}
<script>location.replace(${JSON.stringify(app)});</script>
</head>
<body>
<p><a href="${esc(app)}">${esc(names[0] ?? r.id)} — SnowInfo</a></p>
</body>
</html>
`;
}

/** sitemap.xml: the home page and every resort's share page. */
export function sitemapXml(ids: string[], lastmod: string, site = SITE_URL): string {
  const urls = [site, ...ids.map((id) => resortShareUrl(id, site))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
}
