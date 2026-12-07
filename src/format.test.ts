import { formatDate, seasonSummary } from './format';
import type { Resort } from './types';

const base = { availability: 'planned', season: null, seasonNote: '' } as unknown as Resort;

describe('formatDate', () => {
  it('formats an ISO date as a short month and day', () => {
    expect(formatDate('2026-12-05')).toBe('Dec 5');
    expect(formatDate('2027-03-31')).toBe('Mar 31');
  });
});

describe('seasonSummary', () => {
  it('shows exact dates', () => {
    expect(
      seasonSummary({ ...base, season: { plannedOpen: '2026-12-01', plannedClose: '2027-04-05', approximate: false } }),
    ).toBe('Dec 1 – Apr 5');
  });

  it('marks approximate dates with a tilde', () => {
    expect(
      seasonSummary({ ...base, season: { plannedOpen: '2026-12-25', plannedClose: '2027-03-05', approximate: true } }),
    ).toBe('~Dec 25 – ~Mar 5');
  });

  it('says when the resort is not operating or dates are unknown', () => {
    expect(seasonSummary({ ...base, availability: 'not_operating' })).toBe('Not operating this season');
    expect(seasonSummary({ ...base, availability: 'unconfirmed' })).toBe('Season dates unconfirmed');
  });
});
