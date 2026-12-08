// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { explainable, grade, loadData, priceClaims, report } from './grade.mjs';

const data = {
  resorts: new Map([['sapporo-teine', ['サッポロテイネ', 'Sapporo Teine Ski Area', '札幌手稻滑雪場']], ['kiroro-snow-world', ['キロロ', 'Kiroro Snow World', '喜樂樂']]]),
  yen: new Set([6500, 3300, 800, 400, 9000]),
  passes: [6500, 9000],
  fares: [800],
};
const q = { id: 'q', lang: 'en', question: '…', anyOf: ['sapporo-teine'] };

const GOOD = `Go to **Sapporo Teine** (https://yennj12.js.org/SnowInfo/#/resort/sapporo-teine).

- Day pass: ¥6,500 (2026-27 price)
- Bus from Sapporo Station: ¥800 each way, 50 min
- Day cost: ¥8,100 (pass + bus both ways)

| Item | Cost |
|---|---|
| Day pass | ¥6,500 |
| Bus × 2 | ¥1,600 |
| Rental | ¥5,500 |
| Total | ¥13,600 |

### How sure is this

| Fact | Confidence | Source |
|---|---|---|
| Open on the day | Medium | Estimated from snow and dates |
| Day pass ¥6,500 | High | Official site, 2026-27 |
`;

describe('grade', () => {
  it('passes an answer that uses the data, links it and says how sure it is', () => {
    const r = grade(GOOD, q, data);
    expect(r.checks.filter((c) => !c.pass)).toEqual([]);
    expect(r.pass).toBe(true);
  });

  it('catches an invented bus fare or day pass, in prose or in a table', () => {
    const r = grade(GOOD.replace('¥800 each way', '¥1,200 each way'), q, data);
    expect(r.checks.find((c) => c.name === 'prices')).toMatchObject({ pass: false, detail: expect.stringContaining('¥1,200') });
    const t = grade(GOOD.replace('| Day pass | ¥6,500 |', '| Day pass | ¥5,900 |'), q, data);
    expect(t.checks.find((c) => c.name === 'prices')?.detail).toContain('¥5,900');
  });

  it('does not check prices the answer itself marks as unsure', () => {
    // From a real run: a fare looked up on the web, rated Low and kept out of the total.
    const row = '| Fact | Confidence | Note |\n|---|---|---|\n| Airport bus fare | Low | Sources disagree: ¥1,030, ¥1,100, or ¥1,500. Check Chuo Bus. |';
    expect(priceClaims(row)).toEqual([]);
    expect(priceClaims('| 項目 | 把握 |\n|---|---|\n| 機場巴士 ¥1,030 | 低 |')).toEqual([]);
    expect(priceClaims('- Airport bus ¥1,030 (not confirmed, check the operator)')).toEqual([]);
    expect(priceClaims('- 機場巴士約 ¥1,030（未確認）')).toEqual([]);
    // Stated as fact, it is still checked, and so is a High row.
    expect(priceClaims('- Airport bus ¥1,030 each way').map((c) => c.yen)).toEqual([1030]);
    expect(priceClaims('| Fact | Confidence |\n|---|---|\n| Bus ¥1,030 | High |').map((c) => c.yen)).toEqual([1030]);
  });

  it('does not check totals, rentals or hotels, which are sums or live prices', () => {
    expect(priceClaims('| Item | Cost |\n|---|---|\n| Total | ¥99,999 |\n| Hotel | ¥12,345 |\nRental about ¥5,500 a day').map((c) => c.yen)).toEqual([]);
    expect(priceClaims('| Resort | Day pass | Hotel |\n|---|---|---|\n| Teine | ¥6,500 | ¥12,000 |').map((c) => c.yen)).toEqual([6500]);
  });

  it('needs the reliability table', () => {
    const r = grade(GOOD.split('### How sure')[0], q, data);
    expect(r.checks.find((c) => c.name === 'reliability')?.pass).toBe(false);
  });

  it('rejects links to resorts that do not exist, and answers with no links', () => {
    expect(grade(GOOD.replace('#/resort/sapporo-teine', '#/resort/teine-highland'), q, data).checks.find((c) => c.name === 'links'))
      .toMatchObject({ pass: false, detail: 'unknown resorts: teine-highland' });
    expect(grade(GOOD + '\nhttps://yennj12.js.org/SnowInfo/#/compare?ids=sapporo-teine,nowhere', q, data).checks.find((c) => c.name === 'links')?.pass).toBe(false);
    expect(grade(GOOD.replace(/https:\S+/g, ''), q, data).checks.find((c) => c.name === 'links')?.pass).toBe(false);
  });

  it('wants the answer in the language of the question, Japanese names allowed', () => {
    expect(grade(GOOD, { ...q, lang: 'zh-TW' }, data).checks.find((c) => c.name === 'language')?.pass).toBe(false);
    const zh = '推薦**札幌手稻滑雪場**（サッポロテイネ），從札幌站搭巴士約 50 分鐘，單程 ¥800，一日券 ¥6,500，一天合計約 ¥8,100。初學者雪道多，晚上也能滑。\n\n### 資料可靠度\n\n| 項目 | 把握 |\n|---|---|\n| 票價 | 高 |\nhttps://yennj12.js.org/SnowInfo/#/resort/sapporo-teine';
    expect(grade(zh, { ...q, lang: 'zh-TW' }, data).checks.filter((c) => !c.pass)).toEqual([]);
  });

  it('accepts the share-page and compare links and a confidence column as the table', () => {
    const shared = GOOD.replace('https://yennj12.js.org/SnowInfo/#/resort/sapporo-teine', 'https://yennj12.js.org/SnowInfo/resort/sapporo-teine/');
    expect(grade(shared, q, data).checks.find((c) => c.name === 'links')?.pass).toBe(true);
    const compareOnly = GOOD.replace(/https:\S+/g, 'https://yennj12.js.org/SnowInfo/#/compare?ids=sapporo-teine,kiroro-snow-world');
    expect(grade(compareOnly, q, data).checks.find((c) => c.name === 'links')?.pass).toBe(true);
    const noHeading = GOOD.replace('### How sure is this', '### Notes').replace('| Fact | Confidence | Source |', '| 項目 | 可信度 | 說明 |');
    expect(grade(noHeading, q, data).checks.find((c) => c.name === 'reliability')?.pass).toBe(true);
    const plain = GOOD.replace('### How sure is this', '### Notes').replace('| Fact | Confidence | Source |', '| Fact | Note | Source |');
    expect(grade(plain, q, data).checks.find((c) => c.name === 'reliability')?.pass).toBe(false);
  });

  it('wants one of the resorts the question is about', () => {
    expect(grade(GOOD, { ...q, anyOf: ['kiroro-snow-world'] }, data).checks.find((c) => c.name === 'resorts')?.pass).toBe(false);
    expect(grade(GOOD, { ...q, anyOf: [] }, data).checks.find((c) => c.name === 'resorts')).toBeUndefined();
  });
});

