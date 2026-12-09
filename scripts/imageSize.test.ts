import { describe, expect, it } from 'vitest';
import { imageSize } from './imageSize';

// Header bytes of real 3 x 2 px files (made with macOS sips).
const b64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));
const JPEG = b64(
  '/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAA6ADAAQAAAABAAAAAgAAAAD/wAARCAACAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIh',
);
const PNG = b64('iVBORw0KGgoAAAANSUhEUgAAAAMAAAAC');
const GIF = b64('R0lGODdhAwACAA==');

function webp(chunk: string, body: number[]): Uint8Array {
  const head = [...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...`WEBP${chunk}`].map((c) => c.charCodeAt(0)));
  return new Uint8Array([...head, 0, 0, 0, 0, ...body]);
}

describe('imageSize', () => {
  it('reads JPEG, PNG and GIF headers', () => {
    expect(imageSize(JPEG)).toEqual({ width: 3, height: 2 });
    expect(imageSize(PNG)).toEqual({ width: 3, height: 2 });
    expect(imageSize(GIF)).toEqual({ width: 3, height: 2 });
  });

  it('reads the three WebP kinds', () => {
    // VP8X: 24-bit width-1 and height-1 at bytes 24 and 27.
    expect(imageSize(webp('VP8X', [0, 0, 0, 0, 0xff, 0x03, 0, 0x7f, 0x02, 0]))).toEqual({ width: 1024, height: 640 });
    // VP8L: signature 0x2f, then 14-bit width-1 and height-1.
    const bits = 959 | (579 << 14);
    expect(imageSize(webp('VP8L', [0x2f, bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, (bits >> 24) & 0xff])))
      .toEqual({ width: 960, height: 580 });
    // VP8: frame tag, start code, then 16-bit width and height.
    expect(imageSize(webp('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, 0xc0, 0x03, 0x40, 0x02]))).toEqual({ width: 960, height: 576 });
  });

  it('returns null for other or truncated files', () => {
    expect(imageSize(new TextEncoder().encode('<html>blocked</html>'))).toBeNull();
    expect(imageSize(JPEG.subarray(0, 40))).toBeNull();
    expect(imageSize(PNG.subarray(0, 10))).toBeNull();
  });
});
