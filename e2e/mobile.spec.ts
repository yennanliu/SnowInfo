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
