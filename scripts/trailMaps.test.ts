import { describe, expect, it, vi } from 'vitest';
import { TRAIL_MAP_MIN_PX } from '../src/data/resortList';
import {
  applyImageSizes, classifyTrailMaps, formatTrailMapReport, mapPool, measureImage, readLongSide,
} from './trailMaps';

// PNG signature and IHDR for a 3000 x 2000 image: the size is in the first 24 bytes.
const PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  0, 0, 0x0b, 0xb8, 0, 0, 0x07, 0xd0,
]);

/** A response that hands out the given chunks one read at a time and records how far it was read. */
function streamed(chunks: Uint8Array[], status = 200) {
  const state = { pulled: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      const next = chunks[state.pulled++];
      if (next) c.enqueue(next);
      else c.close();
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { res: new Response(body, { status }), state };
}

describe('readLongSide', () => {
  it('stops reading and cancels the download once the size is known', async () => {
    const { res, state } = streamed([PNG_HEADER.subarray(0, 10), PNG_HEADER.subarray(10), new Uint8Array(1e6), new Uint8Array(1e6)]);
    expect(await readLongSide(res)).toBe(3000);
    expect(state.pulled).toBeLessThanOrEqual(3);
    expect(state.cancelled).toBe(true);
  });

  it('returns null for a file that is not an image', async () => {
    expect(await readLongSide(new Response('<html>blocked</html>'))).toBeNull();
    expect(await readLongSide(new Response(null))).toBeNull();
  });

  it('gives up after maxBytes without a size', async () => {
    const jpegStart = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]); // an EXIF block of 64 KB
    const { res, state } = streamed([jpegStart, new Uint8Array(40_000), new Uint8Array(40_000), new Uint8Array(40_000)]);
    expect(await readLongSide(res, 50_000)).toBeNull();
    expect(state.pulled).toBeLessThan(4);
    expect(state.cancelled).toBe(true);
  });
});

describe('measureImage', () => {
  const noWait = { sleep: () => Promise.resolve() };

  it('sends a browser user agent and a foreign referer, and returns the long side', async () => {
    const fetchFn = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => streamed([PNG_HEADER]).res);
    expect(await measureImage('https://x.jp/map.png', { fetchFn, ...noWait })).toBe(3000);
    const init = fetchFn.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.headers).toMatchObject({ Referer: 'https://example.com/' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('reports an HTTP error and cancels its body, freeing the connection', async () => {
    const { res, state } = streamed([new Uint8Array(10), new Uint8Array(10)], 403);
    expect(await measureImage('https://x.jp/map.png', { fetchFn: async () => res, ...noWait })).toBe('HTTP 403');
    expect(state.cancelled).toBe(true);
  });

  it('retries once on a network error and reports the cause', async () => {
    const fetchFn = vi.fn(async () => {
      throw Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND', message: 'x.jp' } });
    });
    expect(await measureImage('https://x.jp/map.png', { fetchFn, ...noWait })).toBe('fetch failed (ENOTFOUND: x.jp) (after 2 tries)');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('says so when the file is not an image', async () => {
    expect(await measureImage('https://x.jp/map.png', { fetchFn: async () => new Response('<html>'), ...noWait })).toBe('not an image');
  });
});

describe('mapPool', () => {
  it('keeps the input order and never runs more than the limit at once', async () => {
    let running = 0;
    let most = 0;
    const out = await mapPool([30, 5, 20, 1, 10], 2, async (ms) => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return ms * 2;
    });
    expect(out).toEqual([60, 10, 40, 2, 20]);
    expect(most).toBe(2);
  });

  it('handles an empty list', async () => {
    expect(await mapPool([], 8, async () => 1)).toEqual([]);
  });
});

describe('applyImageSizes', () => {
  it('writes new sizes, keeps the old one when measuring failed, and lists what changed', () => {
    const rows = [
      { id: 'a', trail_map_image_px: '' },
      { id: 'b', trail_map_image_px: '800' },
      { id: 'c', trail_map_image_px: '1600' },
      { id: 'd', trail_map_image_px: '' },
    ];
    const changed = applyImageSizes(rows, [
      { id: 'a', side: 2000, pdf: false },
      { id: 'b', side: 'HTTP 403', pdf: false },
      { id: 'c', side: 1600, pdf: true },
    ]);
    expect(rows.map((r) => r.trail_map_image_px)).toEqual(['2000', '800', '1600', '']);
    expect(changed).toEqual(['a']);
  });
});

describe('classifyTrailMaps', () => {
  const results = [
    { id: 'sapporo-teine', side: 480, pdf: true },
    { id: 'cupid-valley', side: 330, pdf: false },
    { id: 'kiroro-snow-world', side: 1024, pdf: true },
    { id: 'furano', side: 3103, pdf: true },
    { id: 'hakkoda', side: 500, pdf: false },
    { id: 'blocked', side: 'HTTP 403', pdf: true },
  ];

  it('sorts small images by whether a PDF exists, smallest first', () => {
    expect(classifyTrailMaps(results)).toEqual({
      dropImage: [{ id: 'sapporo-teine', side: 480 }, { id: 'kiroro-snow-world', side: 1024 }],
      findLarger: [{ id: 'cupid-valley', side: 330 }, { id: 'hakkoda', side: 500 }],
      failed: [{ id: 'blocked', reason: 'HTTP 403' }],
    });
  });

  it('treats exactly the threshold as sharp enough', () => {
    expect(classifyTrailMaps([{ id: 'edge', side: TRAIL_MAP_MIN_PX, pdf: true }]).dropImage).toEqual([]);
    expect(classifyTrailMaps([{ id: 'edge', side: TRAIL_MAP_MIN_PX - 1, pdf: true }]).dropImage).toHaveLength(1);
  });
});

describe('formatTrailMapReport', () => {
  it('prints each non-empty group as a Markdown list', () => {
    const text = formatTrailMapReport(
      { dropImage: [{ id: 'sapporo-teine', side: 480 }], findLarger: [], failed: [{ id: 'x', reason: 'HTTP 403' }] },
      3,
    );
    expect(text).toContain(`3 measured; long side under ${TRAIL_MAP_MIN_PX} px: 1.`);
    expect(text).toContain('## Small image with a PDF: drop the image\n\n- sapporo-teine: 480 px');
    expect(text).toContain('## Could not measure\n\n- x: HTTP 403');
    expect(text).not.toContain('no PDF');
  });
});
