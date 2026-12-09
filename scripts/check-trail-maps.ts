/**
 * Measures every linked trail map image and lists the ones too small to read.
 * A blurry image with an official PDF should be dropped so the page offers the
 * PDF instead; one without a PDF needs a larger official image, if the resort
 * has one. See data/README.md. Prints Markdown; exits 1 with --strict when a
 * small image still has a PDF next to it.
 *
 *   npm run trail-maps
 */
import { loadResortList } from './loadResortList';
import { imageSize } from './imageSize';
import { classifyTrailMaps, formatTrailMapReport, longSide, type Measured } from './trailMaps';

const { rows } = loadResortList();
const withImage = rows.filter((r) => r.trail_map_image);

async function measure(url: string): Promise<number | string> {
  try {
    // Sent with a foreign referer, as the browser does when the site links it.
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (SnowInfo data check)', Referer: 'https://example.com/' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return `HTTP ${res.status}`;
    return longSide(imageSize(new Uint8Array(await res.arrayBuffer()))) ?? 'not an image';
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const results: Measured[] = [];
for (let i = 0; i < withImage.length; i += 8) {
  const batch = withImage.slice(i, i + 8);
  const sides = await Promise.all(batch.map((r) => measure(r.trail_map_image ?? '')));
  batch.forEach((r, j) => results.push({ id: r.id ?? '', side: sides[j] ?? '', pdf: Boolean(r.trail_map_pdf) }));
}

const report = classifyTrailMaps(results);
console.log(formatTrailMapReport(report, results.length));
if (process.argv.includes('--strict') && report.dropImage.length) process.exit(1);
