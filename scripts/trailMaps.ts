/**
 * The parts of check-trail-maps.ts that can be tested without the network:
 * measuring an image from the start of its download, running the downloads a
 * few at a time, writing sizes back to the CSV rows, and the report.
 */
import { TRAIL_MAP_MIN_PX } from '../src/data/resortList';
import { errorDetail, fetchWithRetry, type RetryOptions } from './fetchRetry';
import { imageSize } from './imageSize';

export interface Measured {
  id: string;
  /** Long side in pixels, or why it could not be measured. */
  side: number | string;
  pdf: boolean;
}

interface Small {
  id: string;
  side: number;
}

export interface TrailMapReport {
  /** Small image with an official PDF: drop the image so the page offers the PDF. */
  dropImage: Small[];
  /** Small image, no PDF: look for a larger official image. */
  findLarger: Small[];
  failed: { id: string; reason: string }[];
}

/** Stop reading an image after this much without finding its size. */
export const MAX_HEADER_BYTES = 1 << 20;

/**
 * Reads a response only until its image size is known, then cancels the rest
 * of the download. Returns the long side in pixels, or null for a file that is
 * not an image or hides its size past maxBytes.
 */
export async function readLongSide(res: Response, maxBytes = MAX_HEADER_BYTES): Promise<number | null> {
  const reader = res.body?.getReader();
  if (!reader) return null;
  let bytes = new Uint8Array(0);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) {
        const next = new Uint8Array(bytes.length + value.length);
        next.set(bytes);
        next.set(value, bytes.length);
        bytes = next;
        const size = imageSize(bytes);
        if (size) return Math.max(size.width, size.height);
      }
      if (done || bytes.length >= maxBytes) return null;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Measures one image as a browser on another site would load it. */
export async function measureImage(
  url: string,
  { fetchFn = (u, init) => fetch(u, init), sleep }: Pick<RetryOptions, 'fetchFn' | 'sleep'> = {},
): Promise<number | string> {
  const headers = { 'User-Agent': 'Mozilla/5.0 (SnowInfo data check)', Referer: 'https://example.com/' };
  try {
    const res = await fetchWithRetry(url, {
      fetchFn: (u, init) => fetchFn(u, { ...init, headers }),
      tries: 2,
      timeoutMs: 30_000,
      backoffMs: 3_000,
      ...(sleep && { sleep }),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return `HTTP ${res.status}`;
    }
    return (await readLongSide(res)) ?? 'not an image';
  } catch (e) {
    return errorDetail(e);
  }
}

/** Runs fn over items with at most `limit` running at once; results keep the input order. */
export async function mapPool<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Copies measured sizes into the rows' trail_map_image_px. A row that could
 * not be measured keeps the size it had. Returns the ids whose size changed.
 */
export function applyImageSizes(rows: Record<string, string>[], measured: Measured[]): string[] {
  const byId = new Map(measured.map((m) => [m.id, m.side]));
  const changed: string[] = [];
  for (const row of rows) {
    const side = byId.get(row.id ?? '');
    if (typeof side !== 'number' || row.trail_map_image_px === String(side)) continue;
    row.trail_map_image_px = String(side);
    changed.push(row.id ?? '');
  }
  return changed;
}

export function classifyTrailMaps(results: Measured[]): TrailMapReport {
  const report: TrailMapReport = { dropImage: [], findLarger: [], failed: [] };
  for (const { id, side, pdf } of results) {
    if (typeof side === 'string') report.failed.push({ id, reason: side });
    else if (side < TRAIL_MAP_MIN_PX) (pdf ? report.dropImage : report.findLarger).push({ id, side });
  }
  const bySize = (a: Small, b: Small) => a.side - b.side || a.id.localeCompare(b.id);
  report.dropImage.sort(bySize);
  report.findLarger.sort(bySize);
  return report;
}

export function formatTrailMapReport(report: TrailMapReport, measured: number): string {
  const small = report.dropImage.length + report.findLarger.length;
  const out = [`# Trail map images\n\n${measured} measured; long side under ${TRAIL_MAP_MIN_PX} px: ${small}.\n`];
  const list = (title: string, items: string[]) => {
    if (items.length) out.push(`## ${title}\n\n${items.map((s) => `- ${s}`).join('\n')}\n`);
  };
  list('Small image with a PDF: drop the image', report.dropImage.map((r) => `${r.id}: ${r.side} px`));
  list('Small image, no PDF: look for a larger official one', report.findLarger.map((r) => `${r.id}: ${r.side} px`));
  list('Could not measure', report.failed.map((r) => `${r.id}: ${r.reason}`));
  return out.join('\n');
}
