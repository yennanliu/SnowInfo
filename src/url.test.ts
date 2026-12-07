import { hashPath, hashQuery, withHashQuery } from './url';

describe('hash URL helpers', () => {
  it('reads the path and query from a hash', () => {
    expect(hashPath('#/resort/furano?x=1')).toBe('/resort/furano');
    expect(hashPath('')).toBe('/');
    expect(hashQuery('#/?q=niseko&sort=snow')).toBe('q=niseko&sort=snow');
    expect(hashQuery('#/')).toBe('');
  });

  it('replaces the query and keeps the path', () => {
    expect(withHashQuery('#/?q=a', 'q=b')).toBe('#/?q=b');
    expect(withHashQuery('', 'sort=snow')).toBe('#/?sort=snow');
    expect(withHashQuery('#/?q=a', '')).toBe('#/');
  });
});
