// Phone layout checks, run on Android (Pixel 7, Chromium) and iOS (iPhone SE, WebKit: the narrowest
// common screen, 320 px). Desktop skips them.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
});

/** Words split across lines inside the elements matched by `selector` ("Resort|s"). */
async function brokenWords(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((els) =>
    els.flatMap((el) => {
      const text = el.firstChild?.nodeType === 3 ? el.firstChild : [...el.childNodes].find((n) => n.nodeType === 3);
      if (!text?.textContent) return [];
      const out: string[] = [];
      const re = /\S+/g;
      for (let m = re.exec(text.textContent); m; m = re.exec(text.textContent)) {
        const range = document.createRange();
        range.setStart(text, m.index);
        range.setEnd(text, m.index + m[0].length);
        const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
        if (lines.size > 1) out.push(m[0]);
      }
      return out;
    }),
  );
}

/** Controls a finger has to hit that are smaller than `min` px in either direction. */
async function smallTargets(page: Page, scope: string, min: number): Promise<string[]> {
  return page.locator(scope).evaluateAll(
    (roots, min) =>
      roots.flatMap((root) =>
        [...root.querySelectorAll('button, select, summary, input:not([type=checkbox]):not([type=radio]), a.button, a.back-link')]
          .filter((el) => !el.closest('.maplibregl-map, .map-switch'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            // 1 px of slack: a 40 px button often measures 39.6.
            return r.width > 0 && (r.height < min - 1 || r.width < min - 1);
          })
          .map((el) => `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ')[0]} "${(el.textContent ?? '').trim().slice(0, 20)}" ${Math.round(el.getBoundingClientRect().height)}px`),
      ),
    min,
  );
}

async function noSidewaysScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(scroll).toBeLessThanOrEqual(client);
}

test.describe('header on a phone', () => {
  for (const lang of ['en', 'zh-TW']) {
    test(`page tabs keep their words whole (${lang})`, async ({ page, apis }) => {
      void apis;
      await page.addInitScript((l) => localStorage.setItem('snowinfo:lang', l), lang);
      await page.goto('./#/resort/sapporo-teine');
      await expect(page.locator('.site-nav a')).toHaveCount(5);
      expect(await brokenWords(page, '.site-nav a')).toEqual([]);
      await noSidewaysScroll(page);
    });
  }

  test('takes at most two rows: logo and switches, then the page tabs', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    const title = await page.locator('.site-title').boundingBox();
    const controls = await page.locator('.site-header__controls').boundingBox();
    expect(Math.abs(title!.y + title!.height / 2 - (controls!.y + controls!.height / 2))).toBeLessThan(12);
    const header = await page.locator('.site-header').boundingBox();
    expect(header!.height).toBeLessThan(150);
  });
});

test.describe('resort page on a phone', () => {
  test('fits the screen, with fields that do not zoom the page and controls big enough to tap', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    await expect(page.getByRole('heading', { level: 1, name: 'Sapporo Teine Ski Area' })).toBeVisible();
    await expect(page.locator('.winter__months select').first()).toBeVisible();
    await noSidewaysScroll(page);
    // iOS Safari zooms into any field under 16 px when it gets focus.
    const small = await page.locator('select, input:not([type=checkbox]):not([type=radio]), textarea').evaluateAll((els) =>
      els.filter((el) => el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => el.outerHTML.slice(0, 60)),
    );
    expect(small).toEqual([]);
    expect(await smallTargets(page, '.detail', 40)).toEqual([]);
  });

  test('season cards use the full width on a narrow screen', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    const cards = page.locator('.summary .compare');
    await expect(cards.first()).toBeVisible();
    const vw = page.viewportSize()!.width;
    if (vw < 420) {
      const widths = await cards.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
      const row = await page.locator('.summary .compare-row').boundingBox();
      for (const w of widths) expect(w).toBeGreaterThan(row!.width - 2);
    }
  });
});

/** Pairs of map controls that overlap on screen. */
async function overlappingControls(page: Page, scope: string): Promise<string[]> {
  return page.locator(scope).evaluate((root) => {
    const els = [...root.querySelectorAll('.maplibregl-ctrl-group, .maplibregl-ctrl-attrib, .map-switch__group, .map-switch__3d, .trail-map__full, .trail-map__legend')]
      .filter((el) => el.getBoundingClientRect().width > 0);
    const out: string[] = [];
    els.forEach((a, i) => els.slice(i + 1).forEach((b) => {
      const r = a.getBoundingClientRect();
      const s = b.getBoundingClientRect();
      if (r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom) out.push(`${a.className} / ${b.className}`);
    }));
    return out;
  });
}

test.describe('trail map page on a phone', () => {
  test('shows the map in the first screen, with the totals below it', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine/map');
    const map = page.locator('.trail-map .maplibregl-map');
    await expect(map).toBeVisible();
    const vh = page.viewportSize()!.height;
    const box = (await map.boundingBox())!;
    expect(box.y).toBeLessThan(vh * 0.6);
    expect(box.height).toBeGreaterThan(vh * 0.5);
    const stats = (await page.locator('.trail-stats').boundingBox())!;
    expect(stats.y).toBeGreaterThan(box.y + box.height);
    await noSidewaysScroll(page);
  });

  test('fits the route planner and its steps on the screen', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/furano/map');
    await page.getByRole('button', { name: 'Routes' }).click();
    await page.getByLabel('Start', { exact: true }).selectOption({ index: 1 });
    const end = page.getByLabel('End', { exact: true });
    await end.selectOption({ index: (await end.locator('option').count()) - 1 });
    await expect(page.getByRole('list', { name: 'Route steps' }).getByRole('listitem').first()).toBeVisible();
    await noSidewaysScroll(page);
  });

  test('names every difficulty in full', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine/map');
    const key = page.locator('.trail-levels__key li');
    await expect(key.first()).toBeVisible();
    const cut = await key.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
    expect(cut).toEqual([]);
    expect(await key.allTextContents()).toEqual(expect.arrayContaining([expect.stringMatching(/^Beginner \d/)]));
  });

  test('map controls do not cover each other and are big enough to tap', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine/map');
    await expect(page.locator('.trail-map .map-switch__group')).toBeVisible();
    expect(await overlappingControls(page, '.trail-map')).toEqual([]);
    const small = await page.locator('.trail-map').evaluate((root) =>
      [...root.querySelectorAll('.maplibregl-ctrl-group button, .map-switch button, .trail-map__full')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height < 39).length,
    );
    expect(small).toBe(0);
  });

  test('the resort page map keeps its controls apart too', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    const map = page.locator('.detail .map-wrap').first();
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator('.map-switch__group')).toBeVisible();
    expect(await overlappingControls(page, '.detail .map-wrap >> nth=0')).toEqual([]);
  });

  test('full screen works, also on iPhone where Safari has no full-screen API', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine/map');
    const button = page.getByRole('button', { name: 'Full screen' });
    await expect(button).toBeVisible();
    await button.click();
    const vp = page.viewportSize()!;
    await expect.poll(async () => {
      const b = await page.locator('.trail-map .maplibregl-map').boundingBox();
      return b && Math.round(b.width) >= vp.width - 1 && Math.round(b.height) >= vp.height - 1;
    }).toBe(true);
    expect(await overlappingControls(page, '.trail-map')).toEqual([]);
    await page.getByRole('button', { name: 'Exit full screen' }).click();
    await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
    await expect.poll(async () => (await page.locator('.trail-map .maplibregl-map').boundingBox())!.width).toBeLessThan(vp.width);
  });
});
