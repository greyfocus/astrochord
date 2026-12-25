import type { Random } from '$core/random';
import { velocity } from '$core/sound';
import { STEPS_PER_QUARTER, beatLength, duration, position } from '$core/time';
import type { Meter } from '$core/time';
import type { MidiRange } from '$core/theory';
import type { VoicedChord } from '$core/voicing';

import { euclid, fittedHits, fittedRotate } from './euclid';
import { toneIndex } from './modes';
import { inventPhrase } from './phrase';
import { NOTES_PER_QUARTER, arpSteps, fittedRate } from './rates';
import { arpTones } from './tones';
import type { ArpGate, ArpNote, ArpSettings } from './types';

/**
 * The default seed of the arpeggiator: the arrangement combines it with each bar's index
 * for the random notes, and uses it alone for the riff or phrase of Invent.
 */
export const ARP_SEED = 1;

const ARP_VELOCITY = velocity(0.7);
const ARP_ACCENT_VELOCITY = velocity(0.8);

/** The part of the time between notes that a note sounds. */
const GATE_FRACTION: Record<ArpGate, number> = { short: 0.25, normal: 0.5, long: 1 };

export interface ArpeggiateInput {
  readonly chord: VoicedChord;
  readonly meter: Meter;
  readonly settings: ArpSettings;
  readonly range: MidiRange;
  /** The bar's place in the loop, from 0. */
  readonly bar: number;
  /** Draws the random notes of Random mode; the arrangement seeds it per bar. */
  readonly random: Random;
  /** Draws the riff or phrase of Invent mode; the arrangement seeds it with the part's seed alone. */
  readonly riffRandom: Random;
}

/**
 * One bar of arpeggio notes for a chord. Notes are numbered through each group of
 * `settings.bars` bars, so the orders and Invent carry on across its bar lines.
 */
export function arpeggiate(input: ArpeggiateInput): readonly ArpNote[] {
  const { chord, meter, settings, range, random, riffRandom } = input;
  const tones = arpTones(chord, settings.octaves, range);
  const notesPerQuarter = NOTES_PER_QUARTER[fittedRate(settings.rate, meter)];
  const length = duration((STEPS_PER_QUARTER * GATE_FRACTION[settings.gate]) / notesPerQuarter);
  /** A beat's slots, by which a note's number, and no fraction of a step, tells an accent. */
  const beatSlots = (beatLength(meter) * notesPerQuarter) / STEPS_PER_QUARTER;
  const slots = arpSteps(meter, settings.rate);

  const played = euclid(
    fittedHits(settings.hits, slots),
    slots,
    fittedRotate(settings.rotate, slots),
  )
    .map((hit, slot) => (hit ? slot : null))
    .filter((slot) => slot !== null);

  const sources = { random, riff: inventPhrase(riffRandom, played.length, settings.bars) };
  const first = (input.bar % settings.bars) * played.length;

  return played.map((slot, place) => {
    const index = toneIndex(settings.mode, tones.length, first + place, sources);
    const note = tones[index];

    if (note === undefined) {
      throw new RangeError(
        `No tone ${String(index)} among ${String(tones.length)} (${settings.mode})`,
      );
    }

    return {
      start: position((slot * STEPS_PER_QUARTER) / notesPerQuarter),
      length,
      note,
      velocity: slot % beatSlots === 0 ? ARP_ACCENT_VELOCITY : ARP_VELOCITY,
    };
  });
}
