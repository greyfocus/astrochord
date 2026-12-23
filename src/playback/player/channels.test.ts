import { describe, expect, it } from 'vitest';
import { level } from '$core/sound';
import { levelGain } from './channels';

describe('levelGain', () => {
  it.each([
    [100, 1],
    [50, 0.25],
    [0, 0],
  ])('gives a level of %s the gain %s', (value, gain) => {
    expect(levelGain(level(value))).toBe(gain);
  });
});
