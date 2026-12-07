import { daysBetween } from './date';

describe('daysBetween', () => {
  it('counts calendar days between ISO dates', () => {
    expect(daysBetween('2026-12-07', '2026-12-15')).toBe(8);
    expect(daysBetween('2026-12-15', '2026-12-07')).toBe(-8);
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
  });
});
