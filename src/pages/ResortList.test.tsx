import { render, screen } from '@testing-library/preact';
import { ResortList } from './ResortList';
import { DEFAULT_FILTERS, type ResortView } from '../filters';
import { makeResort } from '../test/fixtures';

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
  });

  it('warns when weather is unavailable', () => {
    render(<ResortList {...props} weather={{ status: 'error' }} state={{ status: 'ready', views: [] }} />);
    expect(screen.getByRole('status').textContent).toMatch(/season dates only/);
  });
});
