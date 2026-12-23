import type { Key } from '$core/harmony';
import { velocity } from '$core/sound';
import { SEMITONES_PER_OCTAVE, midi, pitchClass } from '$core/theory';
import type { MidiRange } from '$core/theory';
import type { Meter } from '$core/time';
import { semitonesUp } from '$core/voicing';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import { bassHits } from './hits';
import type { BassHit, BassTone } from './hits';
import { rootPitch, shiftIntoRange } from './register';
import type { BassNote, BassSettings } from './types';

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

function barOf(
  hits: readonly BassHit[],
  tones: Readonly<Record<BassTone, VoicedNote>>,
): readonly BassNote[] {
  return hits.map(({ step, length, tone }, place) => ({
    step,
    length,
    velocity: place === 0 ? ACCENT_VELOCITY : SOFT_VELOCITY,
    note: tones[tone],
  }));
}

/** The bass line of a loop: one bar of notes for each chord. */
export function bassLine(input: BassLineInput): readonly (readonly BassNote[])[] {
  const { chords, meter, settings, range } = input;
  const { pattern, rhythm } = settings;

  if (pattern === 'walking') throw new Error('Walking lines are not written yet');

  const hits = bassHits(pattern, rhythm, meter);
  const shift = shiftIntoRange(range);

  return chords.map((chord) => barOf(hits, tonesOf(chord, shift)));
}
