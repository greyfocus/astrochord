import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { PatternId, Strum } from '$core/rhythm';
import { soundId, velocity } from '$core/sound';
import { SEMITONES_PER_OCTAVE, midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';
import type { Meter, StepCount } from '$core/time';
import { voiceProgression } from '$core/voicing';
import { NO_SWING, swungSequence } from '$core/swing';

import { BARS_PER_LINE, printLayout } from '.';
import { TRIADS, sound } from './print-fixtures';
import type { PrintLayout, PrintLine } from '.';

/** Decimal places that hide a rounding error in an end. */
const PLACES = 6;

const CELLS: Readonly<Record<Part, StepCount>> = {
  chords: stepCount(16),
  arp: stepCount(24),
  bass: stepCount(16),
  drums: stepCount(16),
};

/** The names of the pitch classes used here. */
const NAMES: ReadonlyMap<number, string> = new Map([
  [1, 'C#'],
  [2, 'D'],
  [4, 'E'],
]);

function note(at: number, length: number, pitch = 60, part: Part = 'chords'): NoteEvent {
  return {
    start: position(at),
    length: duration(length),
    pitch: midi(pitch),
    name: pitchName(noteName(NAMES.get(pitch % SEMITONES_PER_OCTAVE) ?? 'C'), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part,
  };
}

const bars = (count: number, ...events: NoteEvent[]): Sequence => ({
  length: stepCount(count * 16),
  events,
});

const layout = (sequence: Sequence) => printLayout(sequence, '4/4', CELLS, NO_SWING);

/** Every semitone from `high` down to `low`. */
const down = (high: number, low: number) =>
  Array.from({ length: high - low + 1 }, (_, i) => high - i);

/** A part's notes on a line as "pitch from to". */
function notesOn(line: PrintLine | undefined, part: Part): readonly string[] {
  const roll = line?.rolls.find((r) => r.part === part);

  return (roll?.notes ?? []).map((n) => {
    return [n.pitch, n.from, Number(n.to.toFixed(PLACES))].join(' ');
  });
}

const barsOfLines = ({ lines }: PrintLayout) => lines.map((line) => [...line.bars, line.length]);

describe('printLayout', () => {
  it('puts four bars on a line', () => {
    expect(BARS_PER_LINE).toBe(4);
  });

  it.each([
    [1, 16, [[0, 16]]],
    [4, 64, [[0, 1, 2, 3, 64]]],
    [
      5,
      64,
      [
        [0, 1, 2, 3, 64],
        [4, 16],
      ],
    ],
    [
      16,
      64,
      [
        [0, 1, 2, 3, 64],
        [4, 5, 6, 7, 64],
        [8, 9, 10, 11, 64],
        [12, 13, 14, 15, 64],
      ],
    ],
  ])('lays out %i bars against a width of %i steps', (count, width, expected) => {
    const laid = layout(bars(count, note(0, 4)));

    expect(laid.width).toBe(width);
    expect(barsOfLines(laid)).toEqual(expected);
  });

  it('places each note from the start of its line, and cuts one that runs over', () => {
    const { lines } = layout(bars(9, note(4, 4), note(60, 8, 62), note(62, 72, 64)));

    expect(lines.map((line) => notesOn(line, 'chords'))).toEqual([
      ['60 4 8', '62 60 64', '64 62 64'],
      ['62 0 4', '64 0 64'],
      ['64 0 6'],
    ]);
  });

  /** Each piece on each line as "pitch", with a `<` or `>` where the line's end cuts it. */
  const cutsOf = ({ lines }: PrintLayout) =>
    lines.map((line) =>
      (line.rolls[0]?.notes ?? []).map(
        (n) => `${n.cutStart ? '<' : ''}${String(n.pitch)}${n.cutEnd ? '>' : ''}`,
      ),
    );

  it('says which starts and ends are cuts', () => {
    const laid = layout(bars(9, note(4, 4), note(60, 8, 62), note(62, 72, 64)));

    expect(cutsOf(laid)).toEqual([['60', '62>', '64>'], ['<62', '<64>'], ['<64']]);
  });

  it('does not take rounding at a line’s end for a cut', () => {
    const laid = layout(bars(5, note(60, 4.000_000_000_1), note(63.999_999_999_9, 2, 62)));

    expect(cutsOf(laid)).toEqual([['60'], ['62']]);
  });

  it('does not go on with a note that ends at a line’s end but for rounding', () => {
    const { lines } = layout(bars(5, note(60, 4.000_000_000_1), note(63.999_999_999_9, 2, 62)));

    expect(lines.map((line) => notesOn(line, 'chords'))).toEqual([['60 60 64'], ['62 0 2']]);
  });

  it('gives a roll to each part that plays, in the parts’ order, on every line', () => {
    const laid = layout(bars(5, note(0, 4, 40, 'bass'), note(0, 4, 72, 'chords')));

    expect([...laid.parts.keys()]).toEqual(['chords', 'bass']);
    expect(laid.lines.map((line) => line.rolls.map((roll) => roll.part))).toEqual([
      ['chords', 'bass'],
      ['chords', 'bass'],
    ]);
  });

  it('gives the drums a row for each drum that plays, in their order', () => {
    const hits = [36, 38, 37].map((pitch, at) => note(at, 1, pitch, 'drums'));

    expect(layout(bars(1, ...hits)).parts.get('drums')?.rows).toEqual([37, 38, 36]);
  });

  it('cuts the drums into lines too, each hit with how hard it is struck', () => {
    const struck = (at: number, loud: number): NoteEvent => ({
      ...note(at, 1, 36, 'drums'),
      velocity: velocity(loud),
    });
    const { lines } = layout(bars(5, struck(0, 1), struck(63, 0.42), struck(64, 0.78)));
    const hits = lines.map((line) =>
      line.rolls[0]?.notes.map((hit) => [hit.from, hit.to, hit.velocity]),
    );

    expect(hits).toEqual([
      [
        [0, 1, 1],
        [63, 64, 0.42],
      ],
      [[0, 1, 0.78]],
    ]);
  });

  it('takes a part’s rows and key names from the whole loop', () => {
    const { parts } = layout(bars(5, note(0, 4, 60), note(64, 4, 76), note(0, 4, 40, 'bass')));
    const chords = parts.get('chords');

    expect(chords?.rows).toEqual(down(77, 59));
    expect([...(chords?.names.keys() ?? [])]).toEqual([60, 76]);
    expect(chords?.paces).toEqual([]);
    expect(parts.get('bass')?.rows).toEqual(down(46, 35));
  });

  it('draws the lines of each part’s own cells, and one at the line’s end', () => {
    const [, second] = layout(bars(5, note(0, 4), note(0, 4, 72, 'arp'))).lines;
    const [chords, arp] = second?.rolls ?? [];

    expect(chords?.grid.map(({ at }) => at)).toEqual(Array.from({ length: 17 }, (_, i) => i));
    expect(chords?.grid.filter(({ line }) => line === 'count').map(({ at }) => at)).toEqual([
      4, 8, 12,
    ]);
    expect(chords?.grid.at(-1)).toEqual({ at: 16, line: 'bar' });
    expect(arp?.grid).toHaveLength(25);
    expect(arp?.grid[1]?.at).toBeCloseTo(2 / 3);
    expect(arp?.grid.at(-1)).toEqual({ at: 16, line: 'bar' });
  });

  it.each<[Meter, number[]]>([
    ['6/8', [6]],
    ['3/4', []],
  ])('draws a bar of %s in twelve sixteenths', (meter, halves) => {
    const sequence = { length: stepCount(12), events: [note(0, 4)] };
    const cells = { ...CELLS, chords: stepCount(12), arp: stepCount(12), bass: stepCount(12) };
    const [line] = printLayout(sequence, meter, cells, NO_SWING).lines;
    const grid = line?.rolls[0]?.grid ?? [];

    expect(line?.length).toBe(12);
    expect(grid.map(({ at }) => at)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(grid.filter((l) => l.line === 'half').map(({ at }) => at)).toEqual(halves);
    expect(grid.at(-1)).toEqual({ at: 12, line: 'bar' });
  });

  it('draws an arpeggio’s 1/32 notes, half a step apart', () => {
    const cells = { ...CELLS, arp: stepCount(32) };
    const [line] = printLayout(bars(1, note(0, 4, 72, 'arp')), '4/4', cells, NO_SWING).lines;
    const grid = line?.rolls[0]?.grid ?? [];

    expect(grid.map(({ at }) => at)).toEqual(Array.from({ length: 33 }, (_, i) => i / 2));
    expect(grid.filter((l) => l.line === 'count').map(({ at }) => at)).toEqual([4, 8, 12]);
    expect(grid.at(-1)).toEqual({ at: 16, line: 'bar' });
  });

  it('has no line and no part for a loop of nothing', () => {
    expect(layout(bars(0))).toEqual({ width: 0, parts: new Map(), lines: [] });
  });
});

/** C major in `count` bars, the chords in the given rhythm and no other part but those asked. */
function arranged(count: number, pattern: PatternId, strum: Strum, arp = false): Sequence {
  const chords = TRIADS.slice(0, 1).flatMap((chord) => Array.from({ length: count }, () => chord));
  const voicings = voiceProgression(chords, {
    style: 'close',
    voiceLeading: true,
    range: sound.range,
  });

  return arrangeProgression({
    chords,
    voicings,
    meter: '4/4',
    chordPart: { sound, pattern, strum },
    arp: arp ? { sound, settings: DEFAULT_ARP, seed: ARP_SEED } : null,
  });
}

describe('printLayout of an arranged loop', () => {
  it('shows a chord tied over bars 4 and 5 on both lines', () => {
    const { lines } = layout(arranged(5, 'tied', 'off'));

    expect(lines.map((line) => notesOn(line, 'chords'))).toEqual([
      ['60 0 64', '64 0 64', '67 0 64'],
      ['60 0 16', '64 0 16', '67 0 16'],
    ]);
  });

  it('leaves out a part that is off', () => {
    expect([...layout(arranged(1, 'block', 'off')).parts.keys()]).toEqual(['chords']);
    expect([...layout(arranged(1, 'block', 'off', true)).parts.keys()]).toEqual(['chords', 'arp']);
  });

  it('draws a strummed note where it sounds, and names the paces', () => {
    const laid = layout(arranged(1, 'block', 'slow'));

    expect(notesOn(laid.lines[0], 'chords')).toEqual(['60 0 16', '64 0.5 16', '67 1 16']);
    expect(laid.parts.get('chords')?.paces).toEqual(['slow']);
  });

  it('names the paces of every bar, slow first', () => {
    const paced = (at: number, pace: 'fast' | 'slow'): NoteEvent => ({
      ...note(at, 4),
      strum: { from: position(at), pace },
    });
    const { parts } = layout(bars(9, paced(0, 'fast'), paced(128, 'slow')));

    expect(parts.get('chords')?.paces).toEqual(['slow', 'fast']);
  });
});

describe('printLayout with swing', () => {
  const events = [note(0, 2), note(1, 1, 62, 'arp'), note(65, 1, 62, 'arp')];
  const swung = swungSequence(bars(5, ...events), 62, new Set());
  const { parts, lines } = printLayout(swung, '4/4', { ...CELLS, arp: stepCount(16) }, 62);
  const gridAt = (line: number, part: Part) =>
    lines[line]?.rolls.find((roll) => roll.part === part)?.grid.map(({ at }) => at) ?? [];

  it('moves the lines within a pair, on every line of bars, for a part that swings', () => {
    expect(gridAt(0, 'arp').slice(0, 5)).toEqual([0, 1.24, 2, 3.24, 4]);
    expect(gridAt(1, 'arp').slice(0, 5)).toEqual([0, 1.24, 2, 3.24, 4]);
    expect(gridAt(0, 'arp').at(-1)).toBe(64);
  });

  it('leaves the lines of a part that does not', () => {
    expect(gridAt(0, 'chords').slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  });

  it('says which parts swing, and by how much', () => {
    expect(parts.get('arp')?.swing).toBe(62);
    expect(parts.get('chords')?.swing).toBe(NO_SWING);
  });
});
