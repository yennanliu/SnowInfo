#!/usr/bin/env node
// Trip cost calculator for SnowInfo trip plans. Node 18+, no install.
//
//   node scripts/costs.mjs plan.json [--rate 0.21] [--lang zh-TW]
//
// plan.json:
//   { "title": "Teine 4 days", "rate": 0.21, "currency": "NT$", "budget": 60000,
//     "items": [
//       { "cat": "Bus+lift", "label": "Bigruns bus pack", "yen": 11000, "qty": 4, "src": "sapporo-teine.com bus-pack" },
//       { "cat": "Flight", "label": "TPE-CTS return", "home": 24000, "qty": 1, "src": "search 2026-12-07" } ] }
//
// "yen" prices are converted at "rate" (home currency per ¥1); "home" prices are already in the
// traveller's currency. Each row is unit × qty; every subtotal is rounded once, so rows add up to
// the total exactly. Prints Markdown tables: items, categories and the budget line.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fmt = (n) => n.toLocaleString('en-US');

const TEXT = {
  en: {
    head: (c) => `| Category | Item | Unit price | Qty | Subtotal (¥) | Subtotal (${c}) | Price from |`,
    total: 'Total', catHead: (c) => `| Category | Subtotal (${c}) | Share |`,
    budget: (c, b, left) => `Budget ${c}${fmt(b)}: ${left >= 0 ? `${fmt(left)} left` : `${fmt(-left)} over`}`,
    rate: (c, r) => `Rate: ¥1 = ${c}${r}`,
  },
  'zh-TW': {
    head: (c) => `| 類別 | 項目 | 單價 | 數量 | 小計（日圓） | 小計（${c}） | 價格來源 |`,
    total: '合計', catHead: (c) => `| 類別 | 小計（${c}） | 占比 |`,
    budget: (c, b, left) => `預算 ${c}${fmt(b)}：${left >= 0 ? `剩 ${fmt(left)}` : `超出 ${fmt(-left)}`}`,
    rate: (c, r) => `匯率：¥1 = ${c}${r}`,
  },
};

/** Works out every row, the totals and the budget left (negative = over). */
export function costTable(plan) {
  const { rate } = plan;
  if (!(typeof rate === 'number' && rate > 0)) throw new Error('plan.rate must be a positive number (home currency per ¥1)');
  const rows = plan.items.map((it) => {
    const name = `${it.cat} / ${it.label}`;
    if (!(Number.isInteger(it.qty) && it.qty > 0)) throw new Error(`${name}: qty must be a positive whole number`);
    if (typeof it.yen === 'number') {
      const yenSubtotal = it.yen * it.qty;
      return { ...it, yenSubtotal, homeSubtotal: Math.round(yenSubtotal * rate) };
    }
    if (typeof it.home === 'number') return { ...it, yenSubtotal: null, homeSubtotal: Math.round(it.home * it.qty) };
    throw new Error(`${name}: give a "yen" or a "home" price`);
  });
  const byCategory = {};
  for (const r of rows) byCategory[r.cat] = (byCategory[r.cat] ?? 0) + r.homeSubtotal;
  const yenTotal = rows.reduce((s, r) => s + (r.yenSubtotal ?? 0), 0);
  const homeTotal = rows.reduce((s, r) => s + r.homeSubtotal, 0);
  const budgetLeft = typeof plan.budget === 'number' ? plan.budget - homeTotal : null;
  return { rows, byCategory, yenTotal, homeTotal, budgetLeft };
}

/** Markdown: item table, category table, rate and budget lines. */
export function costsMarkdown(plan, lang = 'en') {
  const T = TEXT[lang] ?? TEXT.en;
  const c = plan.currency ?? '';
  const t = costTable(plan);
  const out = [T.head(c), '|---|---|---:|---:|---:|---:|---|'];
  for (const r of t.rows) {
    const unit = r.yenSubtotal === null ? `${c}${fmt(r.home)}` : `¥${fmt(r.yen)}`;
    const yen = r.yenSubtotal === null ? '—' : `¥${fmt(r.yenSubtotal)}`;
    out.push(`| ${r.cat} | ${r.label} | ${unit} | ${r.qty} | ${yen} | ${fmt(r.homeSubtotal)} | ${r.src ?? ''} |`);
  }
  out.push(`| **${T.total}** | | | | **¥${fmt(t.yenTotal)}** | **${fmt(t.homeTotal)}** | |`, '');
  out.push(T.catHead(c), '|---|---:|---:|');
  for (const [cat, v] of Object.entries(t.byCategory)) {
    out.push(`| ${cat} | ${fmt(v)} | ${t.homeTotal ? Math.round((v / t.homeTotal) * 100) : 0}% |`);
  }
  out.push(`| **${T.total}** | **${fmt(t.homeTotal)}** | 100% |`, '');
  out.push(T.rate(c, plan.rate));
  if (t.budgetLeft !== null) out.push('', T.budget(c, plan.budget, t.budgetLeft));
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
