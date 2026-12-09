import type { Tickets } from '../../src/data/details';
import type { Llm } from '../llm';
import { formatReport } from './findings';
import { compareTickets, llmPrompt, missingPrices, pageText, pricesOn, type LlmVerdict } from './tickets';

const L = (en: string) => ({ en, zhTW: en });
const tickets: Tickets = {
  season: '2026-27',
  source: 'https://x.jp/ticket',
  rows: [
    { type: 'day', label: L('1-day pass'), adult: 5500, child: 3300 },
    { type: 'half', label: L('Half-day pass'), adult: 4000 },
  ],
};
const fakeLlm = (v: LlmVerdict): Llm & { prompts: string[] } => {
  const prompts: string[] = [];
  return { name: 'Fake', prompts, json: async <T,>(p: string) => (prompts.push(p), v as T) };
};

describe('page text and prices', () => {
  it('drops scripts and tags, folds full-width digits and puts split numbers back together', () => {
    const text = pageText('<style>.a{}</style><p>1日券 大人 <b>5</b> , <b>500</b> 円</p><script>var x=9999</script><p>小人３，３００円&nbsp;&yen;4.000</p>');
    expect(text).toBe('1日券 大人 5,500 円 小人3,300円 ¥4,000');
    expect([...pricesOn(text)].sort()).toEqual([3300, 4000, 5500]);
  });

  it('ignores small numbers such as ages and times', () => {
    expect([...pricesOn('3歳 8:30 12 2026年 1,200円')]).toEqual([2026, 1200]);
  });

  it('lists our prices the page does not show', () => {
    expect(missingPrices(tickets, new Set([5500, 4000]))).toEqual([{ row: 0, what: '1-day pass child', yen: 3300 }]);
  });
});

describe('compareTickets', () => {
  const page = (text: string) => ({ text });

  it('agrees when every price is on the page, and skips pages it could not read', async () => {
    const r = await compareTickets(
      [
        { id: 'a', tickets, page: page('大人 5,500円 小人 3,300円 半日 4,000円') },
        { id: 'b', tickets, page: { error: 'not a web page (application/pdf)' } },
        { id: 'c', tickets, page: page('料金は画像をご覧ください') },
      ],
      null,
    );
    expect(r.findings).toEqual([]);
    expect(r.coverage['Tickets: saved prices vs official page']).toEqual({ compared: 1, agreed: 1, skipped: 2 });
  });

  it('without an LLM, lists the prices it could not find', async () => {
    const r = await compareTickets([{ id: 'a', tickets, page: page('大人 6,000円 小人 3,300円 半日 4,000円') }], null);
    expect(r.findings).toEqual([
      { area: 'tickets', id: 'a', level: 'warn', check: 'prices not found on the page', a: '1-day pass adult ¥5,500', b: 'not in the page text', note: 'https://x.jp/ticket' },
    ]);
  });

  it('with an LLM, reports a changed price as an error and a different season as a warning', async () => {
    const llm = fakeLlm({ season: '2025-26', rows: [{ index: 0, verdict: 'different', page: { adult: 6000, child: 3300 } }, { index: 1, verdict: 'same' }] });
    const r = await compareTickets([{ id: 'a', tickets, page: page('大人 6,000円 小人 3,300円 半日 4,000円') }], llm);
    expect(r.findings.map((f) => [f.level, f.check, f.a, f.b])).toEqual([
      ['error', 'price: 1-day pass', 'adult ¥5,500, child ¥3,300', 'adult ¥6,000, child ¥3,300 on the page'],
      ['warn', 'ticket season', '2026-27', '2025-26 on the page'],
    ]);
    expect(llm.prompts[0]).toContain('"adult":5500');
    expect(r.coverage['Tickets: pages read by Fake']).toEqual({ compared: 1, agreed: 0, skipped: 0 });
  });

  it('does not call a price the page leaves out a change', async () => {
    const llm = fakeLlm({ season: '2026-27', rows: [{ index: 0, verdict: 'different', page: { adult: 5500, child: null } }, { index: 1, verdict: 'same' }] });
    const r = await compareTickets([{ id: 'a', tickets, page: page('大人 5,500円 半日 4,000円') }], llm);
    expect(r.findings).toEqual([]);
  });

  it('counts a page the LLM confirms as agreeing, and stops calling it past the limit', async () => {
    const llm = fakeLlm({ season: '2026-27', rows: [{ index: 0, verdict: 'same' }, { index: 1, verdict: 'same' }] });
    const odd = page(pageText('大人 5.500 円 (税込) 小人 3300 半日 ４０００'));
    const r = await compareTickets([{ id: 'a', tickets, page: page('1日 ¥5500(税込) 2,000') }, { id: 'b', tickets, page: odd }], llm, 1);
    expect(llm.prompts).toHaveLength(1);
    expect(r.findings.map((f) => [f.id, f.check])).toEqual([]);
    expect(r.coverage['Tickets: saved prices vs official page']).toEqual({ compared: 2, agreed: 2, skipped: 0 });
  });

  it('builds a prompt with our rows and the page text', () => {
    const p = llmPrompt(tickets, 'page words');
    expect(p).toContain('Saved (season 2026-27)');
    expect(p).toContain('Page text: page words');
  });
});

describe('formatReport', () => {
  it('lists coverage, then findings by area with errors first', () => {
    const md = formatReport(
      {
        findings: [
          { area: 'weather', id: 'b', level: 'warn', check: 'snow depth vs AMeDAS', a: '5 cm', b: '40 cm' },
          { area: 'weather', id: 'a', level: 'error', check: 'temperature vs AMeDAS', a: '-12 °C', b: '-2 °C | x' },
        ],
        coverage: { 'Weather: snow depth vs AMeDAS': { compared: 10, agreed: 9, skipped: 2 } },
      },
      { generatedAt: '2026-12-09T00:00:00Z', sources: ['Weather: A vs B'] },
    );
    expect(md).toContain('2026-12-09T00:00:00Z · 1 errors, 1 warnings.');
    expect(md).toContain('| Weather: snow depth vs AMeDAS | 10 | 9 | 2 |');
    expect(md.indexOf('| ❌ | a |')).toBeLessThan(md.indexOf('| ⚠️ | b |'));
    expect(md).toContain('-2 °C \\| x');
  });
});
