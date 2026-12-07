import { render, screen } from '@testing-library/preact';
import { ResortList } from './ResortList';
import { makeResort, sampleResort } from '../test/fixtures';

describe('ResortList', () => {
  it('shows a loading state', () => {
    render(<ResortList state={{ status: 'loading' }} />);
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('shows an error state', () => {
    render(<ResortList state={{ status: 'error', message: 'HTTP 500' }} />);
    expect(screen.getByRole('alert').textContent).toMatch(/HTTP 500/);
  });

  it('lists resorts sorted by English name with a count', () => {
    const b = makeResort({ id: 'biei', name: { ja: '美瑛', en: 'Biei Ski Area' } });
    render(<ResortList state={{ status: 'ready', resorts: [sampleResort, b] }} />);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Biei Ski Area', 'Furano Ski Area']);
    expect(screen.getByText('2 resorts')).toBeTruthy();
  });
});
