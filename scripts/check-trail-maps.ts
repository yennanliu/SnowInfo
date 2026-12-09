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

/** Long side, in pixels, below which a course map's names are hard to read. */
const MIN_LONG_SIDE = 1200;

const { rows } = loadResortList();
const withImage = rows.filter((r) => r.trail_map_image);

async function measure(url: string): Promise<string | number> {
  try {
    // Sent with a foreign referer, as the browser does when the site links it.
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (SnowInfo data check)', Referer: 'https://example.com/' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return `HTTP ${res.status}`;
    const size = imageSize(new Uint8Array(await res.arrayBuffer()));
    return size ? Math.max(size.width, size.height) : 'not an image';
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const results: { id: string; side: string | number; pdf: boolean }[] = [];
for (let i = 0; i < withImage.length; i += 8) {
  const batch = withImage.slice(i, i + 8);
  const sides = await Promise.all(batch.map((r) => measure(r.trail_map_image ?? '')));
  batch.forEach((r, j) => results.push({ id: r.id ?? '', side: sides[j] ?? '', pdf: Boolean(r.trail_map_pdf) }));
}

const failed = results.filter((r) => typeof r.side === 'string');
const small = results
  .filter((r): r is typeof r & { side: number } => typeof r.side === 'number' && r.side < MIN_LONG_SIDE)
  .sort((a, b) => a.side - b.side);
const withPdf = small.filter((r) => r.pdf);

console.log(`# Trail map images\n\n${results.length} measured; long side under ${MIN_LONG_SIDE} px: ${small.length}.\n`);
if (withPdf.length) {
  console.log('## Small image with a PDF: drop the image\n');
  for (const r of withPdf) console.log(`- ${r.id}: ${r.side} px`);
  console.log('');
}
if (small.length > withPdf.length) {
  console.log('## Small image, no PDF: look for a larger official one\n');
  for (const r of small.filter((x) => !x.pdf)) console.log(`- ${r.id}: ${r.side} px`);
  console.log('');
}
if (failed.length) {
  console.log('## Could not measure\n');
  for (const r of failed) console.log(`- ${r.id}: ${r.side}`);
}
if (process.argv.includes('--strict') && withPdf.length) process.exit(1);
