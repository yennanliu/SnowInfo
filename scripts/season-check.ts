/**
 * Lists ticket and bus data not marked for the current season.
 * Prints Markdown; in GitHub Actions it also goes to the step summary.
 * Only a reminder: it exits 0 unless run with --strict.
 *
 *   npm run season-check
 */
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseDetails, type ResortDetails } from '../src/data/details';
import { seasonReport, staleParts } from '../src/data/seasonCheck';
import { todayInJapan } from '../src/data/status';

const dir = fileURLToPath(new URL('../public/data/details/', import.meta.url));
const all = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => parseDetails(JSON.parse(readFileSync(dir + f, 'utf-8'))).details)
  .filter((d): d is ResortDetails => d !== null);

const today = todayInJapan(new Date());
const report = seasonReport(all, today);
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
if (process.argv.includes('--strict') && staleParts(all, today).length) process.exit(1);
