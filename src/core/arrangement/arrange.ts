import { arpeggiate } from '$core/arpeggio';
import type { ArpNote, ArpSettings } from '$core/arpeggio';
import { bassLine } from '$core/bass';
import type { BassNote, BassSettings } from '$core/bass';
import type { Key } from '$core/harmony';
import { seededRandom } from '$core/random';
import { BLOCK_VELOCITY } from '$core/rhythm';
import type { SoundInfo } from '$core/sound';
import { pitchName } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Meter, Position, Step, StepCount } from '$core/time';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import { chordPartEvents } from './chord-part';
import type { ChordPartInput } from './chord-part';
import { damped } from './damper';
import { drumEvents } from './drum-part';
import type { DrumPartInput } from './drum-part';
import { ARTICULATION, byStartPartPitch } from './events';
import type { NoteEvent, Sequence } from './events';

/** A loop position in an old sequence mapped to one in its replacement; null means no match. */
export type PositionMap = (position: Step) => Step | null;

/** What the arpeggiator plays: in which sound, with which settings. */
export interface ArpPartInput {
  readonly sound: SoundInfo;
  readonly settings: ArpSettings;
  /** Combined with each bar's index for the random notes; alone for Invent. */
  readonly seed: number;
}

/** What the bass plays: in which sound, with which settings. */
export interface BassPartInput {
  readonly sound: SoundInfo;
  readonly settings: BassSettings;
  /** Combined with each bar's index for Walking's draws. */
  readonly seed: number;
  /** Walking moves along its scale. */
  readonly key: Key;
}

const PREVIEW_BAR_FRACTION = 0.5;

/** How long a tapped chord sounds: half a bar. */
export function previewLength(meter: Meter): StepCount {
  return stepCount(stepsPerBar(meter) * PREVIEW_BAR_FRACTION);
}

function arpBar(
  notes: readonly ArpNote[],
  bar: number,
  meter: Meter,
  sound: SoundInfo,
): readonly NoteEvent[] {
  return notes.map((arp) => ({
    start: position(bar * stepsPerBar(meter) + arp.start),
    length: arp.length,
    pitch: arp.note.pitch,
    name: pitchName(arp.note.name, arp.note.pitch),
    velocity: arp.velocity,
    articulation: ARTICULATION,
    sound: sound.id,
    part: 'arp' as const,
  }));
}

function bassBar(
  notes: readonly BassNote[],
  bar: number,
  meter: Meter,
  sound: SoundInfo,
): readonly NoteEvent[] {
  return notes.map((bass) => ({
    start: position(bar * stepsPerBar(meter) + bass.step),
    length: duration(bass.length),
    pitch: bass.note.pitch,
    name: pitchName(bass.note.name, bass.note.pitch),
    velocity: bass.velocity,
    articulation: ARTICULATION,
    sound: sound.id,
    part: 'bass' as const,
  }));
}

/** What `arrangeProgression` needs: the chords and their voicings, one bar each. */
interface ArrangementInput {
  readonly chords: readonly VoicedChord[];
  readonly voicings: readonly (readonly VoicedNote[])[];
  readonly meter: Meter;
  /** Null plays no chord part. */
  readonly chordPart: ChordPartInput | null;
  readonly arp: ArpPartInput | null;
  /** Absent or null plays no bass. */
  readonly bass?: BassPartInput | null;
  /** Absent or null plays no drums. */
  readonly drums?: DrumPartInput | null;
}

function arpEvents(input: ArrangementInput, chord: VoicedChord, bar: number): readonly NoteEvent[] {
  const { meter, arp } = input;

  if (arp === null) return [];

  const notes = arpeggiate({
    chord,
    meter,
    settings: arp.settings,
    range: arp.sound.range,
    bar,
    random: seededRandom(arp.seed + bar),
    riffRandom: seededRandom(arp.seed),
  });

  return arpBar(notes, bar, meter, arp.sound);
}

/** The bass for the whole loop at once: a walking line leads from each bar into the next. */
function bassEvents(input: ArrangementInput): readonly NoteEvent[] {
  const { chords, meter, bass } = input;

  if (bass === undefined || bass === null) return [];

  const { key, settings, seed, sound } = bass;
  const bars = bassLine({ key, chords, meter, settings, range: sound.range, seed });

  return bars.flatMap((notes, bar) => bassBar(notes, bar, meter, sound));
}

/**
 * One bar per chord: its voicing played with the pattern, and the arpeggio of
 * the chord beside it, over the bass line and the drums. A part that is off has no events; the loop
 * keeps its length. The damper rule of ADR 0022 is applied to the result.
 */
export function arrangeProgression(input: ArrangementInput): Sequence {
  const { chords, voicings, meter, chordPart, drums = null } = input;

  if (chords.length !== voicings.length) {
    throw new RangeError(`${String(chords.length)} chords but ${String(voicings.length)} voicings`);
  }

  const events = [
    ...(chordPart === null ? [] : chordPartEvents(voicings, meter, chordPart)),
    ...chords.flatMap((chord, bar) => arpEvents(input, chord, bar)),
    ...bassEvents(input),
    ...(drums === null ? [] : drumEvents(drums, chords.length, meter)),
  ];

  return {
    events: damped(events.sort(byStartPartPitch)),
    length: stepCount(chords.length * stepsPerBar(meter)),
  };
}

function struck(
  notes: readonly VoicedNote[],
  at: Position,
  length: StepCount,
  sound: SoundInfo,
): readonly NoteEvent[] {
  return notes.map((note) => ({
    start: at,
    length: duration(length),
    pitch: note.pitch,
    name: pitchName(note.name, note.pitch),
    velocity: BLOCK_VELOCITY,
    articulation: ARTICULATION,
    sound: sound.id,
    part: 'chords' as const,
  }));
}

/** The notes once, struck together from the start, for half a bar. */
export function arrangePreview(input: {
  notes: readonly VoicedNote[];
  sound: SoundInfo;
  meter: Meter;
}): Sequence {
  const { notes, sound, meter } = input;
  const length = previewLength(meter);

  return { events: struck(notes, position(0), length, sound), length };
}

/** Two chords one after the other, each struck for half a bar: the first at step 0. */
export function arrangePair(input: {
  first: readonly VoicedNote[];
  second: readonly VoicedNote[];
  sound: SoundInfo;
  meter: Meter;
}): Sequence {
  const { first, second, sound, meter } = input;
  const length = previewLength(meter);

  return {
    events: [
      ...struck(first, position(0), length, sound),
      ...struck(second, position(length), length, sound),
    ],
    length: stepsPerBar(meter),
  };
}
