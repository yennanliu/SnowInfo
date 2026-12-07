import { render, screen } from '@testing-library/preact';
import { ResortCard } from './ResortCard';
import { sampleResort } from '../test/fixtures';

describe('ResortCard', () => {
  it('shows the names, place and season', () => {
    render(<ResortCard resort={sampleResort} />);
    expect(screen.getByRole('heading', { name: 'Furano Ski Area' })).toBeTruthy();
    expect(screen.getByText('富良野スキー場')).toBeTruthy();
    expect(screen.getByText('Furano City, Hokkaido')).toBeTruthy();
    expect(screen.getByText('Nov 28 – May 5')).toBeTruthy();
  });
});
