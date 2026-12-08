// Tests for the trip cost calculator. Run by the repository's `npm test` (Vitest).
import { describe, expect, it } from 'vitest';
import { costTable, costsMarkdown, parseCostArgs } from './costs.mjs';

const plan = {
  title: 'Teine 4 days',
  rate: 0.21,
  currency: 'NT$',
  budget: 60000,
  items: [
    { cat: 'Flight', label: 'TPE-CTS return', home: 24000, qty: 1, src: 'search' },
    { cat: 'Bus+lift', label: 'Bus pack', yen: 11000, qty: 4, src: 'official' },
    { cat: 'Hotel', label: 'Hotel', yen: 13000, qty: 6, src: 'search' },
    { cat: 'Hotel', label: 'Lodging tax', yen: 300, qty: 6, src: 'tax' },
  ],
};

describe('costTable', () => {
  it('multiplies unit price by quantity and converts yen at the rate', () => {
    const t = costTable(plan);
    expect(t.rows.map((r) => [r.yenSubtotal, r.homeSubtotal])).toEqual([
      [null, 24000],
      [44000, 9240],
      [78000, 16380],
      [1800, 378],
    ]);
  });

  it('sums yen, home currency and each category', () => {
    const t = costTable(plan);
    expect(t.yenTotal).toBe(123800);
    expect(t.homeTotal).toBe(49998);
    expect(t.byCategory).toEqual({ Flight: 24000, 'Bus+lift': 9240, Hotel: 16758 });
  });

  it('reports what is left of the budget, or how far over it is', () => {
    expect(costTable(plan).budgetLeft).toBe(10002);
    expect(costTable({ ...plan, budget: 40000 }).budgetLeft).toBe(-9998);
    expect(costTable({ ...plan, budget: undefined }).budgetLeft).toBeNull();
  });

  it('rounds each home-currency subtotal so the rows add up to the total', () => {
    const t = costTable({ ...plan, rate: 0.2083, items: [{ cat: 'A', label: 'a', yen: 1230, qty: 3 }, { cat: 'A', label: 'b', yen: 999, qty: 1 }] });
    expect(t.rows.map((r) => r.homeSubtotal)).toEqual([769, 208]);
    expect(t.homeTotal).toBe(977);
  });

  it('rejects an item with no price or a bad quantity', () => {
    expect(() => costTable({ ...plan, items: [{ cat: 'A', label: 'x', qty: 1 }] })).toThrow(/x/);
    expect(() => costTable({ ...plan, items: [{ cat: 'A', label: 'y', yen: 100, qty: 0 }] })).toThrow(/y/);
    expect(() => costTable({ ...plan, rate: 0 })).toThrow(/rate/);
  });
});

describe('costsMarkdown', () => {
  it('writes the item table, the category table and the budget line', () => {
    const md = costsMarkdown(plan);
    expect(md).toContain('| Bus+lift | Bus pack | ¥11,000 | 4 | ¥44,000 | 9,240 | official |');
    expect(md).toContain('| **Total** | | | | **¥123,800** | **49,998** | |');
    expect(md).toContain('| Hotel | 16,758 | 34% |');
    expect(md).toContain('Budget NT$60,000: 10,002 left');
  });

  it('writes Traditional Chinese headings with --lang zh-TW', () => {
    const md = costsMarkdown({ ...plan, budget: 40000 }, 'zh-TW');
    expect(md).toContain('| 類別 | 項目 | 單價 | 數量 | 小計（日圓） | 小計（NT$） | 價格來源 |');
    expect(md).toContain('預算 NT$40,000：超出 9,998');
  });
});

describe('parseCostArgs', () => {
  it('reads the plan file, a rate override and the language', () => {
    expect(parseCostArgs(['plan.json', '--rate', '0.2', '--lang', 'zh-TW'])).toEqual({ file: 'plan.json', rate: 0.2, lang: 'zh-TW' });
    expect(parseCostArgs(['plan.json'])).toEqual({ file: 'plan.json', rate: undefined, lang: 'en' });
  });
});
