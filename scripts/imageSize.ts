/**
 * Reads an image's pixel size from its header bytes: PNG, GIF, JPEG and WebP
 * (VP8, VP8L, VP8X). Returns null for anything else or for bytes that end
 * before the size, so a caller reading a stream can wait for more.
 */
export interface ImageSize {
  width: number;
  height: number;
}

export function imageSize(b: Uint8Array): ImageSize | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ascii = (at: number, len: number) => String.fromCharCode(...b.subarray(at, at + len));
  try {
    if (ascii(1, 3) === 'PNG') return { width: v.getUint32(16), height: v.getUint32(20) };
    if (ascii(0, 3) === 'GIF') return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
    if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return webpSize(v, ascii(12, 4));
    if (b[0] === 0xff && b[1] === 0xd8) return jpegSize(v);
  } catch {
    // A read past the end (DataView throws): the size is not in these bytes yet.
  }
  return null;
}

function webpSize(v: DataView, chunk: string): ImageSize | null {
  const u24 = (at: number) => v.getUint16(at, true) | (v.getUint8(at + 2) << 16);
  if (chunk === 'VP8X') return { width: u24(24) + 1, height: u24(27) + 1 };
  if (chunk === 'VP8L') {
    const bits = v.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ') return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
  return null;
}

function jpegSize(v: DataView): ImageSize | null {
  let at = 2;
  for (;;) {
    if (v.getUint8(at) !== 0xff) return null;
    const marker = v.getUint8(at + 1);
    // Start-of-frame markers carry the size; C4, C8 and CC are not frames.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: v.getUint16(at + 7), height: v.getUint16(at + 5) };
    }
    at += 2 + v.getUint16(at + 2);
  }
}
