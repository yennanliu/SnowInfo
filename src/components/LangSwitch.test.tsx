import { fireEvent, render, screen } from '@testing-library/preact';
import { LangSwitch } from './LangSwitch';

describe('LangSwitch', () => {
  it('marks the current language and switches on click', () => {
    const onChange = vi.fn();
    render(<LangSwitch lang="en" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'EN' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: '繁中' }));
    expect(onChange).toHaveBeenCalledWith('zh-TW');
  });
});
