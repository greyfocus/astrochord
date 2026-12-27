import type { Key } from '$core/harmony';
import { seededRandom } from '$core/random';
import { velocity } from '$core/sound';
import { SEMITONES_PER_OCTAVE, midi, pitchClass } from '$core/theory';
import type { MidiRange } from '$core/theory';
import type { Meter } from '$core/time';
import { semitonesUp } from '$core/voicing';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import { bassHits } from './hits';
import type { BassTone, Spot } from './hits';
import { rootPitch, shiftIntoRange } from './register';
import { keyScale } from './scale';
import type { BassNote, BassSettings } from './types';
import { WALKING_SPOTS, drawLine, walkingLines } from './walking';

/** The first note of a bar; the step grid marks it. */
const ACCENT_VELOCITY = velocity(0.85);
const SOFT_VELOCITY = velocity(0.7);

export interface BassLineInput {
  readonly key: Key;
  readonly chords: readonly VoicedChord[];
  readonly meter: Meter;
  readonly settings: BassSettings;
  readonly range: MidiRange;
  readonly seed: number;
}

/** The chord's tones in the bass register, moved up by `shift` semitones; the fifth lies above the root. */
function tonesOf(chord: VoicedChord, shift: number): Readonly<Record<BassTone, VoicedNote>> {
  const [root, , fifth] = chord.notes;
  const low = rootPitch(root) + shift;

  return {
    root: { name: root, pitch: midi(low) },
    fifth: { name: fifth, pitch: midi(low + semitonesUp(low, pitchClass(fifth))) },
    octave: { name: root, pitch: midi(low + SEMITONES_PER_OCTAVE) },
  };
}

/** One bar: a note at each spot. */
function barOf(spots: readonly Spot[], notes: readonly VoicedNote[]): readonly BassNote[] {
  return spots.map(({ step, length }, place) => ({
    step,
    length,
    velocity: place === 0 ? ACCENT_VELOCITY : SOFT_VELOCITY,
    note: notes[place] as VoicedNote,
  }));
}

/** A drawn line for each bar, leading to the chord after it; the last leads to the first. */
function walkingBars(input: BassLineInput): readonly (readonly BassNote[])[] {
  const { key, chords, meter, settings, range, seed } = input;
  const { outsideNotes } = settings;
  const shift = shiftIntoRange(range);
  const ofKey = keyScale(key);

  return chords.map((chord, bar) => {
    const next = chords[(bar + 1) % chords.length] as VoicedChord;
    const lines = walkingLines({ key, chord, next, meter, outsideNotes, ofKey });
    // The seed belongs to the bar's place, so a change elsewhere leaves this line alone.
    const line = drawLine(lines, seededRandom(seed + bar));

    return barOf(
      WALKING_SPOTS[meter],
      line.map(({ name, pitch }) => ({ name, pitch: midi(pitch + shift) })),
    );
  });
}

/** The bass line of a loop: one bar of notes for each chord. */
export function bassLine(input: BassLineInput): readonly (readonly BassNote[])[] {
  const { chords, meter, settings, range } = input;
  const { pattern, rhythm } = settings;

  if (pattern === 'walking') return walkingBars(input);

  const hits = bassHits(pattern, rhythm, meter);
  const shift = shiftIntoRange(range);

  return chords.map((chord) => {
    const tones = tonesOf(chord, shift);

    return barOf(
      hits,
      hits.map((hit) => tones[hit.tone]),
    );
  });
}
