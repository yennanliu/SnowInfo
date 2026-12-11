import { crossCheckChecks, startOfJapanDay, startOfJapanWednesday, weatherDue, WEATHER_MIN_GAP_MS } from './syncPlan';

describe('weatherDue', () => {
  const now = new Date('2026-12-11T03:00:00Z');
  it('is due when the saved weather is older than the minimum gap', () => {
    expect(weatherDue('2026-12-10T09:33:45Z', now)).toBe(true);
    expect(weatherDue(new Date(now.getTime() - WEATHER_MIN_GAP_MS - 1).toISOString(), now)).toBe(true);
  });
  it('is not due right after a run', () => {
    expect(weatherDue('2026-12-11T01:30:00Z', now)).toBe(false);
  });
  it('is due when there is no usable time', () => {
    expect(weatherDue(null, now)).toBe(true);
    expect(weatherDue('not a date', now)).toBe(true);
  });
  it('is due when the saved time is in the future (a broken clock or file)', () => {
    expect(weatherDue('2026-12-12T00:00:00Z', now)).toBe(true);
  });
});

describe('Japan day boundaries', () => {
  it('starts the day at midnight Japan time', () => {
    // 2026-12-11 08:00 JST
    expect(startOfJapanDay(new Date('2026-12-10T23:00:00Z')).toISOString()).toBe('2026-12-10T15:00:00.000Z');
    // 2026-12-10 23:00 JST
    expect(startOfJapanDay(new Date('2026-12-10T14:00:00Z')).toISOString()).toBe('2026-12-09T15:00:00.000Z');
  });
  it('finds the latest Wednesday, today when it is Wednesday', () => {
    // Friday 2026-12-11 10:00 JST -> Wednesday 2026-12-09
    expect(startOfJapanWednesday(new Date('2026-12-11T01:00:00Z')).toISOString()).toBe('2026-12-08T15:00:00.000Z');
    // Wednesday 2026-12-09 00:30 JST
    expect(startOfJapanWednesday(new Date('2026-12-08T15:30:00Z')).toISOString()).toBe('2026-12-08T15:00:00.000Z');
    // Tuesday 2026-12-08 23:00 JST -> Wednesday 2026-12-02
    expect(startOfJapanWednesday(new Date('2026-12-08T14:00:00Z')).toISOString()).toBe('2026-12-01T15:00:00.000Z');
  });
});

describe('crossCheckChecks', () => {
  const friday = new Date('2026-12-11T01:00:00Z'); // Friday 10:00 JST
  it('checks resort and weather data once a Japan day', () => {
    expect(crossCheckChecks({ now: friday, lastWeather: '2026-12-10T05:00:00Z', lastTickets: '2026-12-09T02:00:00Z' })).toBe('resort,weather');
    expect(crossCheckChecks({ now: friday, lastWeather: '2026-12-11T00:10:00Z', lastTickets: '2026-12-09T02:00:00Z' })).toBe('');
  });
  it('checks the tickets once a week, from Wednesday on', () => {
    expect(crossCheckChecks({ now: friday, lastWeather: '2026-12-11T00:10:00Z', lastTickets: '2026-12-03T02:00:00Z' })).toBe('tickets');
    expect(crossCheckChecks({ now: friday, lastWeather: null, lastTickets: null })).toBe('resort,tickets,weather');
  });
  it('does not check the tickets on Monday and Tuesday when this week’s were done', () => {
    const tuesday = new Date('2026-12-15T01:00:00Z');
    expect(crossCheckChecks({ now: tuesday, lastWeather: null, lastTickets: '2026-12-10T02:00:00Z' })).toBe('resort,weather');
  });
});
