import { render, screen } from '@testing-library/preact';
import type { DailySnow } from '../types';
import { SnowChart } from './SnowChart';

const days: DailySnow[] = [
  { date: '2026-12-06', cm: 2.4, kind: 'past' },
  { date: '2026-12-07', cm: 0, kind: 'today' },
  { date: '2026-12-08', cm: 20, kind: 'forecast' },
];

describe('SnowChart', () => {
  it('labels each day for screen readers, marking today and the forecast', () => {
    render(<SnowChart days={days} lang="en" />);
    expect(screen.getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual([
      'Dec 6: 2.4 cm',
      'Today: 0 cm',
      'Dec 8: 20 cm (forecast)',
    ]);
  });

  it('scales bars to the snowiest day, and leaves dry days unlabelled', () => {
    render(<SnowChart days={days} lang="en" />);
    const bars = [...document.querySelectorAll<HTMLElement>('.snowchart__bar')].map((b) => b.style.height);
    expect(bars).toEqual(['12%', '0%', '100%']);
    expect([...document.querySelectorAll('.snowchart__value')].map((v) => v.textContent)).toEqual(['2', '', '20']);
  });

  it('keeps 10 cm of headroom, so a dusting does not look like a storm', () => {
    render(<SnowChart days={[{ date: '2026-12-07', cm: 1, kind: 'today' }]} lang="zh-TW" />);
    expect(document.querySelector<HTMLElement>('.snowchart__bar')!.style.height).toBe('10%');
    expect(screen.getByRole('listitem').getAttribute('aria-label')).toBe('今天：1 cm');
  });
});
