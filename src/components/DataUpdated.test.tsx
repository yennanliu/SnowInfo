import { render, screen } from '@testing-library/preact';
import { timeAgo } from '../i18n';
import { DataUpdated } from './DataUpdated';

const now = new Date('2026-12-09T03:00:00Z');

describe('timeAgo', () => {
  it('says minutes, hours or days in both languages', () => {
    expect(timeAgo('en', '2026-12-09T02:59:40Z', now)).toBe('just now');
    expect(timeAgo('en', '2026-12-09T02:35:00Z', now)).toBe('25 min ago');
    expect(timeAgo('en', '2026-12-08T23:10:00Z', now)).toBe('3 h ago');
    expect(timeAgo('zh-TW', '2026-12-08T00:00:00Z', now)).toBe('27 小時前');
    expect(timeAgo('zh-TW', '2026-12-05T00:00:00Z', now)).toBe('4 天前');
  });

  it('treats a future or unreadable time as just now', () => {
    expect(timeAgo('en', '2026-12-09T04:00:00Z', now)).toBe('just now');
    expect(timeAgo('en', 'not a date', now)).toBe('just now');
  });
});

describe('DataUpdated', () => {
  it('shows when the weather was fetched, how long ago, and when resort info was checked', () => {
    render(
      <DataUpdated
        weather={{ status: 'ready', fetchedAt: '2026-12-09T01:17:00Z' }}
        resortsChecked="2026-12-08"
        officialChecked="2026-12-07"
        lang="en"
        now={now}
      />,
    );
    const region = screen.getByRole('region', { name: 'Data updated' });
    expect(region.textContent).toContain('Snow & weather');
    expect(region.textContent).toContain('Dec 9, 10:17 JST · 1 h ago · refreshed every 3 hours');
    expect(region.textContent).toContain('Resort info');
    expect(region.textContent).toContain('Dec 8, 2026');
    expect(region.textContent).toContain('Official details');
    expect(region.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-09T01:17:00Z');
    expect(region.querySelector('.updated__pulse--live')).not.toBeNull();
  });

  it('marks stale weather and leaves out what is unknown', () => {
    render(<DataUpdated weather={{ status: 'ready', fetchedAt: '2026-12-08T00:00:00Z' }} resortsChecked={null} lang="zh-TW" now={now} />);
    const region = screen.getByRole('region', { name: '資料更新時間' });
    expect(region.querySelector('.updated__pulse--live')).toBeNull();
    expect(region.textContent).toContain('27 小時前');
    expect(region.textContent).not.toContain('雪場資料');
  });

  it('says it is loading, or shows a dash when the weather failed', () => {
    const { rerender } = render(<DataUpdated weather={{ status: 'loading' }} resortsChecked={null} lang="en" now={now} />);
    expect(screen.getByRole('region').textContent).toContain('loading…');
    rerender(<DataUpdated weather={{ status: 'error' }} resortsChecked={null} lang="en" now={now} />);
    expect(screen.getByRole('region').textContent).toContain('–');
  });
});
