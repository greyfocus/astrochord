import type { Random } from '$core/random';
import { velocity } from '$core/sound';
import { beatLength, duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';
import type { MidiRange } from '$core/theory';
import type { VoicedChord } from '$core/voicing';

import { euclid, fittedHits, fittedRotate } from './euclid';
import { toneIndex } from './modes';
import { inventRiff } from './riff';
import { arpTones } from './tones';
import type { ArpGate, ArpNote, ArpRate, ArpSettings } from './types';

/**
 * The default seed of the arpeggiator: the arrangement combines it with each bar's index
 * for the random notes, and uses it alone for the riff of Invent.
 */
export const ARP_SEED = 1;

const ARP_VELOCITY = velocity(0.7);
const ARP_ACCENT_VELOCITY = velocity(0.8);

/** Steps between notes. */
const RATE_STEPS: Record<ArpRate, StepCount> = {
  '1/4': stepCount(4),
  '1/8': stepCount(2),
  '1/16': stepCount(1),
};

/** The part of the time between notes that a note sounds. */
const GATE_FRACTION: Record<ArpGate, number> = { short: 0.25, normal: 0.5, long: 1 };

/** How many steps a bar has at the rate: the slots the arpeggiator may play. */
export function arpSteps(meter: Meter, rate: ArpRate): StepCount {
  return stepCount(Math.floor(stepsPerBar(meter) / RATE_STEPS[rate]));
}

export interface ArpeggiateInput {
  readonly chord: VoicedChord;
  readonly meter: Meter;
  readonly settings: ArpSettings;
  readonly range: MidiRange;
  /** Draws the random notes of Random mode; the arrangement seeds it per bar. */
  readonly random: Random;
  /** Draws the riff of Invent mode; the arrangement seeds it with the part's seed alone. */
  readonly riffRandom: Random;
}

/** One bar of arpeggio notes for a chord. */
export function arpeggiate(input: ArpeggiateInput): readonly ArpNote[] {
  const { chord, meter, settings, range, random, riffRandom } = input;
  const tones = arpTones(chord, settings.octaves, range);
  const gap = RATE_STEPS[settings.rate];
  const length = duration(gap * GATE_FRACTION[settings.gate]);
  const slots = arpSteps(meter, settings.rate);

  const played = euclid(
    fittedHits(settings.hits, slots),
    slots,
    fittedRotate(settings.rotate, slots),
  )
    .map((hit, slot) => (hit ? slot : null))
    .filter((slot) => slot !== null);

  const sources = { random, riff: inventRiff(riffRandom, played.length) };

  return played.map((slot, place) => {
    const at = slot * gap;
    const index = toneIndex(settings.mode, tones.length, place, sources);
    const note = tones[index];

    if (note === undefined) {
      throw new RangeError(
        `No tone ${String(index)} among ${String(tones.length)} (${settings.mode})`,
      );
    }

    return {
      start: position(at),
      length,
      note,
      velocity: at % beatLength(meter) === 0 ? ARP_ACCENT_VELOCITY : ARP_VELOCITY,
    };
  });
}
