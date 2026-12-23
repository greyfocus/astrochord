import { describe, expect, it } from 'vitest';
import type { ChordRef } from '$core/harmony';
import type { Degree } from '$core/theory';
import { step } from '$core/time';
import {
  addChord,
  barAfterInsert,
  barAfterMove,
  barAfterRemoval,
  followInsert,
  followMeter,
  followMove,
  followRemoval,
  insertChord,
  isFull,
  MAX_CHORDS,
  moveChord,
  removeChord,
  type Progression,
} from './progression';

function ref(degree: Degree): ChordRef {
  return { degree, borrowed: false, seventh: false };
}

const [a, b, c] = [ref(1), ref(4), ref(5)] as const;
const full: Progression = Array.from({ length: MAX_CHORDS }, (_, i) =>
  ref(((i % 7) + 1) as Degree),
);

describe('addChord', () => {
  it('appends without mutating its input', () => {
    const before: Progression = Object.freeze([a, b]);

    expect(addChord(before, c)).toEqual([a, b, c]);
    expect(before).toEqual([a, b]);
  });

  it('takes a last chord when one short of the maximum', () => {
    expect(addChord(full.slice(1), c)).toHaveLength(MAX_CHORDS);
  });

  it('returns the same instance when the progression is full', () => {
    expect(addChord(full, c)).toBe(full);
  });
});

describe('removeChord', () => {
  it('removes the chord at an index', () => {
    expect(removeChord([a, b, c], 1)).toEqual([a, c]);
  });

  it('returns the same instance for an index out of range', () => {
    const p: Progression = [a, b, c];

    expect(removeChord(p, 9)).toBe(p);
    expect(removeChord(p, -1)).toBe(p);
    expect(removeChord(p, 3)).toBe(p);
    expect(removeChord(p, 1.5)).toBe(p);
  });
});

describe('isFull', () => {
  it('is true at the maximum and false below it', () => {
    expect(MAX_CHORDS).toBe(16);
    expect(isFull(full)).toBe(true);
    expect(isFull(full.slice(1))).toBe(false);
    expect(isFull([])).toBe(false);
  });
});

describe('moveChord', () => {
  it('moves a chord forward and back without mutating its input', () => {
    const p: Progression = Object.freeze([a, b, c]);

    expect(moveChord(p, 0, 2)).toEqual([b, c, a]);
    expect(moveChord(p, 2, 1)).toEqual([a, c, b]);
    expect(p).toEqual([a, b, c]);
  });

  it('returns the same instance for equal or out-of-range indices', () => {
    const p: Progression = [a, b, c];

    expect(moveChord(p, 1, 1)).toBe(p);
    expect(moveChord(p, -1, 1)).toBe(p);
    expect(moveChord(p, 0, 3)).toBe(p);
    expect(moveChord(p, 3, 0)).toBe(p);
    expect(moveChord(p, 0.5, 1)).toBe(p);
  });
});

describe('barAfterRemoval', () => {
  it('shifts later bars down, keeps earlier ones and drops the removed one', () => {
    expect(barAfterRemoval(2, 0)).toBe(1);
    expect(barAfterRemoval(0, 0)).toBeNull();
    expect(barAfterRemoval(0, 1)).toBe(0);
  });
});

describe('barAfterMove', () => {
  it('follows the moved bar and the bars it passes', () => {
    expect(barAfterMove(0, 0, 2)).toBe(2);
    expect(barAfterMove(1, 0, 2)).toBe(0);
    expect(barAfterMove(2, 2, 1)).toBe(1);
    expect(barAfterMove(1, 2, 1)).toBe(2);
    expect(barAfterMove(3, 0, 2)).toBe(3);
  });
});

describe('position maps', () => {
  it('followRemoval keeps the step in the bar and drops the removed bar', () => {
    const map = followRemoval(0, '4/4');

    expect(map(step(34))).toBe(18);
    expect(map(step(6))).toBeNull();
  });

  it('followMove sends a bar to its new place', () => {
    expect(followMove(0, 1, '4/4')(step(6))).toBe(22);
  });

  it('followMeter keeps the bar and clamps the step', () => {
    expect(followMeter('4/4', '3/4')(step(18))).toBe(14);
    expect(followMeter('4/4', '3/4')(step(31))).toBe(23);
    expect(followMeter('3/4', '4/4')(step(14))).toBe(18);
  });
});

describe('insertChord', () => {
  it('inserts at the start, in the middle and at the end', () => {
    expect(insertChord([b, c], 0, a)).toEqual([a, b, c]);
    expect(insertChord([a, c], 1, b)).toEqual([a, b, c]);
    expect(insertChord([a, b], 2, c)).toEqual([a, b, c]);
  });

  it('takes a last chord when one short of the maximum', () => {
    expect(insertChord(full.slice(1), 1, b)).toHaveLength(MAX_CHORDS);
  });

  it('returns the same progression when full or the index is bad', () => {
    const short = [a, b];

    expect(insertChord(full, 1, b)).toBe(full);
    expect(insertChord(short, -1, c)).toBe(short);
    expect(insertChord(short, 1.5, c)).toBe(short);
    expect(insertChord(short, 3, c)).toBe(short);
  });
});

describe('barAfterInsert and followInsert', () => {
  it('moves the bars from the index up by one', () => {
    expect(barAfterInsert(3, 1)).toBe(4);
    expect(barAfterInsert(1, 1)).toBe(2);
    expect(barAfterInsert(0, 1)).toBe(0);
  });

  it('keeps the step in the bar', () => {
    expect(followInsert(1, '4/4')(step(21))).toBe(37);
    expect(followInsert(1, '4/4')(step(5))).toBe(5);
  });
});
