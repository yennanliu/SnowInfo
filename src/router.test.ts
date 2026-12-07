import { parseRoute, resortHref } from './router';

describe('parseRoute', () => {
  it('routes the list and resort pages', () => {
    expect(parseRoute('')).toEqual({ name: 'list' });
    expect(parseRoute('#/')).toEqual({ name: 'list' });
    expect(parseRoute('#/?q=niseko')).toEqual({ name: 'list' });
    expect(parseRoute('#/resort/furano')).toEqual({ name: 'resort', id: 'furano' });
    expect(parseRoute('#/resort/furano?from=x')).toEqual({ name: 'resort', id: 'furano' });
  });

  it('decodes ids and rejects unknown paths', () => {
    expect(parseRoute('#/resort/a%2Db')).toEqual({ name: 'resort', id: 'a-b' });
    expect(parseRoute('#/nope')).toEqual({ name: 'not_found' });
    expect(parseRoute('#/resort/')).toEqual({ name: 'not_found' });
  });
});

describe('resortHref', () => {
  it('builds a hash link to a resort', () => {
    expect(resortHref('furano')).toBe('#/resort/furano');
  });
});
