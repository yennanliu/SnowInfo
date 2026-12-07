import { parseSeasonNote } from './season';

describe('parseSeasonNote', () => {
  it('parses exact dates with weekdays and ordinals', () => {
    expect(parseSeasonNote('Tuesday 1st December 2026 until Monday 5th April 2027')).toEqual({
      plannedOpen: '2026-12-01',
      plannedClose: '2027-04-05',
      approximate: false,
    });
  });

  it('maps early / mid / late to the 5th, 15th and 25th', () => {
    expect(parseSeasonNote('Late December 2026 until early March 2027')).toEqual({
      plannedOpen: '2026-12-25',
      plannedClose: '2027-03-05',
      approximate: true,
    });
    expect(parseSeasonNote('mid-December 2026 until mid March 2027')).toMatchObject({
      plannedOpen: '2026-12-15',
      plannedClose: '2027-03-15',
    });
  });

  it('uses the first day to open and the last day to close for a bare month', () => {
    expect(parseSeasonNote('January 2027 until February 2027')).toEqual({
      plannedOpen: '2027-01-01',
      plannedClose: '2027-02-28',
      approximate: true,
    });
  });

  it('takes the earlier qualifier to open and the later one to close for ranges', () => {
    expect(parseSeasonNote('Mid- to late December 2026 until early to mid-March 2027')).toMatchObject({
      plannedOpen: '2026-12-15',
      plannedClose: '2027-03-15',
    });
    expect(parseSeasonNote('mid-December 2026 until mid-to-late March 2027')).toMatchObject({
      plannedClose: '2027-03-25',
    });
    expect(parseSeasonNote('mid-December 2026 until mid- to late March 2027')).toMatchObject({
      plannedClose: '2027-03-25',
    });
  });

  it('accepts "through" and fills a missing year from the other side', () => {
    expect(parseSeasonNote('Mid-December 2026 through March')).toMatchObject({
      plannedOpen: '2026-12-15',
      plannedClose: '2027-03-31',
    });
    expect(parseSeasonNote('Saturday 19th December until Sunday 21st March 2027')).toMatchObject({
      plannedOpen: '2026-12-19',
      plannedClose: '2027-03-21',
    });
  });

  it('corrects an opening year typo that makes the season over a year long', () => {
    // Source says "January 2026" for the 2026-27 season.
    expect(parseSeasonNote('January 2026 until mid-March 2027')).toMatchObject({
      plannedOpen: '2027-01-01',
      plannedClose: '2027-03-15',
    });
  });

  it('corrects a closing year typo that ends the season before it opens', () => {
    expect(parseSeasonNote('Saturday 4th April 2027 until Sunday 3rd May 2026')).toMatchObject({
      plannedOpen: '2027-04-04',
      plannedClose: '2027-05-03',
    });
  });

  it('returns null when there are no dates', () => {
    expect(parseSeasonNote('Unconfirmed')).toBeNull();
    expect(parseSeasonNote('As snow allows!')).toBeNull();
    expect(parseSeasonNote('This ski area will not be operating during the 2026-2027 season')).toBeNull();
    expect(parseSeasonNote('')).toBeNull();
  });
});
