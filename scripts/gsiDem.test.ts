// @vitest-environment node
import { deflateSync } from 'node:zlib';
import { heightOfRgb, loadHeights, pixelOf } from './gsiDem';
import { decodePng } from './png';

/** A PNG of one colour per pixel, each row using the given filter type. */
function png(width: number, height: number, pixel: (x: number, y: number) => number[], filter = 0, alpha = false): Uint8Array {
  const channels = alpha ? 4 : 3;
  const rows: number[] = [];
  let prev = new Array<number>(width * channels).fill(0);
  for (let y = 0; y < height; y++) {
    const row = Array.from({ length: width }, (_, x) => pixel(x, y)).flat();
    rows.push(filter, ...row.map((v, i) => {
      const a = i >= channels ? row[i - channels]! : 0;
      return (v - (filter === 1 ? a : filter === 2 ? prev[i]! : filter === 3 ? (a + prev[i]!) >> 1 : 0)) & 255;
    }));
    prev = row;
  }
  const chunk = (type: string, body: number[] | Uint8Array) => {
    const out = new Uint8Array(12 + body.length);
    new DataView(out.buffer).setUint32(0, body.length);
    out.set([...type].map((c) => c.charCodeAt(0)), 4);
    out.set(body, 8);
    return out; // the checksum is left at zero: the reader does not check it
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, alpha ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Uint8Array.from(rows))), chunk('IEND', [])]);
}

describe('decodePng', () => {
  const colour = (x: number, y: number) => [x * 40, y * 60, (x + y) * 7];

  it.each([0, 1, 2, 3])('reads RGB rows with filter %i', (filter) => {
    const img = decodePng(png(4, 3, colour, filter));
    expect(img).toMatchObject({ width: 4, height: 3, channels: 3 });
    expect([...img.data.subarray(3 * (1 * 4 + 2), 3 * (1 * 4 + 2) + 3)]).toEqual(colour(2, 1));
  });

  it('reads RGBA', () => {
    const img = decodePng(png(2, 2, (x, y) => [x, y, 9, 255], 0, true));
    expect([...img.data.subarray(4 * 3, 4 * 3 + 4)]).toEqual([1, 1, 9, 255]);
  });

  it('refuses what is not a PNG', () => {
    expect(() => decodePng(Uint8Array.from([1, 2, 3]))).toThrow('Not a PNG');
  });
});

describe('heightOfRgb', () => {
  it('reads metres to the centimetre, below sea level, and no data', () => {
    expect(heightOfRgb(0, 0, 0)).toBe(0);
    expect(heightOfRgb(1, 134, 160)).toBe(1000); // 100000
    expect(heightOfRgb(255, 255, 156)).toBe(-1);
    expect(heightOfRgb(128, 0, 0)).toBeNull();
  });
});

describe('pixelOf', () => {
  it('finds the tile and pixel of a point', () => {
    expect(pixelOf(43.336, 142.36)).toMatchObject({ x: 14670, y: 5999 });
    expect(pixelOf(0, 0, 1)).toEqual({ x: 1, y: 1, px: 0, py: 0 });
  });
});

describe('loadHeights', () => {
  it('fetches each tile once and reads the height under a point', async () => {
    const here = pixelOf(43.336, 142.36);
    const tile = png(256, 256, (x, y) => (x === here.px && y === here.py ? [1, 134, 160] : [0, 0, 100]));
    const fetchTile = vi.fn(async () => tile);
    const height = await loadHeights([[43.336, 142.36], [43.3361, 142.3601]], fetchTile);
    expect(fetchTile).toHaveBeenCalledTimes(1);
    expect(fetchTile).toHaveBeenCalledWith('https://cyberjapandata.gsi.go.jp/xyz/dem_png/14/14670/5999.png');
    expect(height([43.336, 142.36])).toBe(1000);
    expect(height([43.34, 142.36])).toBe(1);
    expect(height([44, 143])).toBeNull(); // a tile that was not asked for
  });

  it('gives no height where there is no tile', async () => {
    const height = await loadHeights([[43.336, 142.36]], async () => null);
    expect(height([43.336, 142.36])).toBeNull();
  });
});
