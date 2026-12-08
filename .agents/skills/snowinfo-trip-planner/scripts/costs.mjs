#!/usr/bin/env node
// Trip cost calculator for SnowInfo trip plans. Node 18+, no install.
//
//   node scripts/costs.mjs plan.json [--rate 0.21] [--lang zh-TW]
//
// plan.json:
//   { "title": "Teine 4 days", "rate": 0.21, "currency": "NT$", "budget": 60000,
//     "items": [
//       { "cat": "Bus+lift", "label": "Bigruns bus pack", "yen": 11000, "qty": 4, "src": "sapporo-teine.com bus-pack" },
//       { "cat": "Hotel", "label": "Twin room", "yen": [26600, 40000], "qty": 6, "split": 2, "src": "Rakuten 2026-12-08" },
//       { "cat": "Flight", "label": "TPE-CTS return", "home": 24000, "qty": 1, "src": "search 2026-12-07" } ] }
//
// "yen" prices are converted at "rate" (home currency per ¥1); "home" prices are already in the
// traveller's currency. A price can be a range, [low, high], such as a hotel rate that changes by
// night. "split": 2 shares the cost between 2 people (a twin room). Each row is unit × qty ÷ split;
// every subtotal is rounded once, so rows add up to the total exactly. Prints Markdown tables:
// items, categories and the budget line, checked against both ends of every range.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fmt = (n) => n.toLocaleString('en-US');
/** "1,000" or "1,000–2,000". */
const span = (lo, hi, pre = '') => (lo === hi ? `${pre}${fmt(lo)}` : `${pre}${fmt(lo)}–${fmt(hi)}`);

const enLeft = (n) => (n >= 0 ? `${fmt(n)} left` : `${fmt(-n)} over`);
const zhLeft = (n) => (n >= 0 ? `剩 ${fmt(n)}` : `超出 ${fmt(-n)}`);

const TEXT = {
  en: {
    head: (c) => `| Category | Item | Unit price | Qty | Subtotal (¥) | Subtotal (${c}) | Price from |`,
    total: 'Total', catHead: (c) => `| Category | Subtotal (${c}) | Share |`,
    budget: (c, b, left) => `Budget ${c}${fmt(b)}: ${enLeft(left)}`,
    budgetRange: (c, b, lo, hi) => `Budget ${c}${fmt(b)}: ${enLeft(lo)} at the low end, ${enLeft(hi)} at the high end`,
    rate: (c, r) => `Rate: ¥1 = ${c}${r}`,
  },
  'zh-TW': {
    head: (c) => `| 類別 | 項目 | 單價 | 數量 | 小計（日圓） | 小計（${c}） | 價格來源 |`,
    total: '合計', catHead: (c) => `| 類別 | 小計（${c}） | 占比 |`,
    budget: (c, b, left) => `預算 ${c}${fmt(b)}：${zhLeft(left)}`,
    budgetRange: (c, b, lo, hi) => `預算 ${c}${fmt(b)}：低價時${zhLeft(lo)}，高價時${zhLeft(hi)}`,
    rate: (c, r) => `匯率：¥1 = ${c}${r}`,
  },
};

