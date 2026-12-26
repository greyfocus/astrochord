import type { Random } from '$core/random';
import { velocity } from '$core/sound';
import { STEPS_PER_QUARTER, beatLength, duration, position, stepCount } from '$core/time';
import type { Meter, StepCount } from '$core/time';
import type { MidiRange } from '$core/theory';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import { euclid, fittedHits, fittedRotate } from './euclid';
import { liftedNotes } from './lift';
import { toneIndex } from './modes';
import { inventPhrase } from './phrase';
import { NOTES_PER_QUARTER, arpSteps, fittedRate } from './rates';
import { arpTones } from './tones';
import { isSeeded } from './types';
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

/** Where a bar's second part starts, in steps: on beat 3, or on the second beat of 6/8. */
const SECOND_PART: Record<Meter, StepCount> = {
  '4/4': stepCount(8),
  '3/4': stepCount(8),
  '6/8': stepCount(6),
};

/** The bar's slots that play, one slot for each note the rate has room for. */
function playedSlots(settings: ArpSettings, slots: StepCount): readonly number[] {
  const hits = euclid(
    fittedHits(settings.hits, slots),
    slots,
    fittedRotate(settings.rotate, slots),
  );

  return hits.map((hit, slot) => (hit ? slot : null)).filter((slot) => slot !== null);
}

/** The bar's notes, `before` of the `count` coming before its second part. */
function notesOf(input: ArpeggiateInput, count: number, before: number): readonly VoicedNote[] {
  const { settings, range } = input;
  const { mode, bars } = settings;
  const tones = arpTones(input.chord, settings.octaves, range);
  const sources = { random: input.random, riff: inventPhrase(input.riffRandom, count, bars) };
  const bar = input.bar % bars;
  const lifts = settings.lift && bars > 1 && !isSeeded(mode);
  const first = lifts ? 0 : bar * count;
  const places = Array.from({ length: count }, (_, i) =>
    toneIndex(mode, tones.length, first + i, sources),
  );

  if (lifts) return liftedNotes({ mode, places, before, bar, tones, range });

  return places.map((place) => {
    const note = tones[place];

    if (note === undefined) {
      throw new RangeError(`No tone ${String(place)} among ${String(tones.length)} (${mode})`);
    }

    return note;
  });
}

/**
 * One bar of arpeggio notes for a chord. Over a group of `settings.bars` bars, Invent and the
 * orders without Lift number their notes through, so that they carry on across its bar lines.
 */
export function arpeggiate(input: ArpeggiateInput): readonly ArpNote[] {
  const { meter, settings } = input;
  const notesPerQuarter = NOTES_PER_QUARTER[fittedRate(settings.rate, meter)];
  const length = duration((STEPS_PER_QUARTER * GATE_FRACTION[settings.gate]) / notesPerQuarter);
  /** A beat's slots, by which a note's number, and no fraction of a step, tells an accent. */
  const beatSlots = (beatLength(meter) * notesPerQuarter) / STEPS_PER_QUARTER;
  const played = playedSlots(settings, arpSteps(meter, settings.rate));
  const secondPart = (SECOND_PART[meter] * notesPerQuarter) / STEPS_PER_QUARTER;
  const before = played.filter((slot) => slot < secondPart).length;

  return notesOf(input, played.length, before).map((note, i) => {
    const slot = played[i] ?? 0;

    return {
      start: position((slot * STEPS_PER_QUARTER) / notesPerQuarter),
      length,
      note,
      velocity: slot % beatSlots === 0 ? ARP_ACCENT_VELOCITY : ARP_VELOCITY,
    };
  });
}
