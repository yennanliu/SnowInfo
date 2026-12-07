import { render, screen } from '@testing-library/preact';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('shows the status and whether it is official, in the chosen language', () => {
    const { container } = render(<StatusBadge result={{ status: 'open', source: 'official' }} lang="zh-TW" />);
    expect(screen.getByText('營業中')).toBeTruthy();
    expect(screen.getByText('官方')).toBeTruthy();
    expect(container.querySelector('.badge.st--open')).toBeTruthy();
  });

  it('labels estimated statuses', () => {
    render(<StatusBadge result={{ status: 'no_snow', source: 'estimated' }} lang="en" />);
    expect(screen.getByText('No snow yet')).toBeTruthy();
    expect(screen.getByText('Estimated')).toBeTruthy();
  });
});