/** A price as [low, high]: a number, or a two-number range. */
function priceRange(p, name) {
  if (typeof p === 'number') return [p, p];
  if (Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number') && p[0] <= p[1]) return [p[0], p[1]];
  throw new Error(`${name}: a price range must be [low, high]`);
}

/**
 * Works out every row, the totals and the budget left (negative = over).
 * Each subtotal and total has a high-end twin (`…High`), equal to it when no price is a range.
 * `budgetLeft` is counted from the high end (the safe figure), `budgetLeftLow` from the low end.
 */
export function costTable(plan) {
  const { rate } = plan;
  if (!(typeof rate === 'number' && rate > 0)) throw new Error('plan.rate must be a positive number (home currency per ¥1)');
  const rows = plan.items.map((it) => {
    const name = `${it.cat} / ${it.label}`;
    if (!(Number.isInteger(it.qty) && it.qty > 0)) throw new Error(`${name}: qty must be a positive whole number`);
    const split = it.split ?? 1;
    if (!(Number.isInteger(split) && split > 0)) throw new Error(`${name}: split must be a positive whole number`);
    // Unrounded unit × qty ÷ split; each subtotal is rounded once, from this value.
    const share = (unit) => (unit * it.qty) / split;
    // The yen column stays as before for unshared items; a shared one is rounded to whole yen.
    const yenOf = (v) => (split === 1 ? v : Math.round(v));
    if (it.yen !== undefined) {
      const [lo, hi] = priceRange(it.yen, name).map(share);
      return { ...it, yenSubtotal: yenOf(lo), yenSubtotalHigh: yenOf(hi), homeSubtotal: Math.round(lo * rate), homeSubtotalHigh: Math.round(hi * rate) };
    }
    if (it.home !== undefined) {
      const [lo, hi] = priceRange(it.home, name).map(share).map(Math.round);
      return { ...it, yenSubtotal: null, yenSubtotalHigh: null, homeSubtotal: lo, homeSubtotalHigh: hi };
    }
    throw new Error(`${name}: give a "yen" or a "home" price`);
  });
  const sum = (key) => rows.reduce((s, r) => s + (r[key] ?? 0), 0);
  const byCategory = {};
  const byCategoryHigh = {};
  for (const r of rows) {
    byCategory[r.cat] = (byCategory[r.cat] ?? 0) + r.homeSubtotal;
    byCategoryHigh[r.cat] = (byCategoryHigh[r.cat] ?? 0) + r.homeSubtotalHigh;
  }
  const homeTotal = sum('homeSubtotal');
  const homeTotalHigh = sum('homeSubtotalHigh');
  const hasBudget = typeof plan.budget === 'number';
  return {
    rows, byCategory, byCategoryHigh,
    yenTotal: sum('yenSubtotal'), yenTotalHigh: sum('yenSubtotalHigh'),
    homeTotal, homeTotalHigh,
    budgetLeft: hasBudget ? plan.budget - homeTotalHigh : null,
    budgetLeftLow: hasBudget ? plan.budget - homeTotal : null,
  };
}

/** Markdown: item table, category table, rate and budget lines. */
export function costsMarkdown(plan, lang = 'en') {
  const T = TEXT[lang] ?? TEXT.en;
  const c = plan.currency ?? '';
  const t = costTable(plan);
  const out = [T.head(c), '|---|---|---:|---:|---:|---:|---|'];
  for (const r of t.rows) {
    const unit = r.yenSubtotal === null ? span(...priceRange(r.home), c) : span(...priceRange(r.yen), '¥');
    const yen = r.yenSubtotal === null ? '—' : span(r.yenSubtotal, r.yenSubtotalHigh, '¥');
    const qty = (r.split ?? 1) !== 1 ? `${r.qty} ÷ ${r.split}` : r.qty;
    out.push(`| ${r.cat} | ${r.label} | ${unit} | ${qty} | ${yen} | ${span(r.homeSubtotal, r.homeSubtotalHigh)} | ${r.src ?? ''} |`);
  }
  out.push(`| **${T.total}** | | | | **${span(t.yenTotal, t.yenTotalHigh, '¥')}** | **${span(t.homeTotal, t.homeTotalHigh)}** | |`, '');
  out.push(T.catHead(c), '|---|---:|---:|');
  // Shares are of the high-end total.
  for (const [cat, v] of Object.entries(t.byCategory)) {
    const hi = t.byCategoryHigh[cat];
    out.push(`| ${cat} | ${span(v, hi)} | ${t.homeTotalHigh ? Math.round((hi / t.homeTotalHigh) * 100) : 0}% |`);
  }
  out.push(`| **${T.total}** | **${span(t.homeTotal, t.homeTotalHigh)}** | 100% |`, '');
  out.push(T.rate(c, plan.rate));
  if (t.budgetLeft !== null) {
    out.push('', t.budgetLeft === t.budgetLeftLow
      ? T.budget(c, plan.budget, t.budgetLeft)
      : T.budgetRange(c, plan.budget, t.budgetLeftLow, t.budgetLeft));
  }
  return out.join('\n');
}

export function parseCostArgs(argv) {
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const values = new Set([opt('--rate'), opt('--lang')]);
  const file = argv.find((a) => !a.startsWith('--') && !values.has(a));
  const rate = opt('--rate');
  return { file, rate: rate === undefined ? undefined : Number(rate), lang: opt('--lang') ?? 'en' };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { file, rate, lang } = parseCostArgs(process.argv.slice(2));
  if (!file) {
    console.log('Usage: node scripts/costs.mjs plan.json [--rate 0.21] [--lang zh-TW]');
    process.exit(1);
  }
  const plan = JSON.parse(readFileSync(file, 'utf8'));
  if (rate !== undefined) plan.rate = rate;
  console.log(costsMarkdown(plan, lang));
}
