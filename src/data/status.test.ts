import { computeStatus, todayInJapan } from './status';
import { makeResort } from '../test/fixtures';
import type { Conditions, StatusOverride } from '../types';

// Season: Dec 15 2026 - Mar 31 2027.
const resort = makeResort({
  season: { plannedOpen: '2026-12-15', plannedClose: '2027-03-31', approximate: false },
});
const snow = (snowDepthCm: number, snowfall7dCm = 0): Conditions => ({
  snowDepthCm, snowfall7dCm, forecast3dCm: 0, daily: [], tempC: -3, fetchedAt: '2026-12-07T00:00:00Z',
});
const status = (today: string, c: Conditions | null, o: StatusOverride | null = null) =>
  computeStatus(resort, c, o, today);

describe('todayInJapan', () => {
  it('returns the calendar date in JST', () => {
    expect(todayInJapan(new Date('2026-12-07T14:59:00Z'))).toBe('2026-12-07');
    expect(todayInJapan(new Date('2026-12-07T15:00:00Z'))).toBe('2026-12-08');
  });
});

describe('computeStatus', () => {
  it('1. uses a manual override under 7 days old, marked official', () => {
    const override: StatusOverride = {
      resortId: resort.id, status: 'open', sourceUrl: 'https://x.jp', updatedAt: '2026-12-01',
      note: { en: 'Opened early', zhTW: '提前開場' },
    };
    expect(status('2026-12-07', snow(0), override)).toEqual({
      status: 'open', source: 'official', note: { en: 'Opened early', zhTW: '提前開場' },
    });
    // 7 days old: ignored.
    expect(status('2026-12-08', snow(0), override).source).toBe('estimated');
  });

  it('ignores an override dated in the future', () => {
    const future: StatusOverride = { resortId: resort.id, status: 'open', sourceUrl: 'https://x.jp', updatedAt: '2026-12-20' };
    expect(status('2026-12-07', snow(0), future)).toEqual({ status: 'no_snow', source: 'estimated' });
    expect(status('2026-12-20', snow(0), future).source).toBe('official');
  });

  it('is off-season when the resort is not operating this season', () => {
    expect(computeStatus(makeResort({ availability: 'not_operating', season: null }), snow(80), null, '2027-01-10'))
      .toEqual({ status: 'off_season', source: 'estimated' });
  });

  it('2. season ended after the planned close', () => {
    expect(status('2027-04-01', snow(100)).status).toBe('season_ended');
  });

  it('3. open in season with at least 30 cm', () => {
    expect(status('2026-12-15', snow(30)).status).toBe('open');
    expect(status('2027-03-31', snow(45)).status).toBe('open');
  });

  it('4. ready to open within 14 days before opening with at least 30 cm', () => {
    expect(status('2026-12-01', snow(30)).status).toBe('ready_to_open');
    expect(status('2026-11-30', snow(30)).status).not.toBe('ready_to_open');
  });

  it('5. snowing / base building with 5-29 cm or 10 cm of fresh snow', () => {
    expect(status('2026-12-20', snow(5)).status).toBe('base_building');
    expect(status('2026-12-20', snow(29)).status).toBe('base_building');
    expect(status('2026-11-01', snow(0, 10)).status).toBe('base_building');
  });

  it('6. no snow yet within 45 days of opening (or in season) with under 5 cm', () => {
    expect(status('2026-10-31', snow(4)).status).toBe('no_snow');
    expect(status('2027-01-10', snow(0)).status).toBe('no_snow');
  });

  it('7. off-season otherwise', () => {
    expect(status('2026-10-30', snow(0)).status).toBe('off_season');
    expect(status('2026-11-20', snow(40)).status).toBe('base_building');
  });

  it('falls back to season dates when weather is unavailable', () => {
    expect(status('2027-01-10', null).status).toBe('open');
    expect(status('2026-12-05', null).status).toBe('ready_to_open');
    expect(status('2026-11-01', null).status).toBe('off_season');
    expect(status('2027-04-02', null).status).toBe('season_ended');
  });

  describe('with unconfirmed season dates', () => {
    const unconfirmed = makeResort({ availability: 'unconfirmed', season: null });
    it('uses snow only', () => {
      expect(computeStatus(unconfirmed, snow(40), null, '2027-01-10').status).toBe('base_building');
      expect(computeStatus(unconfirmed, snow(0), null, '2027-01-10').status).toBe('no_snow');
      expect(computeStatus(unconfirmed, snow(0), null, '2027-07-10').status).toBe('off_season');
      expect(computeStatus(unconfirmed, null, null, '2027-01-10').status).toBe('off_season');
    });
  });
});
