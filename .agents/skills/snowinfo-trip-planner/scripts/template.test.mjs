// @vitest-environment jsdom
// Checks the HTML trip-plan template. Run by the repository's `npm test` (Vitest, jsdom).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest runs from the repository root (jsdom gives import.meta.url no file: scheme).
const html = readFileSync(resolve('.agents/skills/snowinfo-trip-planner/templates/trip-plan.html'), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');
const T = { sortBy: 'Sort by', openAll: 'Open all', closeAll: 'Close all' };
const run = (code) => new Function('t', code)(T);
const css = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');

describe('trip-plan template', () => {
  it('links every menu item to a section that exists', () => {
    const targets = [...doc.querySelectorAll('nav.toc a')].map((a) => a.getAttribute('href'));
    expect(targets.length).toBeGreaterThan(5);
    for (const t of targets) expect(doc.querySelector(t), t).not.toBeNull();
  });

  it('is one self-contained file: no external scripts, styles or fonts', () => {
    expect(doc.querySelectorAll('script[src], link[rel="stylesheet"]')).toHaveLength(0);
    expect(css).not.toMatch(/@import|url\(\s*['"]?https?:/);
  });

  it('switches light and dark with a button, and prints light', () => {
    expect(doc.getElementById('theme')).not.toBeNull();
    expect(html).toContain("localStorage.getItem('plan-theme')");
    // Dark colours only apply on screen, so print and PDF stay light.
    const darkRules = css.match(/:root\.dark[^{]*\{/g) ?? [];
    expect(darkRules.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/@media \(prefers-color-scheme: dark\)/);
    expect(css).toMatch(/@media print/);
    expect(css).toMatch(/@page \{ size: A4/);
  });

  it('gives every checklist box its own id', () => {
    const ids = [...doc.querySelectorAll('.todo input')].map((b) => b.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('marks what to fill in as {{...}}, with every brace pair closed', () => {
    expect(html).toContain('{{');
    expect(html.split('{{').length).toBe(html.split('}}').length);
  });

  it('makes the hotel table sortable and links a booking site per hotel', () => {
    const table = doc.querySelector('#hotels table.sortable');
    expect(table).not.toBeNull();
    expect(table.tHead.querySelectorAll('th[data-sort]').length).toBeGreaterThan(3);
    expect(table.tBodies[0].rows.length).toBeGreaterThan(0);
    expect(table.querySelector('.book a[href*="booking.com"], .book a[href*="agoda.com"]')).not.toBeNull();
  });

  it('sorts by number, low end of a range, data-v, and puts unknowns last', () => {
    const code = html.slice(html.indexOf('// Sortable tables'), html.indexOf('// Print with'));
    document.body.innerHTML = `<table class="sortable"><thead><tr>
      <th data-sort="text">Hotel</th><th data-sort="num">Price</th><th data-sort="num">Walk</th></tr></thead><tbody>
      <tr><td>B</td><td>¥26,600–40,000</td><td data-v="6">6 min</td></tr>
      <tr><td>A</td><td>¥15,900–16,800</td><td data-v="">not known</td></tr>
      <tr><td>C</td><td>—</td><td data-v="0">is the stop</td></tr></tbody></table>`;
    run(code);
    const heads = document.querySelectorAll('th button');
    const order = () => [...document.querySelectorAll('tbody tr')].map((r) => r.cells[0].textContent).join('');
    heads[1].click();
    expect(order()).toBe('ABC');
    expect(heads[1].parentElement.getAttribute('aria-sort')).toBe('ascending');
    heads[1].click();
    expect(order()).toBe('BAC');
    heads[2].click();
    expect(order()).toBe('CBA');
    heads[0].click();
    expect(order()).toBe('ABC');
  });

  it('opens a hotel row to show its map, and sorting keeps the two rows together', () => {
    const code = html.slice(html.indexOf('// Sortable tables'), html.indexOf('// Print with'));
    document.body.innerHTML = `<table class="sortable"><thead><tr><th data-sort="num">Price</th></tr></thead><tbody>
      <tr class="hotel"><td><button class="more" aria-expanded="false" aria-controls="m1">B</button> ¥30,000</td></tr>
      <tr class="hotel-more" id="m1" hidden><td>map B</td></tr>
      <tr class="hotel"><td><button class="more" aria-expanded="false" aria-controls="m2">A</button> ¥20,000 <a href="#x">link</a></td></tr>
      <tr class="hotel-more" id="m2" hidden><td>map A</td></tr></tbody></table>`;
    run(code);
    const rows = () => [...document.querySelectorAll('tbody tr')].map((r) => (r.classList.contains('hotel-more') ? r.textContent.trim() : r.querySelector('button').textContent)).join(',');
    document.querySelector('th button').click();
    expect(rows()).toBe('A,map A,B,map B');
    const more = document.getElementById('m1');
    const row = more.previousElementSibling;
    row.cells[0].click();
    expect(more.hidden).toBe(false);
    expect(row.querySelector('button.more').getAttribute('aria-expanded')).toBe('true');
    row.querySelector('button.more').click();
    expect(more.hidden).toBe(true);
    document.querySelector('a[href="#x"]').click();
    expect(document.getElementById('m2').hidden).toBe(true);
  });

  it('puts a bar of sort buttons and "Open all" above the table', () => {
    const code = html.slice(html.indexOf('// Sortable tables'), html.indexOf('// Print with'));
    document.body.innerHTML = `<div class="tbl"><table class="sortable"><thead><tr><th data-sort="num">#</th><th data-sort="num">Price</th><th>Note</th></tr></thead><tbody>
      <tr class="hotel"><td>1</td><td><button class="more" aria-expanded="false" aria-controls="m1">B</button> ¥30,000</td><td></td></tr>
      <tr class="hotel-more" id="m1" hidden><td>map B</td></tr>
      <tr class="hotel"><td>2</td><td><button class="more" aria-expanded="false" aria-controls="m2">A</button> ¥20,000</td><td></td></tr>
      <tr class="hotel-more" id="m2" hidden><td>map A</td></tr></tbody></table></div>`;
    run(code);
    const bar = document.querySelector('.tbl-tools');
    expect(bar.nextElementSibling.classList.contains('tbl')).toBe(true);
    // One button per sortable column, but not "#".
    const chips = [...bar.querySelectorAll('.sort-btn')];
    expect(chips.map((c) => c.textContent)).toEqual(['Price']);
    expect(chips[0].getAttribute('aria-pressed')).toBe('false');
    chips[0].click();
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(chips[0].dataset.dir).toBe('ascending');
    expect([...document.querySelectorAll('tbody tr.hotel')].map((r) => r.cells[0].textContent).join('')).toBe('21');
    // The header button and the bar stay in step.
    document.querySelectorAll('th button')[1].click();
    expect(chips[0].dataset.dir).toBe('descending');
    const all = bar.querySelector('button.all');
    expect(all.textContent).toContain('Open all');
    all.click();
    expect([...document.querySelectorAll('tr.hotel-more')].every((m) => !m.hidden)).toBe(true);
    expect(all.textContent).toContain('Close all');
    document.querySelector('button.more').click();
    expect(all.textContent).toContain('Open all');
    all.click();
    all.click();
    expect([...document.querySelectorAll('tr.hotel-more')].every((m) => m.hidden)).toBe(true);
  });

  it('tags each hotel row as one that opens', () => {
    expect(css).toMatch(/button\.more::after \{ content: '詳情 ▾'/);
    expect(css).toMatch(/html\[lang="en"\] button\.more::after \{ content: 'Details ▾'/);
    expect(html).toMatch(/sortBy: 'Sort by', openAll: 'Open all'/);
    expect(html).toMatch(/sortBy: '排序', openAll: '全部展開'/);
  });

  it('puts every leg of the trip in one table, then the timetables', () => {
    const legs = doc.querySelector('#transport table.legs');
    expect(legs).not.toBeNull();
    for (const td of legs.querySelectorAll('tbody td')) expect(td.dataset.label).toBeTruthy();
    expect(doc.querySelector('#transport table.tt caption')).not.toBeNull();
    expect(doc.querySelector('#hotels tr.hotel-more .map img')).not.toBeNull();
    expect(doc.querySelector('#hotels tr.hotel-more ul.prices li')).not.toBeNull();
  });

  it('has the words the script shows in English and Traditional Chinese', () => {
    expect(html).toMatch(/en: \{ done:/);
    expect(html).toMatch(/'zh-TW': \{ done:/);
  });
});
