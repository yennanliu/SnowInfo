import { fireEvent, render, screen } from '@testing-library/preact';
import { skillFit } from '../data/skill';
import { bestForText, SkillFitView } from './SkillFitView';

describe('bestForText', () => {
  it('names a range, a list, or everyone', () => {
    expect(bestForText(['snowplough', 'sTurns', 'carving'], 'en')).toBe('Snowplough turns to Carving');
    expect(bestForText(['firstTimer', 'carving'], 'zh-TW')).toBe('第一次滑雪、刻滑');
    expect(bestForText(['firstTimer', 'snowplough', 'sTurns', 'carving', 'steeps', 'expert'], 'en')).toMatch(/^every level/);
  });
});

describe('SkillFitView', () => {
  it('shows who the resort suits, one row per stage, and how it was worked out', () => {
    const fit = skillFit([
      { name: 'a', level: 'beginner' }, { name: 'b', level: 'beginner' }, { name: 'c', level: 'beginner' }, { name: 'd', level: 'intermediate' },
    ])!;
    render(<SkillFitView fit={fit} lang="zh-TW" />);
    expect(screen.getByText('最適合：第一次滑雪、犁式轉彎')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getAllByRole('img', { name: '非常適合' })).toHaveLength(2);
    expect(screen.getByText(/初級 3、中級 1、高級 0、專家級 0/)).toBeTruthy();
  });

  it('starts closed with the headline in the summary, and opens on click', () => {
    const fit = skillFit([{ name: 'a', level: 'beginner' }, { name: 'b', level: 'advanced' }])!;
    const { container } = render(<SkillFitView fit={fit} lang="en" />);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    const summary = container.querySelector('summary')!;
    expect(summary.textContent).toMatch(/Who it suits/);
    expect(summary.textContent).toMatch(/Best for/);
    fireEvent.click(summary);
    expect(details.open).toBe(true);
  });
});
