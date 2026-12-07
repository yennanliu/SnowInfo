import { fireEvent, render, screen } from '@testing-library/preact';
import { DEFAULT_FILTERS, type ProfileCounts } from '../filters';
import { ProfileFilters } from './ProfileFilters';

const COUNTS: ProfileCounts = {
  levels: { firstTimer: 30, snowplough: 32, sTurns: 40, carving: 28, steeps: 25, expert: 0 },
  features: { night: 41, powder: 18, moguls: 12, forest: 26, park: 7, longRun: 14, family: 31, gondola: 21, bus: 27 },
  unprofiled: 57,
};

describe('ProfileFilters', () => {
  it('starts folded, with every level and feature and how many resorts each leaves', () => {
    const { container } = render(<ProfileFilters filters={DEFAULT_FILTERS} onChange={vi.fn()} counts={COUNTS} lang="zh-TW" />);
    expect(container.querySelector('details')!.open).toBe(false);
    expect(screen.getByText('程度與特色')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^刻滑.*\(28\)$/, hidden: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: /夜間滑雪.*\(41\)/, hidden: true })).toBeTruthy();
    expect(screen.queryByText(/尚無雪道資料/)).toBeNull();
  });

  it('toggles levels and features', () => {
    const onChange = vi.fn();
    render(<ProfileFilters filters={{ ...DEFAULT_FILTERS, levels: ['carving'] }} onChange={onChange} counts={COUNTS} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: /^Night skiing/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, levels: ['carving'], features: ['night'] });
    fireEvent.click(screen.getByRole('button', { name: /^Carving/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, levels: [] });
  });

  it('opens with the count when something is chosen, and says which resorts cannot match', () => {
    const { container } = render(
      <ProfileFilters filters={{ ...DEFAULT_FILTERS, features: ['park'] }} onChange={vi.fn()} counts={COUNTS} lang="en" />,
    );
    expect(container.querySelector('details')!.open).toBe(true);
    expect(screen.getByText('Level & features (1)')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Terrain park/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/57 resorts have no course data/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Expert terrain/ }).className).toMatch(/chip--empty/);
  });
});
