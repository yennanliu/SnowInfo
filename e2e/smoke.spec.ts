import AxeBuilder from '@axe-core/playwright';
import { expect, mockApis, test } from './fixtures';

test.describe('resort list', () => {
  test('loads every resort with a status, in at most 3 weather requests', async ({ page, apis, consoleErrors }) => {
    await page.goto('./');
    await expect(page.getByText(/^\d+ resorts$/)).toHaveText('126 resorts');
    await expect(page.locator('.card').first().locator('.badge')).toBeVisible();
    await expect(page.locator('.card').first()).toContainText(/Snow ~\d+ cm/);
    expect(apis.openMeteoCalls.length).toBeGreaterThan(0);
    expect(apis.openMeteoCalls.length).toBeLessThanOrEqual(3);
    await expect(page.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('search narrows the list, is saved in the URL and survives a reload', async ({ page, apis }) => {
    void apis;
    await page.goto('./');
    await page.getByRole('searchbox').fill('tomamu');
    await expect(page.getByText('1 resort', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hoshino Resorts TOMAMU']);
    await expect(page).toHaveURL(/#\/\?q=tomamu/);
    await page.reload();
    await expect(page.getByRole('searchbox')).toHaveValue('tomamu');
    await expect(page.getByText('1 resort', { exact: true })).toBeVisible();
  });

  test('status chips filter by status', async ({ page, apis }) => {
    void apis;
    await page.goto('./');
    await page.getByRole('button', { name: 'Off-season', exact: true }).click();
    const badges = page.locator('.card .badge');
    await expect(badges.first()).toBeVisible();
    for (const text of await badges.allTextContents()) expect(text).toContain('Off-season');
  });

  test('switches to Traditional Chinese and remembers it', async ({ page, apis }) => {
    void apis;
    await page.goto('./');
    await page.getByRole('button', { name: '繁中' }).click();
    await expect(page.getByText('共 126 個雪場')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await page.reload();
    await expect(page.getByText('共 126 個雪場')).toBeVisible();
  });

  test('map view draws the resorts', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/?view=map');
    await expect(page.locator('.leaflet-container canvas')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Map' })).toHaveAttribute('aria-pressed', 'true');
    expect(consoleErrors).toEqual([]);
  });

  test('shows a banner and season-based status when weather fails', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T00:30:00Z'));
    await mockApis(page, { weatherFails: true });
    await page.goto('./');
    await expect(page.getByRole('status')).toContainText('season dates only');
    await expect(page.locator('.card .badge').first()).toBeVisible();
  });
});

test.describe('resort detail', () => {
  test('opens from a card and goes back with filters kept', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/?q=furano');
    await page.getByRole('link', { name: 'Furano Ski Area', exact: true }).click();
    await expect(page).toHaveURL(/#\/resort\/furano$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Furano Ski Area');
    await expect(page.getByRole('heading', { name: 'Snow now' })).toBeVisible();
    await expect(page.locator('.detail .leaflet-container')).toBeVisible();
    await page.getByRole('link', { name: '← All resorts' }).click();
    await expect(page.getByRole('searchbox')).toHaveValue('furano');
    expect(consoleErrors).toEqual([]);
  });

  test('unknown resort shows not found', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/does-not-exist');
    await expect(page.getByText('Resort not found.')).toBeVisible();
  });
});

test.describe('accessibility', () => {
  for (const path of ['./', './#/resort/furano']) {
    test(`no serious axe violations on ${path}`, async ({ page, apis }) => {
      void apis;
      await page.goto(path);
      await expect(page.locator('.card, .detail h1').first()).toBeVisible();
      const results = await new AxeBuilder({ page }).exclude('.leaflet-container').analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
    });
  }
});
