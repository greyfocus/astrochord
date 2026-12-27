import { describe, expect, it } from 'vitest';

import { CHORD_SEED, pattern } from '$core/rhythm';
import { pitchName } from '$core/theory';
import { METERS, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { arrangeProgression } from './arrange';
import type { NoteEvent } from './arrange';
import { degree, seventh, wide } from './arrange-fixtures';

const CHORDS = [degree(1), seventh(5)];
const VOICINGS = voiceProgression(CHORDS, {
  style: 'close',
  voiceLeading: false,
  range: wide.range,
});

function invented(meter: Meter, seed?: number): readonly NoteEvent[] {
  return arrangeProgression({
    chords: CHORDS,
    voicings: VOICINGS,
    meter,
    chordPart: { sound: wide, pattern: 'invent', ...(seed === undefined ? {} : { seed }) },
    arp: null,
  }).events;
}

type Names = readonly string[];

/** What each word of a hit means among the notes of a voicing, lowest first. */
const MEANING: Readonly<Record<string, (notes: Names) => Names>> = {
  '"bass"': (notes) => notes.slice(0, 1),
  '{"nth":1}': (notes) => notes.slice(1, 2),
  '{"nth":-1}': (notes) => notes.slice(-1),
  '"upper"': (notes) => notes.slice(1),
  '"outer"': (notes) => [...notes.slice(0, 1), ...notes.slice(-1)],
};

/** A strike as one string: its place in the bar, then each note with its own length. */
const strike = (at: number, notes: readonly { name: string; length: number }[]): string =>
  `${String(at)}: ${notes
    .map(({ name, length }) => `${name} for ${String(length)}`)
    .sort()
    .join(', ')}`;

/** The strikes a bar of the sequence has, in order. */
function played(events: readonly NoteEvent[], meter: Meter, bar: number): string[] {
  const size = stepsPerBar(meter);
  const own = events.filter((e) => Math.floor(e.start / size) === bar);

  return [...new Set(own.map((e) => e.start))].map((start) =>
    strike(
      start % size,
      own.filter((e) => e.start === start),
    ),
  );
}

/** The strikes the pattern's words ask of a bar's voicing. */
function asked(meter: Meter, seed: number, bar: number): string[] {
  const names = (VOICINGS[bar] ?? []).map((note) => pitchName(note.name, note.pitch));

  return pattern('invent', meter, seed).hits.map(({ step, length, voices }) =>
    strike(
      step,
      (MEANING[JSON.stringify(voices)]?.(names) ?? []).map((name) => ({ name, length })),
    ),
  );
}

describe.each(METERS)('Invent over two chords in %s', (meter) => {
  const events = invented(meter, 5);

  it('plays in every bar the same steps, lengths and words, over three notes and four', () => {
    expect(VOICINGS.map((voicing) => voicing.length)).toEqual([3, 4]);

    for (const bar of VOICINGS.keys()) {
      expect(played(events, meter, bar)).toEqual(asked(meter, 5, bar));
    }
  });

  it('is changed by the seed alone', () => {
    expect(invented(meter, 6)).not.toEqual(events);
    expect(invented(meter, 5)).toEqual(events);
    expect(invented(meter)).toEqual(invented(meter, CHORD_SEED));
  });
});

it('gives the first notes again after another time signature', () => {
  const first = invented('4/4', 5);

  expect(invented('3/4', 5)).not.toEqual(first);
  expect(invented('4/4', 5)).toEqual(first);
});
