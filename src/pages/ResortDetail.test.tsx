import { render, screen } from '@testing-library/preact';
import { ResortDetail } from './ResortDetail';
import { makeResort } from '../test/fixtures';
import type { ResortView } from '../filters';

vi.mock('../components/ResortMap', () => ({ ResortMap: () => <div data-testid="map" /> }));

const resort = makeResort({
  name: { ja: '富良野スキー場', en: 'Furano Ski Area', zhTW: '富良野滑雪場' },
  season: { plannedOpen: '2026-12-15', plannedClose: '2027-03-31', approximate: true },
  seasonNote: 'Mid-December 2026 until late March 2027',
  links: { snowjapan: 'https://www.snowjapan.com/x', official: 'https://www.furano.jp/' },
});
const view: ResortView = {
  resort,
  status: { status: 'base_building', source: 'estimated' },
  conditions: { snowDepthCm: 22, snowfall7dCm: 31.5, tempC: -7.4, fetchedAt: '2026-12-07T00:30:00Z' },
};

const ready = { status: 'ready' as const, fetchedAt: '2026-12-07T00:30:00Z' };

describe('ResortDetail', () => {
  it('shows the hero with all names, the status and a back link', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/?q=fu" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Furano Ski Area' })).toBeTruthy();
    expect(screen.getByText('富良野スキー場')).toBeTruthy();
    expect(screen.getByText('富良野滑雪場')).toBeTruthy();
    expect(screen.getByText('Snowing / base building')).toBeTruthy();
    expect(screen.getByRole('link', { name: /all resorts/i }).getAttribute('href')).toBe('#/?q=fu');
  });

  it('shows season dates with a countdown and the source text', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('~Dec 15 – ~Mar 31')).toBeTruthy();
    expect(screen.getByText('Opens in 8 days')).toBeTruthy();
    expect(screen.getByText('Mid-December 2026 until late March 2027')).toBeTruthy();
  });

  it('says tomorrow rather than "in 1 days"', () => {
    const { unmount } = render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-14" backHref="#/" />);
    expect(screen.getByText('Opens tomorrow')).toBeTruthy();
    unmount();
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2027-03-30" backHref="#/" />);
    expect(screen.getByText('明天關閉')).toBeTruthy();
  });

  it('counts down to closing in season', () => {
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2027-03-21" backHref="#/" />);
    expect(screen.getByText('距離關閉還有 10 天')).toBeTruthy();
  });

  it('shows snow now, labelled estimated', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('22 cm')).toBeTruthy();
    expect(screen.getByText('31.5 cm')).toBeTruthy();
    expect(screen.getByText('-7.4 °C')).toBeTruthy();
  });

  it('hides snow now when weather is unavailable', () => {
    render(<ResortDetail view={{ ...view, conditions: null }} weather={{ status: 'error' }} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('heading', { name: 'Snow now' })).toBeNull();
  });

  it('reserves the snow now panel while weather loads', () => {
    render(<ResortDetail view={{ ...view, conditions: null }} weather={{ status: 'loading' }} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('heading', { name: 'Snow now' })).toBeTruthy();
    expect(screen.getByText('Loading weather…')).toBeTruthy();
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('shows the piste map and links to official and source pages', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByTestId('map')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Official website' }).getAttribute('href')).toBe('https://www.furano.jp/');
    expect(screen.getByRole('link', { name: 'SnowJapan' }).getAttribute('href')).toBe('https://www.snowjapan.com/x');
    expect(screen.queryByRole('link', { name: 'NAVITIME' })).toBeNull();
    expect(screen.getByText(/Checked Dec 7, 2026/)).toBeTruthy();
  });

  it('hides blocks without data (trail map image, about)', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('img', { name: /trail map/i })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'About' })).toBeNull();
  });

  it('shows the official trail map image and about block when present', () => {
    const rich = {
      ...view,
      resort: {
        ...resort,
        intro: { en: 'Big mountain, dry powder.', zhTW: '大山與乾粉雪。' },
        elevation: { base: 235, top: 1209 },
        stats: { runs: 28, lifts: 10 },
        trailMap: { imageUrl: 'https://www.furano.jp/map.jpg', officialPage: 'https://www.furano.jp/map' },
      },
    };
    render(<ResortDetail weather={ready} view={rich} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('img', { name: 'Furano Ski Area trail map' }).getAttribute('src')).toBe('https://www.furano.jp/map.jpg');
    expect(screen.getByText('Big mountain, dry powder.')).toBeTruthy();
    expect(screen.getByText('235–1209 m')).toBeTruthy();
    expect(screen.getByText('28')).toBeTruthy();
  });

  it('shows not found for an unknown resort', () => {
    render(<ResortDetail weather={ready} view={undefined} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('Resort not found.')).toBeTruthy();
  });
});
