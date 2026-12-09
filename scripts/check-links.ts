/**
 * Checks every official link in the data (see scripts/links.ts) and prints a
 * Markdown report. --report <file> also writes it to a file; --strict exits 1
 * when a link is gone or has moved to another site. The weekly "Check links"
 * workflow files the report as an issue.
 *
 *   npm run check-links -- --report links.md
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadResortList } from './loadResortList';
import { checkLink, collectLinks, formatLinkReport, isProblem, type Checked } from './links';
import { mapPool } from './trailMaps';

const DETAILS = fileURLToPath(new URL('../public/data/details/', import.meta.url));
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const { rows } = loadResortList();
const details = readdirSync(DETAILS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ id: f.replace(/\.json$/, ''), data: JSON.parse(readFileSync(DETAILS + f, 'utf-8')) as unknown }));
const links = collectLinks(rows, details);
console.error(`Checking ${links.size} links...`);

const results: Checked[] = await mapPool([...links], 8, async ([url, use]) => ({ url, ...use, status: await checkLink(url) }));
const report = formatLinkReport(results);
console.log(report);
const file = arg('--report');
if (file) writeFileSync(file, report + '\n');
if (process.argv.includes('--strict') && results.some(isProblem)) process.exit(1);
