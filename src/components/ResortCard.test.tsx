import { render, screen } from '@testing-library/preact';
import { ResortCard } from './ResortCard';
import { sampleResort } from '../test/fixtures';

const view = {
  resort: sampleResort,
  status: { status: 'open' as const, source: 'estimated' as const },
  conditions: { snowDepthCm: 85, snowfall7dCm: 24.4, forecast3dCm: 0, daily: [], tempC: -5, fetchedAt: '' },
};

describe('ResortCard', () => {
  it('shows the names, place, status, snow and season in English', () => {
    render(<ResortCard view={view} lang="en" />);
    expect(screen.getByRole('heading', { name: 'Furano Ski Area' })).toBeTruthy();
    expect(screen.getByText('富良野スキー場')).toBeTruthy();
    expect(screen.getByText('Furano City, Hokkaido')).toBeTruthy();
    expect(screen.getByText('Open')).toBeTruthy();
    expect(screen.getByText('Snow ~85 cm')).toBeTruthy();
    expect(screen.getByText('+24.4 cm in 7 days')).toBeTruthy();
    expect(screen.getByText('Nov 28 – May 5')).toBeTruthy();
  });

  it('links to the resort page', () => {
    render(<ResortCard view={view} lang="en" />);
    expect(screen.getByRole('link', { name: 'Furano Ski Area' }).getAttribute('href')).toBe('#/resort/furano');
  });

  it('shows Chinese labels and hides snow when there is no weather', () => {
    render(<ResortCard view={{ ...view, conditions: null }} lang="zh-TW" />);
    expect(screen.getByRole('heading', { name: '富良野スキー場' })).toBeTruthy();
    expect(screen.getByText('北海道富良野市')).toBeTruthy();
    expect(screen.queryByText(/積雪約/)).toBeNull();
  });

  it('shows a small depth meter when there is weather', () => {
    const { container } = render(<ResortCard view={view} lang="en" />);
    expect(container.querySelector('.meter')).toBeTruthy();
  });

  it('flags a resort with a weather warning, most serious first', () => {
    const blizzard = { kind: 'blizzard' as const, level: 'warning' as const, source: 'jma' as const, since: '2026-12-10T16:00:00+09:00', sourceUrl: 'https://www.jma.go.jp/x' };
    const closed = { ...blizzard, kind: 'closed' as const, source: 'official' as const };
    const { container } = render(<ResortCard view={{ ...view, alerts: [closed, blizzard] }} lang="zh-TW" />);
    expect(screen.getByText('停止營業')).toBeTruthy();
    expect(screen.getByText('另有 1 則')).toBeTruthy();
    expect(container.querySelector('.card--alert')).toBeTruthy();
  });

  it('shows no alert line without alerts', () => {
    const { container } = render(<ResortCard view={view} lang="en" />);
    expect(container.querySelector('.alert-strip')).toBeNull();
  });

  it('links to the route planner where the resort has one, with its number of routes', () => {
    render(<ResortCard view={view} lang="en" />);
    expect(screen.queryByRole('link', { name: /Route planner/ })).toBeNull();
    render(<ResortCard view={{ ...view, resort: { ...sampleResort, hasRoutes: true, recommendedRoutes: 3 } }} lang="en" />);
    const badge = screen.getByRole('link', { name: 'Route planner 3 routes' });
    expect(badge.getAttribute('href')).toBe('#/resort/furano/map');
    render(<ResortCard view={{ ...view, resort: { ...sampleResort, id: 'x', hasRoutes: true } }} lang="zh-TW" />);
    expect(screen.getByRole('link', { name: '路線規劃' }).getAttribute('href')).toBe('#/resort/x/map');
  });
});
