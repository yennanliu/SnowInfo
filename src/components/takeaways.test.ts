import type { OutlookDay } from '../data/outlook';
import { snowTakeaway, tempTakeaway } from './OutlookCharts';
import { countdown } from './SeasonSummary';

const day = (date: string, kind: OutlookDay['kind'], snowCm: number | null, tMax: number | null = null, tMin: number | null = null): OutlookDay =>
  ({ date, kind, code: null, tMax, tMin, snowCm, precipMm: null, gustKmh: null });

describe('snowTakeaway', () => {
  it('sums the coming days and names the snowiest', () => {
    const days = [day('2026-12-06', 'past', 50), day('2026-12-07', 'today', 1), day('2026-12-08', 'forecast', 12), day('2026-12-09', 'forecast', null)];
    expect(snowTakeaway(days, 'en')).toBe('Next 2 days: about 13 cm of snow forecast, the most on Dec 8 (12 cm).');
  });
  it('says when no snow is coming', () => {
    expect(snowTakeaway([day('2026-12-07', 'today', 0), day('2026-12-08', 'forecast', 0.2)], 'en'))
      .toBe('No snow worth mentioning in the forecast for the next 1 days.');
  });
  it('says nothing without forecast days', () => {
    expect(snowTakeaway([day('2026-12-06', 'past', 5), day('2026-12-07', 'today', 5)], 'en')).toBeNull();
  });
});

describe('tempTakeaway', () => {
  it('says nothing without temperatures ahead', () => {
    expect(tempTakeaway([day('2026-12-06', 'past', 0, -3, -9), day('2026-12-07', 'today', 0)], 'en')).toBeNull();
  });
  it('counts the days that stay below freezing', () => {
    const text = tempTakeaway([day('2026-12-07', 'today', 0, -2, -8), day('2026-12-08', 'forecast', 0, 3, -1)], 'en');
    expect(text).toBe('Coming days: highs of -2° to 3°, lows down to -8°; 1 of 2 days stay below freezing all day.');
  });
});

describe('countdown', () => {
  const resort = { availability: 'planned' as const, season: { plannedOpen: '2026-12-10', plannedClose: '2027-04-05', approximate: false } };
  it.each([
    ['2026-12-01', 'Opens in 9 days'],
    ['2026-12-09', 'Opens tomorrow'],
    ['2026-12-10', 'Opens today'],
    ['2027-03-01', 'Closes in 35 days'],
    ['2027-04-04', 'Closes tomorrow'],
    ['2027-04-05', 'Closes today'],
  ])('%s: %s', (today, text) => {
    expect(countdown(resort, today, 'en')).toBe(text);
  });
  it('is empty after the season, without dates, or when the resort is not operating', () => {
    expect(countdown(resort, '2027-04-06', 'en')).toBeNull();
    expect(countdown({ ...resort, season: null }, '2026-12-01', 'en')).toBeNull();
    expect(countdown({ ...resort, availability: 'not_operating' }, '2026-12-01', 'en')).toBeNull();
  });
});
