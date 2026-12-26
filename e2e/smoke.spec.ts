import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, mockApis, test } from './fixtures';

test.describe('resort list', () => {
  test('loads every resort with a status, in at most 3 weather requests', async ({ page, apis, consoleErrors }) => {
    await page.goto('./#/resorts');
    await expect(page.getByText(/^\d+ resorts$/)).toHaveText('288 resorts');
    await expect(page.locator('.overview__total')).toHaveText('of 288 resorts');
    await expect(page.locator('.overview__open')).toHaveText(/^\d+$/);
    await expect(page.getByText(/^Weather updated \w{3} \d+, \d\d:\d\d JST$/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Resort list (CSV)' })).toBeVisible();
    await expect(page.locator('.card').first().locator('.badge')).toBeVisible();
    await expect(page.locator('.card').first()).toContainText(/Snow ~\d+ cm/);
    expect(apis.openMeteoCalls.length).toBeGreaterThan(0);
    expect(apis.openMeteoCalls.length).toBeLessThanOrEqual(3);
    await expect(page.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('search narrows the list, is saved in the URL and survives a reload', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await page.getByRole('combobox', { name: 'Search by name or town' }).fill('tomamu');
    await expect(page.getByText('1 resort', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hoshino Resorts TOMAMU']);
    await expect(page).toHaveURL(/#\/resorts\?q=tomamu/);
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Search by name or town' })).toHaveValue('tomamu');
    await expect(page.getByText('1 resort', { exact: true })).toBeVisible();
  });

  test('shows active filters as tokens that can be removed', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts?q=tomamu&fresh=1');
    const tokens = page.getByRole('group', { name: 'Active filters' });
    await expect(tokens).toContainText('“tomamu”');
    await tokens.getByRole('button', { name: 'Remove filter: Fresh snow' }).click();
    await expect(page).toHaveURL(/#\/resorts\?q=tomamu$/);
    await tokens.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByRole('group', { name: 'Active filters' })).toHaveCount(0);
    await expect(page.locator('.list-bar__count')).toHaveText('288 resorts');
  });

  test('filters by level and features, saved in the URL', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await page.getByText('Level & features').click();
    const levels = page.getByRole('group', { name: 'Good for' });
    const firstDay = levels.getByRole('button', { name: /^First day on snow/ });
    const n = Number((await firstDay.locator('.chip__count').textContent()) ?? 'NaN');
    expect(n).toBeGreaterThan(0);
    await firstDay.click();
    await expect(page).toHaveURL(/level=firstTimer/);
    await expect(page.locator('.list-bar__count')).toHaveText(`${n} resorts`);
    const night = page.getByRole('group', { name: 'Features' }).getByRole('button', { name: /^Night skiing/ });
    await night.click();
    await expect(page).toHaveURL(/feat=night/);
    await page.reload();
    await expect(page.getByRole('group', { name: 'Active filters' })).toContainText('Good for First day on snow');
    await expect(page.getByRole('group', { name: 'Active filters' })).toContainText('Night skiing');
  });

  test('the list fits a phone screen without zooming out', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await expect(page.locator('.list-bar__count')).toHaveText('288 resorts');
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
  });

  test('search works in English, Japanese and Traditional Chinese', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    for (const q of ['kamui ski', 'カムイスキー', '神居', 'かむいすきー']) {
      await page.getByRole('combobox', { name: 'Search by name or town' }).fill(q);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Kamui Ski Links']);
    }
    await page.getByRole('combobox', { name: 'Search by name or town' }).fill('定山溪');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Jozankei Mikasa Ski Area']);
  });

  test('search ignores spaces and hyphens and offers names a typo away', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    const box = page.getByRole('combobox', { name: 'Search by name or town' });
    for (const q of ['kamuiski', 'kamui-ski']) {
      await box.fill(q);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Kamui Ski Links']);
    }
    await box.fill('定山溪');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Jozankei Mikasa Ski Area']);
    await box.fill('kamuu ski links');
    await expect(page.getByText('No resorts match these filters.')).toBeVisible();
    await page.locator('.empty__near').getByRole('link', { name: 'Kamui Ski Links' }).click();
    await expect(page).toHaveURL(/#\/resort\/kamui-ski-links$/);
  });

  test('filters by city or town', async ({ page, apis, isMobile }) => {
    void apis;
    await page.goto('./#/resorts');
    if (isMobile) await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.getByLabel('City / town').selectOption('Asahikawa City');
    await expect(page).toHaveURL(/town=Asahikawa(\+|%20)City/);
    await expect(page.locator('.list-bar__count')).toHaveText('3 resorts');
    await expect(page.locator('.overview__total')).toHaveText('of 3 resorts');
    if (isMobile) await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
  });

  test('status chips filter by status', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await page.getByRole('button', { name: /^Off-season ?\(\d+\)$/ }).click();
    const badges = page.locator('.card .badge');
    await expect(badges.first()).toBeVisible();
    for (const text of await badges.allTextContents()) expect(text).toContain('Off-season');
  });

  test('switches to Traditional Chinese and remembers it', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await page.getByRole('button', { name: '繁中' }).click();
    await expect(page.locator('.list-bar__count')).toHaveText('共 288 個雪場');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await page.reload();
    await expect(page.locator('.list-bar__count')).toHaveText('共 288 個雪場');
  });

  test('map view draws the resorts', async ({ page, apis, consoleErrors, isMobile }) => {
    void apis;
    if (isMobile) {
      // Narrow screens: the map sits behind the List/Map toggle.
      await page.goto('./#/?view=map');
      await expect(page.getByRole('button', { name: 'Map' })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.card')).toHaveCount(0);
    } else {
      // Wide screens: the Japan map sits beside the list.
      await page.goto('./#/resorts');
      await expect(page.locator('.split__map .maplibregl-map')).toBeVisible();
      await expect(page.locator('.card').first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Map' })).toHaveCount(0);
    }
    // One flag per resort, coloured by status, with a legend for the colours.
    await expect(page.locator('.flag-marker')).toHaveCount(288);
    await expect(page.getByRole('list', { name: 'Flag colours' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('switches to dark mode and remembers it', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    await page.getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Match system' }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
  });

  test('shows a banner and season-based status when weather fails', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T00:30:00Z'));
    await mockApis(page, { weatherFails: true });
    await page.goto('./#/resorts');
    await expect(page.getByRole('status')).toContainText('season dates only');
    await expect(page.locator('.card .badge').first()).toBeVisible();
  });
});

test.describe('landing page', () => {
  test('shows live numbers and leads into the filtered list', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Japan’s ski resorts, with live snow');
    await expect(page.locator('.stat', { hasText: 'Ski areas' }).locator('.stat__value')).toHaveText('288');
    await expect(page.locator('.landing .flag-marker').first()).toBeAttached();
    await page.getByRole('link', { name: 'See what’s open' }).click();
    await expect(page).toHaveURL(/#\/resorts\?status=open$/);
    await expect(page.getByRole('button', { name: /^Open ?\(\d+\)$/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('link', { name: 'Home' }).click();
    await page.getByRole('combobox', { name: 'Find a resort' }).fill('kamui ski');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Kamui Ski Links']);
    expect(consoleErrors).toEqual([]);
  });

  test('suggests resorts while typing and opens one from the keyboard', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./');
    await page.keyboard.press('/');
    const box = page.getByRole('combobox', { name: 'Find a resort' });
    await expect(box).toBeFocused();
    await box.fill('tomamu');
    const options = page.getByRole('listbox', { name: 'Matching resorts' }).getByRole('option');
    await expect(options.first()).toContainText('Hoshino Resorts TOMAMU');
    await box.press('ArrowDown');
    await expect(options.first()).toHaveAttribute('aria-selected', 'true');
    await box.press('Enter');
    await expect(page).toHaveURL(/#\/resort\/hoshino-resorts-tomamu$/);
    expect(consoleErrors).toEqual([]);
  });

  test('shows when each kind of data was last updated', async ({ page, apis }) => {
    void apis;
    await page.goto('./');
    const updated = page.locator('.site-updated').getByRole('region', { name: 'Data updated' });
    await expect(updated.locator('dt', { hasText: 'Snow & weather' }).locator('+ dd')).toHaveText(/^\w{3} \d+, \d\d:\d\d JST · .+ · refreshed every 3 hours$/);
    await expect(updated.locator('dt', { hasText: 'Resort info' }).locator('+ dd')).toHaveText(/^\w{3} \d+, 20\d\d$/);
  });

  test('old list links still open the filtered list', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/?q=tomamu');
    await expect(page).toHaveURL(/#\/resorts\?q=tomamu$/);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hoshino Resorts TOMAMU']);
  });
});

test.describe('resort detail', () => {
  test('a shared resort link previews the resort and opens its page', async ({ page, request, apis }) => {
    void apis;
    const html = await (await request.get('./resort/furano/')).text();
    expect(html).toMatch(/<meta property="og:title" content="Furano[^"]*— SnowInfo"/);
    await page.goto('./resort/furano/');
    await expect(page).toHaveURL(/#\/resort\/furano$/);
    await expect(page.locator('.detail h1')).toBeVisible();
  });

  test('picking a course highlights it on the map', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    await page.locator('.fold--courses summary').click();
    const pick = page.locator('.course-pick').first();
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.map-showing')).toBeVisible();
    await page.getByRole('button', { name: 'Show all runs' }).click();
    await expect(page.locator('.map-showing')).toHaveCount(0);
  });

  test('opens from a card and goes back with filters kept', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/?q=furano');
    await page.getByRole('link', { name: 'Furano Ski Area', exact: true }).click();
    await expect(page).toHaveURL(/#\/resort\/furano$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Furano Ski Area');
    await expect(page.getByRole('heading', { name: 'Snow now' })).toBeVisible();
    await expect(page.getByRole('meter', { name: 'Depth vs. needed to open' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Daily snowfall' })).toBeVisible();
    await expect(page.locator('.detail .maplibregl-map')).toBeVisible();
    await page.getByRole('link', { name: '← All resorts' }).click();
    await expect(page.getByRole('combobox', { name: 'Search by name or town' })).toHaveValue('furano');
    expect(consoleErrors).toEqual([]);
  });

  test('shows courses, ticket prices and how to get there from the official site', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/furano');
    await expect(page.getByRole('heading', { name: 'Lift tickets' })).toBeVisible();
    await expect(page.getByRole('row', { name: /1-day pass/ })).toContainText('¥9,000');
    await expect(page.getByRole('link', { name: /Official ticket page/ })).toHaveAttribute('href', /^https:/);
    await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
    const courses = page.locator('.fold--courses');
    await expect(courses.locator('.fold__facts')).toContainText(/\d+ courses/);
    await expect(courses.getByRole('table')).toBeHidden();
    await courses.locator('summary').click();
    await courses.getByRole('button', { name: /Show all \d+ courses/ }).click();
    await page.reload();
    await expect(page.locator('.fold--courses').getByRole('table')).toBeVisible();
    const bus = page.locator('.fold--bus');
    await expect(bus.getByRole('heading', { name: 'Buses' })).toBeVisible();
    await expect(bus.locator('.fold__facts')).toContainText(/\d+ routes?/);
    await bus.locator('summary').click();
    await expect(bus.getByRole('table')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Getting there' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Directions in Google Maps/ })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('sums up the season and compares November to March with past seasons', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/furano');
    const summary = page.locator('.summary');
    await expect(summary.getByRole('heading', { name: 'Season at a glance' })).toBeVisible();
    await expect(summary.locator('.summary__lead')).toHaveText('The season is under way; planned to close on May 5. The model’s snow has been 30 cm deep or more since Dec 15. Snowfall so far is 100% of the same date in the last 3 seasons: about usual.');
    await expect(summary).toContainText('2025-26: Dec 15 · 2024-25: Dec 15 · 2023-24: Dec 15');
    const winter = page.locator('.winter');
    await expect(winter.getByRole('img', { name: 'Snowfall since November 1, in cm, Nov–Mar' })).toBeVisible();
    await winter.getByRole('button', { name: 'Snow depth' }).click();
    await winter.getByRole('checkbox', { name: '2023-24' }).uncheck();
    await winter.getByRole('combobox', { name: 'From' }).selectOption({ label: 'Dec' });
    const chart = winter.getByRole('img', { name: 'Snow depth (model), in cm, Dec–Mar' });
    await chart.hover({ position: { x: 60, y: 80 } });
    await expect(winter.locator('.chart__readout')).toContainText('2025-26');
    await expect(winter.locator('.chart__readout')).not.toContainText('2023-24');
    expect(consoleErrors).toEqual([]);
  });

  test('a resort without details still offers directions', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/mount-racey');
    await expect(page.getByRole('link', { name: /Directions in Google Maps/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lift tickets' })).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('lists the ski areas of a resort made of several, by zone', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/shiga-kogen');
    const areas = page.locator('.fold--areas');
    await expect(areas.getByRole('heading', { name: 'Ski areas' })).toBeVisible();
    await expect(areas.locator('.fold__facts')).toHaveText(/^18 areas · 4 zones · \d+ lifts · 1,330–2,307 m$/);
    await areas.locator('summary').click();
    const giant = areas.getByRole('row', { name: /Giant/ });
    await expect(giant.getByRole('link', { name: 'Giant' })).toHaveAttribute('href', /^https:\/\/www\.shigakogen-ski\.or\.jp\//);
    await expect(giant.getByRole('link', { name: /Map/ })).toHaveAttribute('href', /\.svg$/);
    expect(consoleErrors).toEqual([]);
  });

  test('shows how to contact the resort, from its official site', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    const contact = page.locator('.panel', { has: page.getByRole('heading', { name: 'Contact the resort' }) });
    await expect(contact.getByRole('link', { name: /Phone 011-682-6000/ })).toHaveAttribute('href', 'tel:+81116826000');
    await expect(contact.getByRole('link', { name: 'sapporo-teine.com' })).toHaveAttribute('href', 'https://sapporo-teine.com/snow/');
  });

  test('plans a route on a Hokkaido resort: lift stations in, steps and a drawn route out', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/furano/map');
    await page.getByRole('button', { name: 'Routes' }).click();
    await expect(page.getByText('Choose a start and an end')).toBeVisible();
    // 3D terrain comes on with the planner.
    await expect(page.locator('.map-switch__3d')).toHaveAttribute('aria-pressed', 'true');
    const start = page.getByLabel('Start', { exact: true });
    const end = page.getByLabel('End', { exact: true });
    // The lowest station to the highest: the list is sorted by height.
    await start.selectOption({ index: 1 });
    await end.selectOption({ index: (await end.locator('option').count()) - 1 });
    const steps = page.getByRole('list', { name: 'Route steps' }).getByRole('listitem');
    await expect(steps.first()).toContainText('Take ');
    await expect(page.locator('.route-result__summary')).toContainText(/About \d+ min · .* · Lifts: \d+/);
    await expect(page.locator('.route-stop').first()).toBeVisible();
    // And back down on beginner runs, or a note that there is no such route.
    await page.getByRole('button', { name: 'Swap start and end' }).click();
    await page.getByRole('button', { name: 'Beginner runs only' }).click();
    await expect(steps.first()).toBeVisible();
    await expect(page.locator('.trail-page .maplibregl-canvas')).toBeVisible();
    // A recommended route replaces the planned one, and is drawn the same way.
    const picks = page.getByRole('region', { name: 'Recommended routes' }).getByRole('button');
    await expect(picks.first()).toContainText(/\d+ min · Lifts: \d+/);
    await picks.first().click();
    await expect(picks.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(steps.first()).toBeVisible();
    await expect(page.locator('.route-stop').first()).toBeVisible();
    await page.getByRole('button', { name: 'Runs and lifts' }).click();
    await expect(page.getByRole('searchbox', { name: 'Find a run' })).toBeVisible();
    await expect(page.locator('.route-stop')).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('finds resorts with a route planner from the list: strip, filter and badge', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resorts');
    const strip = page.getByRole('region', { name: 'Plan a route on the 3D map' });
    await expect(strip.getByRole('link').first()).toContainText('recommended routes');
    await strip.getByRole('button', { name: /^All \d+ resorts with a route planner$/ }).click();
    await expect(page).toHaveURL(/routes=1/);
    await expect(strip).toHaveCount(0);
    await expect(page.locator('.list-bar__count')).toHaveText('28 resorts');
    const badge = page.locator('.card').first().getByRole('link', { name: /Route planner/ });
    await badge.click();
    await expect(page).toHaveURL(/#\/resort\/[^/]+\/map$/);
    await expect(page.getByRole('button', { name: 'Routes' })).toBeVisible();
  });

  test('has no Routes tab where there is no ski graph', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine/map');
    await expect(page.getByRole('searchbox', { name: 'Find a run' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Routes' })).toHaveCount(0);
  });

  test('opens the full trail map with named runs, totals and a run list', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/sapporo-teine');
    await page.getByRole('link', { name: /Open the full trail map/ }).click();
    await expect(page).toHaveURL(/#\/resort\/sapporo-teine\/map$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/trail map$/);
    await expect(page.locator('.trail-stats')).toContainText('Named runs');
    await expect(page.locator('.trail-page .maplibregl-canvas')).toBeVisible();
    const run = page.locator('.trail-run').first();
    await run.click();
    await expect(run).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.trail-map__showing')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Find a run' }).fill('zzzz');
    await expect(page.getByText('No run matches.')).toBeVisible();
    await page.getByRole('link', { name: /^← / }).click();
    await expect(page).toHaveURL(/#\/resort\/sapporo-teine$/);
    expect(consoleErrors).toEqual([]);
  });

  test('draws OpenStreetMap runs and lifts with a legend', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/kamui-ski-links');
    await expect(page.getByRole('list', { name: 'Runs and lifts on the map' })).toContainText('Beginner');
    await expect(page.locator('.detail .maplibregl-canvas')).toBeVisible();
    await expect(page.getByText(/^Runs and lifts © OpenStreetMap contributors/)).toBeVisible();
  });

  test('switches base maps and tilts into 3D terrain', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resort/kamui-ski-links');
    const map = page.locator('.detail .map-wrap').last();
    await expect(map.getByRole('button', { name: 'Standard', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await map.getByRole('button', { name: 'Aerial photo' }).click();
    await expect(map.getByRole('button', { name: 'Aerial photo' })).toHaveAttribute('aria-pressed', 'true');
    await map.getByRole('button', { name: 'Terrain' }).click();
    await map.getByRole('button', { name: '3D' }).click();
    await expect(map.getByRole('button', { name: '3D' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.detail .flag-marker')).toHaveCount(1);
    expect(consoleErrors).toEqual([]);
  });

  test('unknown resort shows not found', async ({ page, apis }) => {
    void apis;
    await page.goto('./#/resort/does-not-exist');
    await expect(page.getByText('Resort not found.')).toBeVisible();
  });
});

test.describe('Trip plans page', () => {
  test('lists the plans and opens one as its own page', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./');
    await page.getByRole('navigation', { name: 'SnowInfo' }).getByRole('link', { name: 'Trip plans' }).click();
    await expect(page).toHaveURL(/#\/plans$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip plans');
    const cards = page.locator('.plan');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(2);
    await expect(cards.first().getByText(/^v\d+$/)).toBeVisible();
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
    await page.getByRole('link', { name: 'Sapporo Teine: 5 days of skiing' }).click();
    await expect(page).toHaveURL(/\/plans\/sapporo-teine-2027-01-28\/index\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Teine');
    await expect(page.locator('#hotels table.sortable thead th button').first()).toBeVisible();
    await page.getByRole('link', { name: '← 行程列表' }).click();
    await expect(page).toHaveURL(/#\/plans$/);
    expect(consoleErrors).toEqual([]);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`no serious axe violations on the trip plans page (${colorScheme})`, async ({ page, apis }) => {
      void apis;
      await page.emulateMedia({ colorScheme });
      await page.goto('./#/plans');
      await expect(page.locator('.plan').first()).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test.describe('AI planner page', () => {
  test('explains the skill, runs the live demo and offers the download', async ({ page, request, apis, consoleErrors }) => {
    void apis;
    await page.goto('./');
    await page.getByRole('link', { name: 'See the AI planner' }).click();
    await expect(page).toHaveURL(/#\/ai$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan your ski trip with an AI assistant');
    const table = page.locator('.demo__table');
    await expect(table.locator('tbody tr').first()).toBeVisible();
    await page.getByRole('group', { name: 'Features' }).getByRole('button', { name: 'Night skiing' }).click();
    await expect(page.getByText(/--feature night --sort cost/)).toBeVisible();
    await table.getByRole('button', { name: 'Audit' }).first().click();
    await expect(page.getByText(/How sure is the data for .+: \d+\/100/)).toBeVisible();
    await page.getByRole('tab', { name: 'Codex CLI' }).click();
    await expect(page.getByText('cp -r .agents/skills/snowinfo-trip-planner ~/.agents/skills/')).toBeVisible();
    const zip = await request.get('./snowinfo-trip-planner.zip');
    expect(zip.status()).toBe(200);
    expect((await zip.body()).subarray(0, 4).toString('hex')).toBe('504b0304');
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
    expect(consoleErrors).toEqual([]);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`no serious axe violations on the AI page with the demo and an audit open (${colorScheme})`, async ({ page, apis }) => {
      void apis;
      await page.emulateMedia({ colorScheme });
      await page.goto('./#/ai');
      await page.locator('.demo__table').getByRole('button', { name: 'Audit' }).first().click();
      await expect(page.locator('.audit-list')).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test('shows the weather at the base and summit from the saved snapshot', async ({ page, apis, consoleErrors }) => {
  void apis;
  await page.route('**/data/conditions.json', async (route) => {
    const snap = (await (await route.fetch()).json()) as { fetchedAt: string; conditions: Record<string, Record<string, unknown>> };
    snap.fetchedAt = '2027-01-10T00:00:00Z';
    const level = (elevationM: number, snowDepthCm: number, tempC: number) => ({ elevationM, snowDepthCm, snowfall7dCm: 20, forecast3dCm: 5, tempC });
    snap.conditions.furano = { ...snap.conditions.furano, base: level(235, 40, -4), summit: level(1074, 110, -12) };
    // The app uses a snapshot only when it covers every resort: fill any the saved file doesn't have yet.
    const resorts = JSON.parse(readFileSync('public/data/resorts.json', 'utf-8')) as { id: string }[];
    for (const { id } of resorts) snap.conditions[id] ??= { ...snap.conditions.furano, base: undefined, summit: undefined };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(snap) });
  });
  await page.goto('./#/resort/furano');
  const table = page.getByRole('table', { name: 'Base and summit' });
  await expect(table.getByRole('columnheader')).toHaveText(['Base 235 m', 'Summit 1,074 m']);
  await expect(table.getByRole('row', { name: /Snow depth/ })).toContainText('110 cm');
  // The snapshot was used: no live fetch of every resort's snow depth.
  expect(apis.openMeteoCalls.filter((u) => u.includes('hourly=snow_depth'))).toEqual([]);
  const results = await new AxeBuilder({ page }).include('.levels').analyze();
  expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test.describe('compare page', () => {
  test('picks resorts from the list, compares them and keeps the link', async ({ page, apis, consoleErrors }) => {
    void apis;
    await page.goto('./#/resorts?q=furano');
    await page.getByRole('button', { name: /Compare: Furano Ski Area/ }).click();
    await page.goto('./#/resort/sapporo-teine');
    await page.getByRole('button', { name: /Compare: Sapporo Teine/ }).click();
    await page.getByRole('link', { name: 'Compare 2 resorts →' }).click();
    await expect(page).toHaveURL(/#\/compare\?ids=furano,sapporo-teine$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compare resorts');
    const table = page.locator('.compare__table');
    await expect(table.getByRole('columnheader')).toHaveCount(2);
    await expect(table.getByRole('row', { name: /Adult day pass/ })).toContainText('¥');
    await page.reload();
    await expect(table.getByRole('columnheader')).toHaveCount(2);
    await table.getByRole('button', { name: 'Remove: Furano Ski Area' }).click();
    await expect(page).toHaveURL(/#\/compare\?ids=sapporo-teine$/);
    // A link naming a resort that doesn't exist drops it.
    await page.goto('./#/compare?ids=furano,no-such-resort');
    await expect(page).toHaveURL(/#\/compare\?ids=furano$/);
    await expect(table.getByRole('columnheader')).toHaveCount(1);
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
    expect(consoleErrors).toEqual([]);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`no serious axe violations on the compare page (${colorScheme})`, async ({ page, apis }) => {
      void apis;
      await page.emulateMedia({ colorScheme });
      await page.goto('./#/compare?ids=furano,sapporo-teine,kiroro');
      await expect(page.locator('.compare__table')).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test.describe('accessibility', () => {
  for (const [path, colorScheme] of [
    ['./', 'light'], ['./#/resorts', 'light'], ['./#/resort/furano', 'light'],
    ['./', 'dark'], ['./#/resorts', 'dark'], ['./#/resort/furano', 'dark'],
    ['./#/resort/sapporo-teine/map', 'light'], ['./#/resort/sapporo-teine/map', 'dark'],
  ] as const) {
    test(`no serious axe violations on ${path} (${colorScheme})`, async ({ page, apis }) => {
      void apis;
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator('.card, .detail h1, .hero h1, .trail-page h1').first()).toBeVisible();
      const results = await new AxeBuilder({ page }).exclude('.maplibregl-map').analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test.describe('weather warnings and closures', () => {
  const blizzard = {
    kind: 'blizzard', level: 'warning', source: 'jma', since: '2027-01-10T09:00:00+09:00',
    sourceUrl: 'https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=0122900&lang=ja',
  };
  const mockAlerts = async (page: import('@playwright/test').Page) => {
    await page.route('**/data/alerts.json', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ fetchedAt: '2027-01-10T00:00:00Z', source: 'jma', alerts: { furano: [blizzard] } }) }));
    await page.route('**/data/closures.json', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ resortId: 'furano', kind: 'partly_closed', from: '2027-01-10', sourceUrl: 'https://www.princehotels.co.jp/ski/furano/', note: { en: 'Ropeway stopped by wind', zhTW: '強風，纜車停駛' } }]) }));
  };

  test('flags the resort in the list, filters to it and explains on its page', async ({ page, apis, consoleErrors }) => {
    void apis;
    await mockAlerts(page);
    await page.goto('./#/resorts');
    await expect(page.getByText('1 resort has a weather warning or closure now.')).toBeVisible();
    await page.getByRole('button', { name: 'Show only these' }).click();
    await expect(page).toHaveURL(/alerts=1/);
    await expect(page.getByText(/^1 resort$/)).toBeVisible();
    const card = page.locator('.card');
    await expect(card).toContainText('Blizzard warning');
    await expect(card).toContainText('+1 more');
    await card.getByRole('link').first().click();
    const panel = page.getByRole('alert', { name: 'Weather warnings and closures' });
    await expect(panel).toContainText('Blizzard warning');
    await expect(panel).toContainText('Ropeway stopped by wind');
    await expect(panel.getByRole('link', { name: /Japan Meteorological Agency/ })).toHaveAttribute('href', blizzard.sourceUrl);
    expect(consoleErrors).toEqual([]);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`no serious axe violations on alerts (${colorScheme})`, async ({ page, apis }) => {
      void apis;
      await mockAlerts(page);
      await page.emulateMedia({ colorScheme });
      await page.goto('./#/resorts?alerts=1');
      await expect(page.locator('.alert-strip')).toBeVisible();
      const list = await new AxeBuilder({ page }).include('.banner--alert').include('.card--alert').analyze();
      expect(list.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
      await page.goto('./#/resort/furano');
      await expect(page.locator('.alert-panel')).toBeVisible();
      const detail = await new AxeBuilder({ page }).include('.alert-panel').analyze();
      expect(detail.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    });
  }
});
