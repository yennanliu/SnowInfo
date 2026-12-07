import { compass, wxKind } from './weatherCodes';

describe('wxKind', () => {
  it('groups WMO codes', () => {
    expect([0, 2, 45, 61, 71, 73, 75, 86, 95, null, 42].map(wxKind)).toEqual([
      'clear', 'partlyCloudy', 'fog', 'rain', 'lightSnow', 'snow', 'heavySnow', 'snowShowers', 'thunder', 'unknown', 'unknown',
    ]);
  });
});

describe('compass', () => {
  it('names the nearest of eight points', () => {
    expect([0, 355, 44, 90, 200, 300, -45].map(compass)).toEqual(['N', 'N', 'NE', 'E', 'S', 'NW', 'NW']);
  });
});
