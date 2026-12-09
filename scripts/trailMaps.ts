/**
 * Sorts measured trail map images into what to do about each one.
 * Used by check-trail-maps.ts; pure, so it can be tested without the network.
 */

/** Long side, in pixels, below which a course map's names are hard to read. */
export const MIN_LONG_SIDE = 1200;

export interface Measured {
  id: string;
  /** Long side in pixels, or why it could not be measured. */
  side: number | string;
  pdf: boolean;
}

export interface TrailMapReport {
  /** Small image with an official PDF: drop the image so the page offers the PDF. */
  dropImage: { id: string; side: number }[];
  /** Small image, no PDF: look for a larger official image. */
  findLarger: { id: string; side: number }[];
  failed: { id: string; reason: string }[];
}

export function classifyTrailMaps(results: Measured[], minLongSide = MIN_LONG_SIDE): TrailMapReport {
  const small = results
    .filter((r): r is Measured & { side: number } => typeof r.side === 'number' && r.side < minLongSide)
    .sort((a, b) => a.side - b.side || a.id.localeCompare(b.id));
  return {
    dropImage: small.filter((r) => r.pdf).map(({ id, side }) => ({ id, side })),
    findLarger: small.filter((r) => !r.pdf).map(({ id, side }) => ({ id, side })),
    failed: results
      .filter((r): r is Measured & { side: string } => typeof r.side === 'string')
      .map(({ id, side }) => ({ id, reason: side })),
  };
}

export function formatTrailMapReport(report: TrailMapReport, measured: number, minLongSide = MIN_LONG_SIDE): string {
  const small = report.dropImage.length + report.findLarger.length;
  const out = [`# Trail map images\n\n${measured} measured; long side under ${minLongSide} px: ${small}.\n`];
  const list = (title: string, items: string[]) => {
    if (items.length) out.push(`## ${title}\n\n${items.map((s) => `- ${s}`).join('\n')}\n`);
  };
  list('Small image with a PDF: drop the image', report.dropImage.map((r) => `${r.id}: ${r.side} px`));
  list('Small image, no PDF: look for a larger official one', report.findLarger.map((r) => `${r.id}: ${r.side} px`));
  list('Could not measure', report.failed.map((r) => `${r.id}: ${r.reason}`));
  return out.join('\n');
}

/** Long side of an image, or null when its size is unknown. */
export function longSide(size: { width: number; height: number } | null): number | null {
  return size ? Math.max(size.width, size.height) : null;
}
