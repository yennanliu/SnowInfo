import { test as base, expect, type Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';

// 1x1 transparent PNG for map tiles, so tests never hit tile servers.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

/** A flat 256x256 PNG: sea-level terrain for the 3D map (it needs full-size elevation tiles). */
function flatTile(): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(256, 0);
  header.writeUInt32BE(256, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  // Terrarium encodes 0 m as RGB (128, 0, 0).
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: 256 }, () => [128, 0, 0]).flat())]);
  const pixels = Buffer.concat(Array.from({ length: 256 }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const DEM = flatTile();

/** Stand-in for the OpenFreeMap vector style: a plain background, so no vector tiles or fonts load. */
const STYLE = JSON.stringify({ version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e8eef5' } }] });

function forecastFor(lat: number) {
  // Deterministic fake conditions: deeper snow further north.
  const depthM = Math.max(0, (lat - 42) * 0.4);
  return {
    current: { time: '2027-01-10T09:00', temperature_2m: -5 },
    hourly: { time: ['2027-01-10T08:00', '2027-01-10T09:00'], snow_depth: [depthM, depthM] },
    daily: { time: ['2027-01-09', '2027-01-10'], snowfall_sum: [12, 2] },
  };
}

export interface ApiMocks {
  openMeteoCalls: string[];
}

async function mockApis(page: Page, opts: { weatherFails?: boolean } = {}): Promise<ApiMocks> {
  const mocks: ApiMocks = { openMeteoCalls: [] };
  await page.route('https://api.open-meteo.com/**', async (route) => {
    mocks.openMeteoCalls.push(route.request().url());
    if (opts.weatherFails) return route.fulfill({ status: 503, body: 'down' });
    const lats = (new URL(route.request().url()).searchParams.get('latitude') ?? '').split(',').map(Number);
    const body = lats.length === 1 ? forecastFor(lats[0]!) : lats.map(forecastFor);
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
  // Resort pages compare with past seasons; an empty history keeps the tests offline and the page on forecast only.
  await page.route('https://archive-api.open-meteo.com/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ daily: { time: [], snowfall_sum: [], temperature_2m_max: [], temperature_2m_min: [] } }),
    }),
  );
  for (const host of ['https://tiles.opensnowmap.org/**', 'https://cyberjapandata.gsi.go.jp/**']) {
    await page.route(host, (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
  }
  await page.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ contentType: 'application/json', body: STYLE }));
  await page.route('https://elevation-tiles-prod.s3.amazonaws.com/**', (route) => route.fulfill({ contentType: 'image/png', body: DEM }));
  return mocks;
}

export const test = base.extend<{ apis: ApiMocks; consoleErrors: string[] }>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await use(errors);
  },
  apis: async ({ page }, use) => {
    // Pin "today" to mid-season so statuses are stable.
    await page.clock.setFixedTime(new Date('2027-01-10T00:30:00Z'));
    await use(await mockApis(page));
  },
});

export { expect, mockApis };
