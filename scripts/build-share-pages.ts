/**
 * After `vite build`: writes dist/resort/<id>/index.html (a link-preview page per
 * resort, see sharePages.ts), dist/sitemap.xml and dist/robots.txt.
 * The snow figures come from public/data/conditions.json at build time; the site
 * is rebuilt after every 3-hourly weather update, so they stay fresh.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rowToResort } from '../src/data/resortList';
import { SITE_URL } from '../src/site';
import type { Conditions } from '../src/types';
import { loadResortList } from './loadResortList';
import { sharePageHtml, sitemapXml } from './sharePages';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const dist = path('dist/');
if (!existsSync(dist)) throw new Error('Run vite build first: dist/ is missing.');

const resorts = loadResortList().rows.map(rowToResort);
const snapshotFile = path('public/data/conditions.json');
const conditions: Record<string, Conditions> = existsSync(snapshotFile)
  ? (JSON.parse(readFileSync(snapshotFile, 'utf-8')) as { conditions: Record<string, Conditions> }).conditions
  : {};

for (const r of resorts) {
  const dir = `${dist}resort/${r.id}/`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}index.html`, sharePageHtml(r, conditions[r.id]));
}
writeFileSync(`${dist}sitemap.xml`, sitemapXml(resorts.map((r) => r.id), new Date().toISOString().slice(0, 10)));
writeFileSync(`${dist}robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', SITE_URL).href}\n`);
console.log(`Wrote ${resorts.length} resort share pages, sitemap.xml and robots.txt`);
