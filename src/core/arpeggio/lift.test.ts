import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { midi } from '$core/theory';
import type { MidiRange, ScaleChord } from '$core/theory';
import type { Meter } from '$core/time';

import { chordAt } from './arp-fixtures';
import { arpeggiate } from './arpeggiate';
import { arpRates } from './rates';
import { ARP_MODES, ARP_OCTAVES, DEFAULT_ARP, isSeeded } from './types';
import type { ArpHits, ArpMode, ArpNote, ArpSettings } from './types';

const SOFT_PAD: MidiRange = { low: midi(36), high: midi(84) };
const PLUCK: MidiRange = { low: midi(48), high: midi(96) };
/** The tight ranges. Electric piano and Round bass end as high as these, and reach lower. */
const RANGES: readonly MidiRange[] = [SOFT_PAD, PLUCK];
const METERS: readonly Meter[] = ['4/4', '3/4', '6/8'];
const ORDERS = ARP_MODES.filter((mode) => !isSeeded(mode));

const C = chordAt('C', 'triad', 1);
const DM = chordAt('C', 'triad', 2);
const BDIM = chordAt('C', 'triad', 7);
const CMAJ7 = chordAt('C', 'seventh', 1);
const CHORDS = [
  C,
  DM,
  BDIM,
  CMAJ7,
  chordAt('C', 'seventh', 2),
  chordAt('C', 'seventh', 7),
] as const;

interface Case {
  readonly chord: ScaleChord;
  readonly settings: Partial<ArpSettings>;
  readonly meter?: Meter;
  readonly range?: MidiRange;
}

function played(given: Case, bar: number): readonly ArpNote[] {
  return arpeggiate({
    chord: given.chord,
    meter: given.meter ?? '4/4',
    settings: { ...DEFAULT_ARP, bars: 4, ...given.settings },
    range: given.range ?? PLUCK,
    bar,
    random: seededRandom(1),
    riffRandom: seededRandom(1),
  });
}

const pitches = (given: Case, bar: number): number[] => played(given, bar).map((n) => n.note.pitch);

/** The bars' notes as letters, each followed by ' for every octave above the arpeggio's first. */
function letters(given: Case, bars = 4): string[] {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  return Array.from({ length: bars }, (_, bar) =>
    pitches(given, bar)
      .map((p) => `${names[p % 12] ?? ''}${"'".repeat(Math.floor(p / 12) - 6)}`)
      .join(' '),
  );
}

describe('Lift', () => {
  it('raises the ending, and starts the contrast high', () => {
    expect(letters({ chord: CMAJ7, settings: {} })).toEqual([
      'C E G B C E G B',
      "C E G B E G B C'",
      "G B C' E' E G B C'",
      "C E G B E G B C'",
    ]);
  });

  it('lifts each bar’s own chord', () => {
    const loop = [C, chordAt('C', 'triad', 6), chordAt('C', 'triad', 4), chordAt('C', 'triad', 5)];

    expect(loop.map((chord, bar) => letters({ chord, settings: {} })[bar])).toEqual([
      'C E G C E G C E',
      "A C' E' A E' A' C' E'",
      // Lifted by 1, the second part would start on the C that the first ends on.
      "C' F' A' C' A C' F A",
      "G B D' G D' G' B D'",
    ]);
  });

  it('starts the second part on beat 3 of 3/4 and the second beat of 6/8', () => {
    expect(letters({ chord: C, settings: {}, meter: '3/4' })[1]).toBe("C E G C G C'");
    expect(letters({ chord: C, settings: {}, meter: '6/8' })[1]).toBe("C E G E G C'");
  });

  it('counts triplets by their own places', () => {
    expect(letters({ chord: C, settings: { rate: '1/8T' } })[1]).toBe("C E G C E G E G C' E G C'");
  });

  it('keeps the pedal’s low note', () => {
    const settings = { mode: 'pedal' } as const;

    expect(letters({ chord: C, settings })).toEqual([
      'C E C G C E C G',
      "C E C G C G C C'",
      "C C' C E' C G C C'",
      "C E C G C G C C'",
    ]);
  });

  it('lifts the pedal’s low note where its part has no other', () => {
    const settings = { mode: 'pedal', rate: '1/4' } as const;

    // By 2, as by 1 it would repeat the E.
    expect(letters({ chord: C, settings, meter: '3/4' }, 2)).toEqual(['C E C', 'C E G']);
  });

  it('lifts the end of the stairs by two', () => {
    expect(letters({ chord: CMAJ7, settings: { mode: 'stairs' } }, 2)).toEqual([
      'C E G E G B G B',
      "C E G E C' E' C' E'",
    ]);
  });

  it('gives both parts a note when half the bar is silent', () => {
    const settings = { hits: 2 } as const;

    expect(letters({ chord: C, settings })).toEqual(['C E', 'C G', 'G E', 'C G']);
  });

  it('lifts a lone note bar by bar', () => {
    expect(letters({ chord: C, settings: { hits: 1 } })).toEqual(['C', 'E', 'G', 'E']);
  });

  it('plays a part that passes the range’s top an octave lower, whole', () => {
    const range = SOFT_PAD;

    expect(pitches({ chord: DM, settings: {}, range }, 0)).toEqual([
      74, 77, 81, 74, 77, 81, 74, 77,
    ]);
    expect(pitches({ chord: DM, settings: {}, range }, 2)).toEqual([
      69, 74, 77, 69, 77, 81, 74, 77,
    ]);
  });

  it('lowers only the notes past the top where a whole bar would pass the bottom', () => {
    const settings = { mode: 'pedal', octaves: 3, rate: '1/32' } as const;
    const low = 59;
    // The last note of the first part would be 98; an octave lower, the bar would start at 47.
    const others = [71, 74, 77, 83, 86, 89, 95, 86, 65, 71, 74, 77, 83, 86, 89, 95];

    expect(pitches({ chord: BDIM, settings }, 2)).toEqual(others.flatMap((other) => [low, other]));
  });
});

