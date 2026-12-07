import { aboutFacts, hostOf, seasonSummary } from './format';
import type { Resort } from './types';

const base = { availability: 'planned', season: null } as Pick<Resort, 'availability' | 'season'>;
const exact = { ...base, season: { plannedOpen: '2026-12-01', plannedClose: '2027-04-05', approximate: false } };
const approx = { ...base, season: { plannedOpen: '2026-12-25', plannedClose: '2027-03-05', approximate: true } };

describe('seasonSummary', () => {
  it('shows exact dates', () => {
    expect(seasonSummary(exact, 'en')).toBe('Dec 1 – Apr 5');
    expect(seasonSummary(exact, 'zh-TW')).toBe('12月1日 – 4月5日');
  });

  it('marks approximate dates with a tilde', () => {
    expect(seasonSummary(approx, 'en')).toBe('~Dec 25 – ~Mar 5');
  });

  it('says when the resort is not operating or dates are unknown', () => {
    expect(seasonSummary({ ...base, availability: 'not_operating' }, 'en')).toBe('Not operating this season');
    expect(seasonSummary({ ...base, availability: 'unconfirmed' }, 'zh-TW')).toBe('雪季日期未定');
  });
});

describe('aboutFacts', () => {
  it('lists base, summit, vertical, runs, lifts and longest run when all are known', () => {
    expect(aboutFacts({ elevation: { base: 235, top: 1209 }, stats: { runs: 28, lifts: 10, longestRunKm: 4 } })).toEqual([
      ['detail.base', '235 m'],
      ['detail.summit', '1,209 m'],
      ['detail.vertical', '974 m'],
      ['detail.runs', '28'],
      ['detail.lifts', '10'],
      ['detail.longest', '4 km'],
    ]);
  });

  it('skips whatever is unknown, and the vertical unless both ends are known', () => {
    expect(aboutFacts({ elevation: { top: 994 }, stats: { lifts: 1 } })).toEqual([
      ['detail.summit', '994 m'],
      ['detail.lifts', '1'],
    ]);
    expect(aboutFacts({})).toEqual([]);
  });
});

describe('hostOf', () => {
  it('shows a source link as its host name without www', () => {
    expect(hostOf('https://www.furano.jp/winter/course/')).toBe('furano.jp');
    expect(hostOf('http://muroran-resort.sakura.ne.jp/ski')).toBe('muroran-resort.sakura.ne.jp');
  });
});
