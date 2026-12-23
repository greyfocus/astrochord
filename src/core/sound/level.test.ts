import { describe, expect, it } from 'vitest';
import { FULL_LEVEL, LEVEL_STEP, SILENT_LEVEL, isLevel, level } from './index';

describe('level', () => {
  it.each([0, 55, 100])('takes %s', (value) => {
    expect(level(value)).toBe(value);
    expect(isLevel(value)).toBe(true);
  });

  it.each([-5, 105, 57, 1.5, Number.NaN])('refuses %s', (value) => {
    expect(() => level(value)).toThrow(RangeError);
    expect(isLevel(value)).toBe(false);
  });

  it('is not a string', () => {
    expect(isLevel('50')).toBe(false);
  });

  it('names its range and step', () => {
    expect([SILENT_LEVEL, FULL_LEVEL, LEVEL_STEP]).toEqual([0, 100, 5]);
  });
});
