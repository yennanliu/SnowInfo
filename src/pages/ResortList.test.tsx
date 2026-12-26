import { fireEvent, render, screen } from '@testing-library/preact';
import { ResortList, WIDE_QUERY } from './ResortList';
import { JAPAN_BOUNDS } from '../components/mapMarkers';
import { DEFAULT_FILTERS, type ResortView } from '../filters';
import { makeResort } from '../test/fixtures';

vi.mock('../components/ResortMap', () => ({
  ResortMap: ({ bounds, fitToMarkers, viewKey }: { bounds?: unknown; fitToMarkers?: boolean; viewKey?: string }) => (
    <div
      data-testid="map"
      data-bounds={bounds ? JSON.stringify(bounds) : undefined}
      data-fit={fitToMarkers ? 'markers' : 'japan'}
      data-viewkey={viewKey}
    />
  ),
}));

const view = (id: string, en: string, status: ResortView['status']['status'] = 'open'): ResortView => ({
  resort: makeResort({ id, name: { ja: id, en } }),
  status: { status, source: 'estimated' },
  conditions: null,
});

const props = {
  lang: 'en' as const,
  filters: DEFAULT_FILTERS,
  onFiltersChange: () => {},
  weather: { status: 'ready' as const, fetchedAt: '2026-12-07T00:30:00Z' },
};

