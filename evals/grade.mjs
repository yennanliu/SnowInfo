/**
 * Deterministic checks on an AI assistant's answer to a SnowInfo trip question.
 * No model grades another model here: each check is a rule you can read.
 *
 * - language: answers in the language of the question.
 * - reliability: ends with a "how sure is this" table, as the skill asks.
 * - links: links a SnowInfo resort page (the app's #/resort/<id>, the share page
 *   resort/<id>/ the helper gives, or a #/compare link), and every linked resort exists.
 * - resorts: names at least one of the resorts the question is about.
 * - prices: every lift ticket or bus price is in the data, or worked out from it
 *   (pass + bus fares, or a whole multiple), so none is invented. A price the
 *   answer itself marks as unsure ("not confirmed", or a Low row in the
 *   reliability table) is a hedged live value, not a claim, and is not checked.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const SITE = 'yennj12.js.org/SnowInfo/';

/** Resort ids and names from the resort list, and every yen amount in the details and transfers files. */
export function loadData(root) {
  const csv = readFileSync(`${root}/data/resort-list.csv`, 'utf-8').split(/\r?\n/).slice(1).filter(Boolean);
  const resorts = new Map(csv.map((line) => {
    const [id, ja, en, zhTW] = line.split(',');
    return [id, [ja, en, zhTW].filter(Boolean)];
  }));
  const yen = new Set();
  const passes = [];
  const fares = [];
  const dir = `${root}/public/data/details/`;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const d = JSON.parse(readFileSync(dir + f, 'utf-8'));
    for (const r of d.tickets?.rows ?? []) {
      for (const k of ['adult', 'child', 'senior']) if (r[k]) yen.add(r[k]);
      if (r.type === 'day' && r.adult) passes.push(r.adult);
    }
    for (const r of d.bus?.routes ?? []) {
      for (const k of ['adult', 'child']) if (r[k]) yen.add(r[k]);
      if (r.adult) fares.push(r.adult);
    }
  }
  const transfers = `${root}/public/data/transfers.json`;
  for (const r of existsSync(transfers) ? JSON.parse(readFileSync(transfers, 'utf-8')).routes : []) {
    for (const k of ['adult', 'child', 'reserved']) if (r[k]) yen.add(r[k]);
    if (r.adult) fares.push(r.adult);
  }
  return { resorts, yen, passes, fares };
}

/**
 * Amounts the data can explain: stored prices; an adult day pass or bus fare
 * times 2 to 6 (days or people); a pass plus one or two bus fares.
 */
export function explainable(data) {
  const ok = new Set(data.yen);
  for (const v of [...data.passes, ...data.fares]) for (let n = 2; n <= 6; n++) ok.add(v * n);
  for (const p of data.passes) for (const f of data.fares) {
    ok.add(p + f);
    ok.add(p + 2 * f);
  }
  return ok;
}

const CJK = /[぀-ヿ㐀-鿿]/g;
const LATIN = /[A-Za-z]/g;
const YEN = /(?:¥|￥)\s?(\d{1,3}(?:,\d{3})+|\d{3,6})|(\d{1,3}(?:,\d{3})+|\d{3,6})\s?(?:円|日圓|日幣|yen\b|JPY)/gi;
/** Lines about lift tickets or buses: their prices must come from the data. */
const PRICE_LINE = /pass|ticket|lift|bus|fare|shuttle|一日券|纜車|票|巴士|車資|接駁|リフト|バス/i;
/** Lines that add things up or quote live prices from elsewhere: not checked. */
const OTHER_LINE = /total|subtotal|sum\b|budget|hotel|lodg|accommodation|rental|rent\b|flight|meal|food|lesson|合計|總計|小計|預算|住宿|飯店|旅館|租|機票|餐|課程/i;

export function yenAmounts(line) {
  return [...line.matchAll(YEN)].map((m) => Number((m[1] ?? m[2]).replace(/,/g, ''))).filter((n) => n >= 100);
}

/** The answer says itself that it isn't sure: a Low/低 cell, or "not confirmed"-style words. */
const UNSURE = /not confirmed|unconfirmed|unverified|sources disagree|未確認|未證實|不確定|來源不一/i;
const LOW_CELL = /^(\*\*)?(low|低)(\*\*)?$/i;

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/**
 * Yen amounts the answer states as a lift ticket or bus price: in a line that
 * talks about them, or in a table cell under such a column. Totals, budgets,
 * hotels, rentals and the like are left out: they are sums or live prices.
 */
