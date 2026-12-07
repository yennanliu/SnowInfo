import { fireEvent, render, screen } from '@testing-library/preact';
import { ThemeSwitch } from './ThemeSwitch';

describe('ThemeSwitch', () => {
  it('offers system, light and dark, marking the current one', () => {
    const onChange = vi.fn();
    render(<ThemeSwitch theme="system" onChange={onChange} lang="en" />);
    expect(screen.getByRole('group', { name: 'Theme' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Match system' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(onChange).toHaveBeenCalledWith('dark');
  });

  it('labels the options in Chinese', () => {
    render(<ThemeSwitch theme="light" onChange={() => {}} lang="zh-TW" />);
    expect(screen.getByRole('button', { name: '淺色' }).getAttribute('aria-pressed')).toBe('true');
  });
});
