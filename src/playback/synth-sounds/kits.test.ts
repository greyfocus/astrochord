import { describe, expect, it } from 'vitest';

import { DRUMS } from '$core/drums';
import type { Drum } from '$core/drums';

import { biquad } from './filters';
import { hitSamples } from './kits';
import type { KitId } from './kits';

const SAMPLE_RATE = 44100;
const KITS: readonly KitId[] = ['room-kit', 'machine-kit', 'dusty-kit'];
/** About the lowest a phone's own speaker gives. */
const SMALL_SPEAKER_HZ = 200;

function hit(kit: KitId, drum: Drum): { samples: Float32Array; pauses: number } {
  const run = hitSamples(kit, drum, SAMPLE_RATE);
  let step = run.next();
  let pauses = 0;

  while (!step.done) {
    pauses += 1;
    step = run.next();
  }

  return { samples: step.value, pauses };
}

const peak = (samples: Float32Array) =>
  samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);

const rms = (samples: Float32Array) =>
  Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);

describe.each(KITS)('the %s', (kit) => {
  it.each(DRUMS)('has a %s that starts and ends at 0, under full scale and short', (drum) => {
    const { samples } = hit(kit, drum);

    expect(samples.every(Number.isFinite)).toBe(true);
    // As a size, since a sample faded to nothing may be -0.
    expect(Math.abs(samples[0] ?? 1)).toBe(0);
    expect(Math.abs(samples.at(-1) ?? 1)).toBe(0);
    expect(peak(samples)).toBeGreaterThan(0.1);
    expect(peak(samples)).toBeLessThan(1);
    expect(samples.length).toBeLessThan(2 * SAMPLE_RATE);
  });

  it.each(DRUMS)('gives the same %s every time, with pauses on the way', (drum) => {
    const first = hit(kit, drum);

    expect(hit(kit, drum).samples).toEqual(first.samples);
    expect(first.pauses).toBeGreaterThan(8);
  });

  it('has a kick that a small speaker gives', () => {
    const { samples } = hit(kit, 'kick');
    const high = biquad('highpass', { hz: SMALL_SPEAKER_HZ, q: Math.SQRT1_2 }, SAMPLE_RATE);
    const above = samples.map((sample) => high(sample));

    expect(rms(above)).toBeGreaterThan(rms(samples) / 10);
  });
});

it.each(DRUMS)('gives each kit a %s of its own', (drum) => {
  const [room, machine, dusty] = KITS.map((kit) => hit(kit, drum).samples);

  expect(room).not.toEqual(machine);
  expect(machine).not.toEqual(dusty);
  expect(dusty).not.toEqual(room);
});
