import { describe, expect, it } from 'vitest';

import {
  bounce,
  converge,
  diverge,
  downUp,
  pairs,
  pinky,
  stairs,
  threes,
  upDownEnds,
} from './orders';

type Order = (count: number, note: number) => number;

function run(order: Order, count: number, notes: number): readonly number[] {
  return Array.from({ length: notes }, (_, note) => order(count, note));
}

describe('bounce', () => {
  it('walks the triangle and folds negative places', () => {
    expect(Array.from({ length: 8 }, (_, place) => bounce(place, 3))).toEqual([
      0, 1, 2, 1, 0, 1, 2, 1,
    ]);
    expect(bounce(-1, 3)).toBe(1);
    expect(bounce(5, 1)).toBe(0);
  });
});

describe('the named orders', () => {
  it('down-up goes down then up', () => {
    expect(run(downUp, 4, 8)).toEqual([3, 2, 1, 0, 1, 2, 3, 2]);
    expect(run(downUp, 1, 3)).toEqual([0, 0, 0]);
  });

  it('up-down-ends plays the ends twice', () => {
    expect(run(upDownEnds, 4, 10)).toEqual([0, 1, 2, 3, 3, 2, 1, 0, 0, 1]);
    expect(run(upDownEnds, 3, 12)).toEqual([0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0]);
    expect(run(upDownEnds, 1, 3)).toEqual([0, 0, 0]);
  });

  it('converge meets in the middle', () => {
    expect(run(converge, 4, 8)).toEqual([0, 3, 1, 2, 0, 3, 1, 2]);
    expect(run(converge, 5, 10)).toEqual([0, 4, 1, 3, 2, 0, 4, 1, 3, 2]);
    expect(run(converge, 3, 6)).toEqual([0, 2, 1, 0, 2, 1]);
    expect(run(converge, 2, 4)).toEqual([0, 1, 0, 1]);
    expect(run(converge, 1, 2)).toEqual([0, 0]);
  });

  it('diverge goes from the middle outwards', () => {
    expect(run(diverge, 4, 8)).toEqual([2, 1, 3, 0, 2, 1, 3, 0]);
    expect(run(diverge, 5, 10)).toEqual([2, 3, 1, 4, 0, 2, 3, 1, 4, 0]);
    expect(run(diverge, 3, 6)).toEqual([1, 2, 0, 1, 2, 0]);
    expect(run(diverge, 1, 2)).toEqual([0, 0]);
  });

  it('pinky plays the top tone between the others', () => {
    expect(run(pinky, 4, 12)).toEqual([0, 3, 1, 3, 2, 3, 0, 3, 1, 3, 2, 3]);
    expect(run(pinky, 3, 8)).toEqual([0, 2, 1, 2, 0, 2, 1, 2]);
    expect(run(pinky, 2, 4)).toEqual([0, 1, 0, 1]);
    expect(run(pinky, 1, 2)).toEqual([0, 0]);
  });

  it('pairs climbs in overlapping pairs', () => {
    expect(run(pairs, 4, 16)).toEqual([0, 1, 1, 2, 2, 3, 3, 0, 0, 1, 1, 2, 2, 3, 3, 0]);
    expect(run(pairs, 3, 12)).toEqual([0, 1, 1, 2, 2, 0, 0, 1, 1, 2, 2, 0]);
    expect(run(pairs, 1, 3)).toEqual([0, 0, 0]);
  });

  it('stairs climbs in overlapping threes', () => {
    expect(run(stairs, 4, 15)).toEqual([0, 1, 2, 1, 2, 3, 2, 3, 0, 3, 0, 1, 0, 1, 2]);
    expect(run(stairs, 3, 12)).toEqual([0, 1, 2, 1, 2, 0, 2, 0, 1, 0, 1, 2]);
    expect(run(stairs, 2, 6)).toEqual([0, 1, 0, 1, 0, 1]);
    expect(run(stairs, 1, 3)).toEqual([0, 0, 0]);
  });

  it('threes plays groups of 3 + 3 + 2 on the lowest tones', () => {
    expect(run(threes, 4, 10)).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 0, 1]);
    expect(run(threes, 2, 8)).toEqual([0, 1, 1, 0, 1, 1, 0, 1]);
    expect(run(threes, 1, 3)).toEqual([0, 0, 0]);
  });
});
