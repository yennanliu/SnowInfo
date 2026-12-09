/**
 * Measures every linked trail map image, writes its long side to
 * trail_map_image_px in data/resort-list.csv, and lists the images too small
 * to read. validate-data then rejects a small image that has a PDF next to it
 * (see data/README.md); a small one without a PDF needs a larger official
 * image, if the resort has one. Prints Markdown; exits 1 with --strict when a
 * small image still has a PDF next to it.
 *
 *   npm run trail-maps
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { formatCsv } from '../src/data/csv';
import { CSV_COLUMNS, rowToResort } from '../src/data/resortList';
import { loadResortList, RESORT_LIST_PATH } from './loadResortList';
import { applyImageSizes, classifyTrailMaps, formatTrailMapReport, mapPool, measureImage, type Measured } from './trailMaps';

const { rows } = loadResortList();
const maps = rows.map(rowToResort).flatMap((r) =>
  r.trailMap?.imageUrl ? [{ id: r.id, url: r.trailMap.imageUrl, pdf: Boolean(r.trailMap.pdfUrl) }] : [],
);

// Several resorts can share one image: download each URL once.
const sideByUrl = new Map<string, number | string>();
await mapPool([...new Set(maps.map((m) => m.url))], 8, async (url) => {
  sideByUrl.set(url, await measureImage(url));
});
const results: Measured[] = maps.map((m) => ({ id: m.id, side: sideByUrl.get(m.url) ?? 'not measured', pdf: m.pdf }));

const changed = applyImageSizes(rows, results);
const newline = readFileSync(RESORT_LIST_PATH, 'utf-8').includes('\r\n') ? '\r\n' : '\n';
writeFileSync(RESORT_LIST_PATH, formatCsv(CSV_COLUMNS, rows, newline));

const report = classifyTrailMaps(results);
console.log(formatTrailMapReport(report, results.length));
console.log(changed.length ? `Updated trail_map_image_px: ${changed.join(', ')}` : 'No image size changed.');
if (process.argv.includes('--strict') && report.dropImage.length) process.exit(1);