export function priceClaims(answer) {
  const claims = [];
  let header = null;
  for (const line of answer.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|')) {
      header = null;
      if (PRICE_LINE.test(t) && !OTHER_LINE.test(t) && !UNSURE.test(t)) for (const yen of yenAmounts(t)) claims.push({ yen, text: t });
      continue;
    }
    if (/^\|[\s:|-]+\|?$/.test(t)) continue; // the |---| line
    if (!header) {
      header = cells(t);
      continue;
    }
    const row = cells(t);
    if (OTHER_LINE.test(row[0] ?? '') || UNSURE.test(t) || row.some((c) => LOW_CELL.test(c))) continue;
    row.forEach((cell, i) => {
      const col = header[i] ?? '';
      const about = PRICE_LINE.test(col) || PRICE_LINE.test(row[0] ?? '') || PRICE_LINE.test(cell);
      if (about && !OTHER_LINE.test(col) && !OTHER_LINE.test(cell)) for (const yen of yenAmounts(cell)) claims.push({ yen, text: t });
    });
  }
  return claims;
}

/** Grades one answer; returns each check with pass/fail and why. */
export function grade(answer, question, data, ok = explainable(data)) {
  const checks = [];
  const add = (name, pass, detail = '') => checks.push({ name, pass, detail });

  const cjk = (answer.match(CJK) ?? []).length;
  const latin = (answer.match(LATIN) ?? []).length;
  const share = cjk / Math.max(1, cjk + latin / 4); // ~4 Latin letters per word vs. 1 character per word
  add('language', question.lang === 'zh-TW' ? share >= 0.5 : share < 0.3, `CJK share ${share.toFixed(2)}`);

  const SURE = '(how sure|confidence|reliab|accura|trust|可靠|可信|把握|確定|信心|準確)';
  const tableAfterHeading = new RegExp(`${SURE}[^\\n]*\\n(?:[^\\n]*\\n){0,3}\\s*\\|`, 'i').test(answer) ||
    new RegExp(`^\\s*\\|[^\\n]*${SURE}[^\\n]*\\|\\s*\\n\\s*\\|[\\s:|-]+\\|`, 'im').test(answer);
  add('reliability', tableAfterHeading, tableAfterHeading ? '' : 'no "how sure is this" table');

  const linked = [
    ...[...answer.matchAll(/yennj12\.js\.org\/SnowInfo\/(?:#\/)?resort\/([a-z0-9-]+)/g)].map((m) => m[1]),
    ...[...answer.matchAll(/yennj12\.js\.org\/SnowInfo\/#\/compare\?ids=([a-z0-9,-]+)/g)].flatMap((m) => m[1].split(',').filter(Boolean)),
  ];
  const unknown = [...new Set(linked)].filter((id) => !data.resorts.has(id));
  add('links', linked.length > 0 && unknown.length === 0, unknown.length ? `unknown resorts: ${unknown.join(', ')}` : linked.length ? '' : `no ${SITE} resort link`);

  if (question.anyOf?.length) {
    const hit = question.anyOf.filter((id) => answer.includes(id) || (data.resorts.get(id) ?? []).some((n) => answer.includes(n)));
    add('resorts', hit.length > 0, hit.length ? hit.join(', ') : `none of ${question.anyOf.join(', ')}`);
  }

  const invented = priceClaims(answer).filter((c) => !ok.has(c.yen)).map((c) => `¥${c.yen.toLocaleString('en')} in "${c.text.slice(0, 80)}"`);
  add('prices', invented.length === 0, invented.join('; '));

  return { id: question.id, pass: checks.every((c) => c.pass), checks };
}

/** A Markdown report of graded answers. */
export function report(results) {
  const names = [...new Set(results.flatMap((r) => r.checks.map((c) => c.name)))];
  const passed = results.filter((r) => r.pass).length;
  const lines = [
    `## SnowInfo AI evals: ${passed} of ${results.length} answers pass`,
    '',
    `| Question | ${names.join(' | ')} |`,
    `|---|${names.map(() => '---').join('|')}|`,
    ...results.map((r) => `| ${r.id} | ${names.map((n) => {
      const c = r.checks.find((x) => x.name === n);
      return c ? (c.pass ? '✅' : '❌') : '–';
    }).join(' | ')} |`),
    '',
  ];
  const failures = results.flatMap((r) => r.checks.filter((c) => !c.pass).map((c) => `- **${r.id}** ${c.name}: ${c.detail}`));
  return [...lines, ...(failures.length ? ['### Failures', '', ...failures, ''] : [])].join('\n');
}
