import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { midi } from '$core/theory';
import type { MidiRange, ScaleChord } from '$core/theory';
import type { Meter } from '$core/time';

import { chordAt } from './arp-fixtures';
import { arpeggiate } from './arpeggiate';
import { arpRates } from './rates';
import { ARP_MODES, ARP_OCTAVES, DEFAULT_ARP, isSeeded } from './types';
import type { ArpHits, ArpMode, ArpSettings } from './types';

const SOFT_PAD: MidiRange = { low: midi(36), high: midi(84) };
const PLUCK: MidiRange = { low: midi(48), high: midi(96) };
/** The range of every sound: Electric piano, Soft pad, Pluck and Round bass. */
const RANGES: readonly MidiRange[] = [
  { low: midi(36), high: midi(96) },
  SOFT_PAD,
  PLUCK,
  { low: midi(28), high: midi(84) },
];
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

function pitches(given: Case, bar: number): number[] {
  return arpeggiate({
    chord: given.chord,
    meter: given.meter ?? '4/4',
    settings: { ...DEFAULT_ARP, bars: 4, ...given.settings },
    range: given.range ?? PLUCK,
    bar,
    random: seededRandom(1),
    riffRandom: seededRandom(1),
  }).map((n) => n.note.pitch);
}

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
    const settings = { mode: 'pedal', octaves: 3, rate: '1/16' } as const;
    const plain = pitches({ chord: BDIM, settings }, 0);
    const ending = pitches({ chord: BDIM, settings }, 1);

    expect(plain).toEqual([59, 62, 59, 65, 59, 71, 59, 74, 59, 77, 59, 83, 59, 86, 59, 89]);
    expect(ending).toEqual([59, 62, 59, 65, 59, 71, 59, 74, 59, 83, 59, 86, 59, 89, 59, 95]);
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

/** Rhythms with one note, few and all, some of which leave a half of the bar silent. */
const RHYTHMS: readonly { hits: ArpHits; rotate: number }[] = [
  { hits: 1, rotate: 0 },
  { hits: 2, rotate: 1 },
  { hits: 3, rotate: 2 },
  { hits: 5, rotate: 1 },
  { hits: 5, rotate: 3 },
  { hits: 'all', rotate: 0 },
];

/** Every chord, meter and range. */
const SETTINGS = CHORDS.flatMap((chord) =>
  METERS.flatMap((meter) => RANGES.map((range) => ({ chord, meter, range }))),
);

/** Every setting of an order that changes which notes play. */
function casesOf(mode: ArpMode): Required<Case>[] {
  const shapes = ARP_OCTAVES.flatMap((octaves) =>
    RHYTHMS.map((rhythm) => ({ mode, octaves, ...rhythm })),
  );

  return SETTINGS.flatMap((given) =>
    arpRates(given.meter).flatMap((rate) =>
      shapes.map((shape) => ({ ...given, settings: { ...shape, rate } })),
    ),
  );
}

const SECOND_PART_AT = { '4/4': 4, '3/4': 4, '6/8': 3 } as const;

/** Whether the second part of an eighths bar starts on the note before it. */
function repeats(given: Required<Case>, bar: number): boolean {
  const notes = pitches(given, bar);
  const split = SECOND_PART_AT[given.meter];

  return notes[split] === notes[split - 1];
}

/** What is wrong with a group of four bars; empty when nothing is. */
function faults(given: Required<Case>): string[] {
  const [idea = [], ending = [], contrast = [], last = []] = [0, 1, 2, 3].map((bar) =>
    pitches(given, bar),
  );
  const all = [idea, ending, contrast, last].map(String);
  const { low, high } = given.range;
  const plain = pitches({ ...given, settings: { ...given.settings, bars: 1 } }, 0);

  return [
    String(idea) === String(plain) ? '' : 'the idea is not the order’s own bar',
    new Set(all).size === 3 ? '' : 'the bars do not differ',
    all[3] === all[1] ? '' : 'the ending does not come back',
    [...ending, ...contrast].every((p) => p >= low && p <= high) ? '' : 'out of range',
  ].filter((fault) => fault !== '');
}

describe.each(ORDERS)('Lift in %s', (mode) => {
  it('varies the bars, within the range, for every setting', () => {
    const wrong = casesOf(mode)
      .map((given) => ({ given, wrong: faults(given) }))
      .filter((found) => found.wrong.length > 0);

    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('does not start a second part on the note before it', () => {
    const eighths = SETTINGS.flatMap((given) =>
      ARP_OCTAVES.map((octaves) => ({ ...given, settings: { mode, octaves } })),
    );
    const wrong = eighths.filter((given) => repeats(given, 1) || repeats(given, 2));

    expect(wrong).toEqual([]);
  });

  it('plays the first two bars at both lengths, and starts again after a group', () => {
    const at = (bars: 2 | 4, bar: number) => pitches({ chord: C, settings: { mode, bars } }, bar);

    expect([at(2, 0), at(2, 1)]).toEqual([at(4, 0), at(4, 1)]);
    expect(at(2, 2)).toEqual(at(2, 0));
    expect(at(4, 4)).toEqual(at(4, 0));
  });
});
