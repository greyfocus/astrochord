// The boxes a lane's drum marks are drawn as, read out of the one path of each strength.
import { expect } from 'vitest';

export interface DrumMark {
  readonly strength: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A box as a path writes it: a corner, across, down and back. */
const BOX = /^([\d.e+-]+) ([\d.e+-]+)h([\d.e+-]+)v([\d.e+-]+)h-([\d.e+-]+)z$/;

export function drumMarks(within: Element): DrumMark[] {
  return Array.from(within.querySelectorAll('path[data-part="drums"]')).flatMap((path) => {
    const strength = String(path.getAttribute('data-strength'));
    const boxes = String(path.getAttribute('d')).split('M').slice(1);

    return boxes.map((box) => {
      expect(box).toMatch(BOX);

      const numbers = (BOX.exec(box) as RegExpExecArray).slice(1).map(Number);
      const [x, y, width, height, back] = numbers as [number, number, number, number, number];

      // It goes back as far as it went across.
      expect(back).toBe(width);

      return { strength, x, y, width, height };
    });
  });
}