describe('ResortList', () => {
  it('shows a loading state', () => {
    render(<ResortList {...props} state={{ status: 'loading' }} />);
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('shows an error state', () => {
    render(<ResortList {...props} state={{ status: 'error', message: 'HTTP 500' }} />);
    expect(screen.getByRole('alert').textContent).toMatch(/HTTP 500/);
  });

  it('lists filtered resorts with a count, open first', () => {
    const views = [view('b', 'Biei', 'no_snow'), view('f', 'Furano'), view('a', 'Asahi', 'off_season')];
    render(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, statuses: ['open', 'no_snow'] }} state={{ status: 'ready', views }} />);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Furano', 'Biei']);
    expect(screen.getByText('2 resorts')).toBeTruthy();
  });

  it('says when nothing matches', () => {
    render(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, q: 'zzz' }} state={{ status: 'ready', views: [view('f', 'Furano')] }} />);
    expect(screen.getByText('No resorts match these filters.')).toBeTruthy();
    expect(screen.queryByText(/Did you mean/)).toBeNull();
  });

  it('offers names a typo away when a search finds nothing', () => {
    const views = [view('furano', 'Furano'), view('kiroro', 'Kiroro'), view('rusutsu', 'Rusutsu')];
    render(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, q: 'furnao' }} state={{ status: 'ready', views }} />);
    expect(screen.getByText(/Did you mean/).textContent).toBe('Did you mean Furano');
    expect(screen.getByRole('link', { name: 'Furano' }).getAttribute('href')).toBe('#/resort/furano');
  });

  it('renders 60 cards at a time with a show-more button', () => {
    const views = Array.from({ length: 130 }, (_, i) => view(`r${String(i).padStart(3, '0')}`, `R${String(i).padStart(3, '0')}`));
    render(<ResortList {...props} state={{ status: 'ready', views }} />);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(60);
    fireEvent.click(screen.getByRole('button', { name: 'Show more (70 left)' }));
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(120);
    fireEvent.click(screen.getByRole('button', { name: 'Show more (10 left)' }));
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(130);
    expect(screen.queryByRole('button', { name: /show more/i })).toBeNull();
  });

  it('switches between list and map views', () => {
    const onFiltersChange = vi.fn();
    render(<ResortList {...props} onFiltersChange={onFiltersChange} state={{ status: 'ready', views: [view('f', 'Furano')] }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, view: 'map' });
  });

  it('shows the map instead of cards in map view', () => {
    render(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, view: 'map' }} state={{ status: 'ready', views: [view('f', 'Furano')] }} />);
    expect(screen.getByTestId('map')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('keeps a weather line in the overview while weather loads, so nothing moves when it arrives', () => {
    const views = [view('f', 'Furano')];
    const { rerender } = render(<ResortList {...props} weather={{ status: 'loading' }} state={{ status: 'ready', views }} />);
    expect(screen.getByText('Loading weather…').className).toBe('overview__updated');
    rerender(<ResortList {...props} state={{ status: 'ready', views }} />);
    expect(screen.getByText(/^Weather updated/).className).toBe('overview__updated');
  });

  it('counts open resorts out of those in the chosen area, updating with the filters', () => {
    const views = [view('f', 'Furano'), view('b', 'Biei', 'no_snow'), {
      ...view('z', 'Zao'), resort: makeResort({ id: 'z', name: { ja: 'z', en: 'Zao' }, region: 'tohoku' }),
    }];
    const open = () => document.querySelector('.overview__open')?.textContent;
    const total = () => document.querySelector('.overview__total')?.textContent;
    const { rerender } = render(<ResortList {...props} state={{ status: 'ready', views }} />);
    expect([open(), total()]).toEqual(['2', 'of 3 resorts']);
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, regions: ['hokkaido'] }} state={{ status: 'ready', views }} />);
    expect([open(), total()]).toEqual(['1', 'of 2 resorts']);
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, q: 'biei' }} state={{ status: 'ready', views }} />);
    expect([open(), total()]).toEqual(['0', 'of 1 resort']);
  });

  it('shows placeholder cards while weather loads, since statuses and order depend on it', () => {
    const views = Array.from({ length: 20 }, (_, i) => view(`r${i}`, `R${i}`));
    const { container } = render(<ResortList {...props} weather={{ status: 'loading' }} state={{ status: 'ready', views }} />);
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    expect(container.querySelectorAll('.card--placeholder')).toHaveLength(12);
    expect(container.querySelector('.grid')?.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('20 resorts')).toBeTruthy();
  });

  it('shows the Japan map beside the list on wide screens, without the list/map toggle', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === WIDE_QUERY, addEventListener: () => {}, removeEventListener: () => {},
    }));
    render(<ResortList {...props} state={{ status: 'ready', views: [view('f', 'Furano')] }} />);
    expect(screen.getByTestId('map').dataset.bounds).toBe(JSON.stringify(JAPAN_BOUNDS));
    expect(screen.getByRole('heading', { level: 2, name: 'Furano' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Map' })).toBeNull();
    vi.unstubAllGlobals();
  });

  it('opens the phone map on all of Japan, and zooms to results only for a place filter', () => {
    const views = [view('f', 'Furano')];
    const { rerender } = render(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, view: 'map' }} state={{ status: 'ready', views }} />);
    const map = () => screen.getByTestId('map');
    expect(map().dataset.bounds).toBe(JSON.stringify(JAPAN_BOUNDS));
    expect(map().dataset.fit).toBe('japan');
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, view: 'map', statuses: ['open'] }} state={{ status: 'ready', views }} />);
    expect(map().dataset.fit).toBe('japan');
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, view: 'map', towns: ['Furano City'] }} state={{ status: 'ready', views }} />);
    expect(map().dataset.fit).toBe('markers');
  });

  it('warns when weather is unavailable', () => {
    render(<ResortList {...props} weather={{ status: 'error' }} state={{ status: 'ready', views: [] }} />);
    expect(screen.getByRole('status').textContent).toMatch(/season dates only/);
  });

  it('says how many resorts have alerts and filters to them', () => {
    const blizzard = { kind: 'blizzard' as const, level: 'warning' as const, source: 'jma' as const, since: '', sourceUrl: 'https://www.jma.go.jp/' };
    const views = [{ ...view('f', 'Furano'), alerts: [blizzard] }, view('b', 'Biei')];
    const onFiltersChange = vi.fn();
    render(<ResortList {...props} onFiltersChange={onFiltersChange} state={{ status: 'ready', views }} />);
    expect(screen.getByText(/1 resort has a weather warning or closure now/)).toBeTruthy();
    expect(screen.getByText('Blizzard warning')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show only these' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, alerts: true });
  });

  it('shows no alert banner when no resort has one', () => {
    render(<ResortList {...props} state={{ status: 'ready', views: [view('b', 'Biei')] }} />);
    expect(screen.queryByText(/weather warning or closure/)).toBeNull();
  });

describe('ResortList route planner strip', () => {
  const withRoutes = (id: string, en: string, routes?: number): ResortView => ({
    ...view(id, en),
    resort: makeResort({ id, name: { ja: id, en }, hasRoutes: true, ...(routes ? { recommendedRoutes: routes } : {}) }),
  });
  const views = [view('a', 'Asahi'), withRoutes('k', 'Kiroro', 2), withRoutes('f', 'Furano', 3), withRoutes('m', 'Memuro')];

  it('features the resorts with recommended routes, most routes first, linking to their trail maps', () => {
    render(<ResortList {...props} state={{ status: 'ready', views }} />);
    const strip = screen.getByRole('region', { name: 'Plan a route on the 3D map' });
    const links = [...strip.querySelectorAll('a')];
    expect(links.map((a) => [a.getAttribute('href'), a.querySelector('.route-strip__n')?.textContent])).toEqual([
      ['#/resort/f/map', '3 recommended routes'],
      ['#/resort/k/map', '2 recommended routes'],
    ]);
    expect(strip.textContent).toContain('3 Hokkaido resorts so far');
  });

  it('turns on the route planner filter from the strip, and hides when any filter is set', () => {
    const onFiltersChange = vi.fn();
    const { rerender } = render(<ResortList {...props} onFiltersChange={onFiltersChange} state={{ status: 'ready', views }} />);
    fireEvent.click(screen.getByRole('button', { name: 'All 3 resorts with a route planner' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, routes: true });
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, routes: true }} state={{ status: 'ready', views }} />);
    expect(screen.queryByRole('region', { name: 'Plan a route on the 3D map' })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).sort()).toEqual(['Furano', 'Kiroro', 'Memuro']);
    // Sorting or switching to the map is not a filter.
    rerender(<ResortList {...props} filters={{ ...DEFAULT_FILTERS, sort: 'snow' }} state={{ status: 'ready', views }} />);
    expect(screen.getByRole('region', { name: 'Plan a route on the 3D map' })).toBeTruthy();
  });

  it('has no strip when no resort has recommended routes', () => {
    render(<ResortList {...props} state={{ status: 'ready', views: [view('a', 'Asahi'), withRoutes('m', 'Memuro')] }} />);
    expect(screen.queryByRole('region', { name: 'Plan a route on the 3D map' })).toBeNull();
  });
});
});
