import type { RouteStep } from '../data/route';
import { levelText, minutesText, stepMeta, stepTitle } from './RoutePlanner';

const step = (more: Partial<RouteStep>): RouteStep => ({ kind: 'run', from: 0, to: 1, lengthM: 640, dropM: 120, minutes: 2.4, line: [[43, 142], [43.01, 142]], ...more });
const same = (n: string) => n;

describe('stepTitle', () => {
  it('names lifts, falling back to the kind of lift', () => {
    expect(stepTitle('en', step({ kind: 'lift', name: 'Pair 1', liftType: 'chair_lift' }), same)).toBe('Take Pair 1');
    expect(stepTitle('en', step({ kind: 'lift', liftType: 'gondola' }), same)).toBe('Take Gondola');
    expect(stepTitle('en', step({ kind: 'lift', liftType: 'funicular' }), same)).toBe('Take Lift');
    expect(stepTitle('zh-TW', step({ kind: 'lift', name: 'ゴンドラ', liftType: 'gondola', down: true }), same)).toBe('搭 ゴンドラ 下山');
  });

  it('names runs in the reader’s language, and reads well without a name', () => {
    expect(stepTitle('en', step({ name: '北かべ' }), () => 'Kitakabe')).toBe('Ski Kitakabe');
    expect(stepTitle('en', step({}), same)).toBe('Ski an unnamed run');
    expect(stepTitle('zh-TW', step({}), same)).toBe('滑未命名雪道');
    expect(stepTitle('en', step({ kind: 'connection' }), same)).toBe('Follow the connecting trail');
  });

  it('rounds walks to 5 m', () => {
    expect(stepTitle('en', step({ kind: 'walk', lengthM: 62 }), same)).toBe('Walk 60 m');
    expect(stepTitle('zh-TW', step({ kind: 'walk', lengthM: 2 }), same)).toBe('步行 5 公尺');
  });
});

describe('stepMeta', () => {
  it('gives the level, length, height and time of a run', () => {
    expect(stepMeta('en', step({ difficulty: 'novice' }))).toBe('Beginner · 640 m · ↓ 120 m · 2 min');
    expect(stepMeta('en', step({ difficulty: 'unknown' }))).toBe('Level not mapped · 640 m · ↓ 120 m · 2 min');
    expect(stepMeta('zh-TW', step({ difficulty: 'expert', lengthM: 1500 }))).toBe('上級 · 1,500 m · ↓ 120 m · 2 分鐘');
  });

  it('gives the lift type and the climb, and leaves out a level height', () => {
    expect(stepMeta('en', step({ kind: 'lift', liftType: 'gondola', dropM: -600, minutes: 8 }))).toBe('Gondola · 640 m · ↑ 600 m · 8 min');
    expect(stepMeta('en', step({ kind: 'walk', lengthM: 40, dropM: 2, minutes: 0.7 }))).toBe('1 min');
  });
});

describe('levelText and minutesText', () => {
  it('uses the trail map’s level names', () => {
    expect(levelText('en', 'intermediate')).toBe('Intermediate');
    expect(levelText('en', 'freeride')).toBe('Other run');
    expect(levelText('en', undefined)).toBe('Level not mapped');
  });

  it('never says 0 minutes', () => {
    expect(minutesText('en', 0.2)).toBe('1 min');
    expect(minutesText('zh-TW', 12.6)).toBe('13 分鐘');
  });
});