describe('explainable', () => {
  it('allows stored prices, pass plus bus fares and whole multiples', () => {
    const ok = explainable(data);
    for (const n of [6500, 7300, 8100, 1600, 19500]) expect(ok.has(n)).toBe(true);
    expect(ok.has(7777)).toBe(false);
  });
});

it('reads the real data', () => {
  const real = loadData(fileURLToPath(new URL('..', import.meta.url)));
  expect(real.resorts.get('sapporo-teine')?.[1]).toBe('Sapporo Teine Ski Area');
  expect(real.yen.size).toBeGreaterThan(100);
  expect(real.fares.length).toBeGreaterThan(20);
  // Airport transfers count as data too: ¥1,500 bus, ¥1,230 JR, and both ways.
  for (const n of [1500, 750, 1230, 2230]) expect(real.yen.has(n)).toBe(true);
  expect(explainable(real).has(2460)).toBe(true);
});

it('reports a table of checks and the failures', () => {
  const md = report([grade(GOOD, q, data), grade(GOOD.replace('¥800 each way', '¥1,200 each way'), { ...q, id: 'bad' }, data)]);
  expect(md).toMatch(/^## SnowInfo AI evals: 1 of 2 answers pass/);
  expect(md).toContain('| bad | ✅ | ✅ | ✅ | ✅ | ❌ |');
  expect(md).toContain('- **bad** prices: ¥1,200');
});
