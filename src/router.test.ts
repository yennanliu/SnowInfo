import { listHref, parseRoute, resortHref, trailMapHref } from './router';

describe('parseRoute', () => {
  it('routes the landing, list and resort pages', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/')).toEqual({ name: 'home' });
    expect(parseRoute('#/resorts')).toEqual({ name: 'list' });
    expect(parseRoute('#/ai')).toEqual({ name: 'ai' });
    expect(parseRoute('#/plans')).toEqual({ name: 'plans' });
    expect(parseRoute('#/compare?ids=furano,teine')).toEqual({ name: 'compare', ids: ['furano', 'teine'] });
    expect(parseRoute('#/compare')).toEqual({ name: 'compare', ids: [] });
    expect(parseRoute('#/resorts?q=niseko')).toEqual({ name: 'list' });
    // Links shared before the landing page existed keep opening the filtered list.
    expect(parseRoute('#/?q=niseko')).toEqual({ name: 'list' });
    expect(parseRoute('#/resort/furano')).toEqual({ name: 'resort', id: 'furano' });
    expect(parseRoute('#/resort/furano?from=x')).toEqual({ name: 'resort', id: 'furano' });
    expect(parseRoute('#/resort/furano/map')).toEqual({ name: 'trailmap', id: 'furano' });
    expect(parseRoute('#/resort/furano/other')).toEqual({ name: 'not_found' });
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
    expect(trailMapHref('a b')).toBe('#/resort/a%20b/map');
  });
  it('builds a link to the list with its filters', () => {
    expect(listHref('')).toBe('#/resorts');
    expect(listHref('status=open')).toBe('#/resorts?status=open');
  });
});
