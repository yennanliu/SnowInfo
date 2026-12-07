import { render, screen } from '@testing-library/preact';
import { DATA_LINKS, DataLinks, Overview } from './Overview';

const ready = { status: 'ready' as const, fetchedAt: '2026-12-07T06:17:00Z' };

describe('Overview', () => {
  it('shows open resorts out of the total, with a bar for the share', () => {
    const { container } = render(<Overview open={12} total={48} weather={ready} checked="2026-12-07" lang="en" />);
    expect(screen.getByText('12').className).toBe('overview__open');
    expect(screen.getByText('open now')).toBeTruthy();
    expect(screen.getByText('of 48 resorts')).toBeTruthy();
    expect(container.querySelector<HTMLElement>('.overview__fill')?.style.width).toBe('25%');
  });

  it('waits for weather before counting open resorts', () => {
    render(<Overview open={0} total={48} weather={{ status: 'loading' }} checked="2026-12-07" lang="en" />);
    expect(screen.getByText('–')).toBeTruthy();
    expect(screen.getByText('Loading weather…')).toBeTruthy();
  });

  it('says when the weather and the resort list were last updated, in Japan time', () => {
    render(<Overview open={1} total={1} weather={ready} checked="2026-12-07" lang="en" />);
    expect(screen.getByText('Weather updated Dec 7, 15:17 JST')).toBeTruthy();
    expect(screen.getByText('Resort list checked Dec 7, 2026')).toBeTruthy();
    expect(screen.getByText('of 1 resort')).toBeTruthy();
  });

  it('links the raw data for download', () => {
    render(<Overview open={1} total={2} weather={ready} checked="2026-12-07" lang="zh-TW" />);
    expect(screen.getByText('下載原始資料：')).toBeTruthy();
    expect(screen.getByRole('link', { name: '雪場清單（CSV）' }).getAttribute('href')).toBe(DATA_LINKS.resortCsv);
  });
});

describe('DataLinks', () => {
  it('offers the JSON files from the site and the CSVs from the repository', () => {
    render(<DataLinks lang="en" />);
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Resorts (JSON)')).toBe('./data/resorts.json');
    expect(href('Latest weather (JSON)')).toBe('./data/conditions.json');
    expect(href('Resort list (CSV)')).toBe('https://raw.githubusercontent.com/yennanliu/SnowInfo/main/data/resort-list.csv');
    expect(href('Daily weather history (CSV)')).toBe('https://github.com/yennanliu/SnowInfo/tree/main/data/history');
  });
});
