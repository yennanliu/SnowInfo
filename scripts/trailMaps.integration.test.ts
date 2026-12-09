// @vitest-environment node
// Integration test: measureImage over real HTTP with Node's fetch, against a local server.
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mapPool, measureImage } from './trailMaps';

// 1600 x 1147 JPEG: SOI, a 16-byte APP0, then the start-of-frame with the size.
const JPEG_HEAD = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...Buffer.from('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0,
  0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x7b, 0x06, 0x40, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
]);
const BIG_BODY_BYTES = 50 * 1024 * 1024;

let server: Server;
let base = '';
const seen: { path: string; headers: IncomingHttpHeaders }[] = [];
let bytesSentForBig = 0;

beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push({ path: req.url ?? '', headers: req.headers });
    if (req.url === '/map.jpg') {
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(JPEG_HEAD);
    } else if (req.url === '/huge.jpg') {
      // The header, then 50 MB the client should never have to read.
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': JPEG_HEAD.length + BIG_BODY_BYTES });
      res.write(JPEG_HEAD);
      const block = Buffer.alloc(64 * 1024);
      const pump = () => {
        while (bytesSentForBig < BIG_BODY_BYTES && !res.destroyed) {
          bytesSentForBig += block.length;
          if (!res.write(block)) return void res.once('drain', pump);
        }
        res.end();
      };
      pump();
    } else if (req.url === '/hotlink.jpg' && req.headers.referer) {
      res.writeHead(403).end('Forbidden');
    } else if (req.url === '/page.html') {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Map</title>');
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

const noWait = { sleep: () => Promise.resolve() };

describe('measureImage over HTTP', () => {
  it('reads the size from a JPEG and sends the headers a linking site would', async () => {
    expect(await measureImage(`${base}/map.jpg`, noWait)).toBe(1600);
    const req = seen.find((s) => s.path === '/map.jpg');
    expect(req?.headers.referer).toBe('https://example.com/');
    expect(req?.headers['user-agent']).toMatch(/Mozilla/);
  });

  it('stops downloading a large image after its header', async () => {
    expect(await measureImage(`${base}/huge.jpg`, noWait)).toBe(1600);
    await new Promise((r) => setTimeout(r, 100));
    expect(bytesSentForBig).toBeLessThan(BIG_BODY_BYTES / 2);
  });

  it('reports a site that refuses images linked from elsewhere', async () => {
    expect(await measureImage(`${base}/hotlink.jpg`, noWait)).toBe('HTTP 403');
  });

  it('reports a page that is not an image, and a missing file', async () => {
    expect(await measureImage(`${base}/page.html`, noWait)).toBe('not an image');
    expect(await measureImage(`${base}/gone.jpg`, noWait)).toBe('HTTP 404');
  });

  it('measures many images through the pool, in order', async () => {
    const urls = ['/map.jpg', '/gone.jpg', '/map.jpg', '/page.html'].map((p) => base + p);
    expect(await mapPool(urls, 2, (u) => measureImage(u, noWait))).toEqual([1600, 'HTTP 404', 1600, 'not an image']);
  });
});
