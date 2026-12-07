import { seasonSummary } from './format';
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
