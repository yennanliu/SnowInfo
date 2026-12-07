import { fireEvent, render, screen, within } from '@testing-library/preact';
import { Landing } from './Landing';
import type { ResortView } from '../filters';
import { makeResort } from '../test/fixtures';
import type { SnowStatus } from '../types';

vi.mock('../components/ResortMap', () => ({
  ResortMap: ({ markers }: { markers: { title: string }[] }) => (
    <div data-testid="map">{markers.map((m) => m.title).join(',')}</div>
  ),
}));

const view = (id: string, en: string, status: SnowStatus, depth: number | null): ResortView => ({
  resort: makeResort({ id, name: { ja: id, en } }),
  status: { status, source: 'estimated' },
  conditions: depth === null ? null : {
    snowDepthCm: depth, snowfall7dCm: 0, forecast3dCm: 0, daily: [], tempC: -3, fetchedAt: '2026-12-07T06:17:00Z',
  },
});
const views = [
  view('a', 'Asahidake', 'open', 150),
  view('f', 'Furano', 'open', 90),
  view('b', 'Biei', 'no_snow', 0),
];
const weather = { status: 'ready' as const, fetchedAt: '2026-12-07T06:17:00Z' };

describe('Landing', () => {
  beforeEach(() => { window.location.hash = '#/'; });

  it('leads with a headline and links into the list', () => {
    render(<Landing state={{ status: 'ready', views }} weather={weather} lang="en" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Japan’s ski resorts, with live snow');
    expect(screen.getByRole('link', { name: 'Browse all resorts' }).getAttribute('href')).toBe('#/resorts');
    expect(screen.getByRole('link', { name: 'See what’s open' }).getAttribute('href')).toBe('#/resorts?status=open');
  });

  it('shows live numbers: open, total, deepest snow and when weather was updated', () => {
    render(<Landing state={{ status: 'ready', views }} weather={weather} lang="en" />);
    const stat = (label: string) => screen.getByText(label).closest('.stat')?.querySelector('.stat__value')?.textContent;
    expect(stat('Open now')).toBe('2');
    expect(stat('Ski areas')).toBe('3');
    expect(stat('Deepest snow')).toBe('150 cm');
    expect(stat('Weather updated')).toBe('Dec 7, 15:17 JST');
  });

  it('lists the resorts with the most snow, as cards under their own heading', () => {
    render(<Landing state={{ status: 'ready', views }} weather={weather} lang="en" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Deepest snow now' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent).slice(0, 2)).toEqual(['Asahidake', 'Furano']);
  });

  it('links each region that has resorts', () => {
    render(<Landing state={{ status: 'ready', views }} weather={weather} lang="zh-TW" />);
    expect(screen.getByRole('link', { name: /北海道/ }).getAttribute('href')).toBe('#/resorts?region=hokkaido');
    expect(screen.queryByRole('link', { name: /九州/ })).toBeNull();
  });

  it('searches by going to the list with the query', () => {
    render(<Landing state={{ status: 'ready', views }} weather={weather} lang="en" />);
    fireEvent.input(screen.getByRole('searchbox', { name: 'Find a resort' }), { target: { value: 'furano' } });
    fireEvent.submit(screen.getByRole('search'));
    expect(window.location.hash).toBe('#/resorts?q=furano');
  });

  it('filters the map by status and fresh snow, and links to the same view in the list', () => {
    const fresh = { ...view('k', 'Kiroro', 'ready_to_open', 40), resort: makeResort({ id: 'k', name: { ja: 'k', en: 'Kiroro' }, region: 'tohoku' }) };
    fresh.conditions!.snowfall7dCm = 30;
    render(<Landing state={{ status: 'ready', views: [...views, fresh] }} weather={weather} lang="en" />);
    const map = screen.getByTestId('map');
    expect(map.textContent).toBe('Asahidake,Furano,Biei,Kiroro');
    const filters = screen.getByRole('group', { name: 'Filter the map' });

    fireEvent.click(within(filters).getByRole('button', { name: /^Open/ }));
    expect(map.textContent).toBe('Asahidake,Furano');
    expect(screen.getByText('Showing 2 of 4')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open in the list/ }).getAttribute('href')).toBe('#/resorts?status=open&view=map');

    fireEvent.click(within(filters).getByRole('button', { name: /^Open/ }));
    fireEvent.click(within(filters).getByRole('button', { name: /Fresh snow/ }));
    expect(map.textContent).toBe('Kiroro');

    fireEvent.click(within(filters).getByRole('button', { name: /Fresh snow/ }));
    fireEvent.change(within(filters).getByRole('combobox', { name: 'Region' }), { target: { value: 'hokkaido' } });
    expect(map.textContent).toBe('Asahidake,Furano,Biei');
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(map.textContent).toBe('Asahidake,Furano,Biei,Kiroro');
  });

  it('still shows the headline while resorts load', () => {
    render(<Landing state={{ status: 'loading' }} weather={{ status: 'loading' }} lang="en" />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getAllByText('–').length).toBeGreaterThan(0);
  });
});