describe('where Lift does nothing', () => {
  it.each(ORDERS)('at one bar, in %s', (mode) => {
    const play = (lift: boolean) => pitches({ chord: C, settings: { mode, bars: 1, lift } }, 3);

    expect(play(true)).toEqual(play(false));
  });

  it.each(['random', 'invent'] as const)('in %s', (mode) => {
    const play = (lift: boolean) =>
      [0, 1, 2, 3].map((bar) => pitches({ chord: C, settings: { mode, lift } }, bar));

    expect(play(true)).toEqual(play(false));
  });
});

/** A choice of rhythms, with one note, few and all, some of which leave a half of the bar silent. */
const RHYTHMS: readonly { hits: ArpHits; rotate: number }[] = [
  { hits: 1, rotate: 0 },
  { hits: 2, rotate: 1 },
  { hits: 3, rotate: 2 },
  { hits: 5, rotate: 1 },
  { hits: 5, rotate: 3 },
  { hits: 'all', rotate: 0 },
];

/** An order in every chord, range, rate and octave count, with each of the rhythms. */
function casesOf(mode: ArpMode, meter: Meter): Required<Case>[] {
  const shapes = ARP_OCTAVES.flatMap((octaves) =>
    RHYTHMS.map((rhythm) => ({ mode, octaves, ...rhythm })),
  );
  const settings = arpRates(meter).flatMap((rate) => shapes.map((shape) => ({ ...shape, rate })));

  return CHORDS.flatMap((chord) =>
    RANGES.flatMap((range) => settings.map((s) => ({ chord, meter, range, settings: s }))),
  );
}

/** Where the second part starts, in steps. */
const SECOND_PART_AT = { '4/4': 8, '3/4': 8, '6/8': 6 } as const;

/** Whether the second part of a bar starts on the note before it. */
function repeats(notes: readonly ArpNote[], meter: Meter): boolean {
  const before = notes.filter((n) => n.start < SECOND_PART_AT[meter]).length;
  const split = Math.min(Math.max(before, 1), notes.length - 1);

  return notes.length > 1 && notes[split]?.note.pitch === notes[split - 1]?.note.pitch;
}

/** What is wrong with a group of four bars; empty when nothing is. */
function faults(given: Required<Case>): string[] {
  const group = [0, 1, 2, 3].map((bar) => played(given, bar));
  const bars = group.map((notes) => notes.map((n) => n.note.pitch));
  const [idea, ending, , last] = bars.map(String);
  const { low, high } = given.range;
  const plain = pitches({ ...given, settings: { ...given.settings, bars: 1 } }, 0);
  const found = {
    'the idea is not the order’s own bar': idea !== String(plain),
    'the bars do not differ': new Set(bars.map(String)).size !== 3,
    'the ending does not come back': last !== ending,
    'a note is out of range': bars.flat().some((p) => p < low || p > high),
    // The idea is the order's own, which may repeat a note there.
    'a second part starts on the note before it': group
      .slice(1)
      .some((notes) => repeats(notes, given.meter)),
  };

  return Object.entries(found).flatMap(([fault, is]) => (is ? [fault] : []));
}

describe.each(ORDERS)('Lift in %s', (mode) => {
  // By meter, so that no single test is long on a slow machine.
  it.each(METERS)(
    'varies the bars of %s, in range, with no repeat between their parts',
    (meter) => {
      const wrong = casesOf(mode, meter)
        .map((given) => ({ given, wrong: faults(given) }))
        .filter((found) => found.wrong.length > 0);

      expect(wrong.slice(0, 3)).toEqual([]);
    },
  );

  it('plays the first two bars at both lengths, and starts again after a group', () => {
    const at = (bars: 2 | 4, bar: number) => pitches({ chord: C, settings: { mode, bars } }, bar);

    expect([at(2, 0), at(2, 1)]).toEqual([at(4, 0), at(4, 1)]);
    expect(at(2, 2)).toEqual(at(2, 0));
    expect(at(4, 4)).toEqual(at(4, 0));
  });
});
