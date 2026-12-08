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

// The cost table of trip plan "Teine 5 days v3": a twin room shared by 2, priced as a range.
const v3 = {
  rate: 0.21,
  currency: 'NT$',
  budget: 60000,
  items: [
    { cat: 'Flight', label: 'TPE-CTS return', home: [10000, 21000], qty: 1 },
    { cat: 'Hotel', label: 'Twin room', yen: [26600, 40000], qty: 6, split: 2 },
    { cat: 'Bus+lift', label: 'Big Runs pack', yen: 11000, qty: 3 },
    { cat: 'Lift', label: 'Day pass', yen: 8800, qty: 2 },
    { cat: 'Rental', label: 'Board + boots', yen: 43000, qty: 1 },
    { cat: 'Transport', label: 'JR + bus', yen: 7900, qty: 1 },
    { cat: 'Food', label: 'Meals', yen: 5000, qty: 7 },
  ],
};

describe('price ranges and shared rooms', () => {
  it('divides a shared cost by split and keeps both ends of a range', () => {
    const hotel = costTable(v3).rows[1];
    expect([hotel.yenSubtotal, hotel.yenSubtotalHigh]).toEqual([79800, 120000]);
    expect([hotel.homeSubtotal, hotel.homeSubtotalHigh]).toEqual([16758, 25200]);
  });

  it('adds up both ends and checks the budget against the high end', () => {
    const t = costTable(v3);
    expect([t.yenTotal, t.yenTotalHigh]).toEqual([216300, 256500]);
    expect([t.homeTotal, t.homeTotalHigh]).toEqual([55423, 74865]);
    expect(t.budgetLeftLow).toBe(4577);
    expect(t.budgetLeft).toBe(-14865);
  });

  it('writes ranges, the split and both budget ends', () => {
    const md = costsMarkdown(v3);
    expect(md).toContain('| Hotel | Twin room | ¥26,600–40,000 | 6 ÷ 2 | ¥79,800–120,000 | 16,758–25,200 |  |');
    expect(md).toContain('| Flight | TPE-CTS return | NT$10,000–21,000 | 1 | — | 10,000–21,000 |  |');
    expect(md).toContain('| **Total** | | | | **¥216,300–256,500** | **55,423–74,865** | |');
    expect(md).toContain('Budget NT$60,000: 4,577 left at the low end, 14,865 over at the high end');
    expect(costsMarkdown(v3, 'zh-TW')).toContain('預算 NT$60,000：低價時剩 4,577，高價時超出 14,865');
  });

  it('rounds each subtotal once, from the unrounded share', () => {
    const t = costTable({ ...v3, items: [
      { cat: 'A', label: 'fraction', yen: 1230.6, qty: 1 },
      { cat: 'A', label: 'odd split', yen: 26601, qty: 1, split: 2 },
      { cat: 'A', label: 'home split', home: 1001, qty: 1, split: 2 },
    ] });
    expect(t.rows.map((r) => r.homeSubtotal)).toEqual([258, 2793, 501]);
    expect(t.rows.map((r) => r.yenSubtotal)).toEqual([1230.6, 13301, null]);
  });

  it('rejects a bad range or split', () => {
    expect(() => costTable({ ...v3, items: [{ cat: 'A', label: 'r', yen: [5, 1], qty: 1 }] })).toThrow(/r: a price range/);
    expect(() => costTable({ ...v3, items: [{ cat: 'A', label: 's', yen: 5, qty: 1, split: 0 }] })).toThrow(/s: split/);
  });
});

describe('parseCostArgs', () => {
  it('reads the plan file, a rate override and the language', () => {
    expect(parseCostArgs(['plan.json', '--rate', '0.2', '--lang', 'zh-TW'])).toEqual({ file: 'plan.json', rate: 0.2, lang: 'zh-TW' });
    expect(parseCostArgs(['plan.json'])).toEqual({ file: 'plan.json', rate: undefined, lang: 'en' });
  });
});
