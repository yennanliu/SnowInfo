// Checks the HTML trip-plan template. Run by the repository's `npm test` (Vitest, jsdom).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest runs from the repository root (jsdom gives import.meta.url no file: scheme).
const html = readFileSync(resolve('.agents/skills/snowinfo-trip-planner/templates/trip-plan.html'), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');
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

  it('has the words the script shows in English and Traditional Chinese', () => {
    expect(html).toMatch(/en: \{ done:/);
    expect(html).toMatch(/'zh-TW': \{ done:/);
  });
});
