import type { Course, CourseLevel } from './details';
import { skillFit } from './skill';

const courses = (spec: Partial<Record<CourseLevel, number>>, extra: Partial<Course> = {}): Course[] =>
  Object.entries(spec).flatMap(([level, n]) =>
    Array.from({ length: n }, (_, k) => ({ name: `${level}${k}`, level: level as CourseLevel, ...extra })),
  );

describe('skillFit', () => {
  it('suits beginners at a small, gentle hill', () => {
    const f = skillFit(courses({ beginner: 3, intermediate: 1 }))!;
    expect(f.fit).toEqual({ firstTimer: 3, snowplough: 3, sTurns: 2, carving: 1, steeps: 0, expert: 0 });
    expect(f.best).toEqual(['firstTimer', 'snowplough']);
  });

  it('suits everyone up to steeps at a big mixed resort', () => {
    const f = skillFit([
      ...courses({ beginner: 11, intermediate: 10, advanced: 7 }),
      { name: 'long', level: 'intermediate', lengthM: 1900, maxSlopeDeg: 34 },
    ])!;
    expect(f.fit).toEqual({ firstTimer: 2, snowplough: 3, sTurns: 3, carving: 3, steeps: 3, expert: 1 });
    expect(f.best).toEqual(['snowplough', 'sTurns', 'carving', 'steeps']);
    expect(f.counts).toEqual({ beginner: 11, intermediate: 11, advanced: 7, expert: 0 });
  });

  it('suits experts where the terrain is mostly steep', () => {
    const f = skillFit(courses({ intermediate: 1, advanced: 3, expert: 2 }, { maxSlopeDeg: 38 }))!;
    expect(f.fit.firstTimer).toBe(0);
    expect(f.fit.expert).toBe(3);
    expect(f.best).toEqual(['steeps', 'expert']);
  });

  it('needs two courses with a known level', () => {
    expect(skillFit([{ name: 'a' }, { name: 'b' }, { name: 'c', level: 'beginner' }])).toBeNull();
  });
});
