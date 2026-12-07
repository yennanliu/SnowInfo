import { test as base, expect, type Page } from '@playwright/test';

// 1x1 transparent PNG for map tiles, so tests never hit tile servers.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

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
  for (const host of ['https://tile.openstreetmap.org/**', 'https://tiles.opensnowmap.org/**', 'https://tile.opentopomap.org/**', 'https://cyberjapandata.gsi.go.jp/**']) {
    await page.route(host, (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
  }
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
