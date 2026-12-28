import { describe, expect, it } from 'vitest';

import { seconds, step } from '$core/time';
import { STEP, TEST_SOUND, handLoop } from '$playback/fake-engine';

import { stepNotes } from './handover';
import { groupByStep } from './schedule';

describe('stepNotes with a cut', () => {
  const stepLength = seconds(STEP);
  const timeline = {
    anchorStep: step(0),
    anchorTime: seconds(10),
    stepLength,
    lead: stepLength,
  };

  const durations = (length: number) => {
    const sequence = handLoop(16, [0, length, 60]);
    const loop = {
      sequence,
      byStep: groupByStep(sequence),
      envelopeOf: () => TEST_SOUND.envelope,
    };

    return stepNotes(loop, timeline, step(0), step(2)).map((n) => n.duration / STEP);
  };

  it('gives a note that runs past it only up to it', () => {
    expect(durations(3)[0]).toBeCloseTo(2, 9);
  });

  // Only `$core/time` says where a rounding error ends (ADR 0028).
  it('leaves a note that ends within the tolerance past it', () => {
    expect(durations(2 + 5e-7)[0]).toBeCloseTo(2 + 5e-7, 9);
  });
});
