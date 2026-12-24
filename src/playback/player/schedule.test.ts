import { describe, expect, it } from 'vitest';

import { position, step } from '$core/time';
import { handLoop } from '$playback/fake-engine';

import { coveringAt, groupByStep } from './schedule';

const GAP = 4 / 3;

/** Three eighth triplets: the second starts in step 1, the third in step 2. */
const triplets = handLoop(4, [0, GAP, 60], [GAP, GAP, 64], [2 * GAP, GAP, 67]);

const pitches = (events: readonly { readonly pitch: number }[] = []) => events.map((e) => e.pitch);

describe('groupByStep', () => {
  it('puts a note that starts between steps with the step it starts in', () => {
    const groups = groupByStep(triplets);

    expect([...groups.keys()]).toEqual([0, 1, 2]);
    expect(pitches(groups.get(step(1)))).toEqual([64]);
  });
});

describe('coveringAt', () => {
  it('takes no note that ends a rounding error past the step', () => {
    const loop = handLoop(4, [0, 2 + 1e-9, 60], [2, 2, 64]);

    expect(pitches(coveringAt(loop, position(2)))).toEqual([64]);
  });

  it('gives the note that began between steps and still sounds', () => {
    expect([0, 1, 2, 3].map((at) => pitches(coveringAt(triplets, position(at))))).toEqual([
      [60],
      [60],
      [64],
      [67],
    ]);
  });
});
