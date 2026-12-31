import { describe, expect, it } from 'vitest';

import { arrangeProgression } from '$core/arrangement';
import type { Part, Sequence } from '$core/arrangement';
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { ArpSettings } from '$core/arpeggio';
import type { PatternId } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, pitchName, scaleChords } from '$core/theory';
import { duration, position, stepCount, stepsPerBar, seconds } from '$core/time';
import { swungSequence } from '$core/swing';
import type { Swing } from '$core/swing';
import type { Meter } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { gridCells } from '.';

const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
  character: 'For tests.',
  family: 'keys',
  credit: null,
};

const [tonic] = scaleChords(noteName('C'), 'major', 'triad');

function sequenceOf(pattern: PatternId, arp?: ArpSettings): Sequence {
  if (tonic === undefined) throw new Error('no chord');

  return arrangeProgression({
    chords: [tonic],
    voicings: voiceProgression([tonic], {
      style: 'close',
      voiceLeading: false,
      range: sound.range,
    }),
    meter: '4/4',
    chordPart: { sound, pattern },
    arp:
      arp === undefined
        ? null
        : { sound: { ...sound, id: soundId('arp') }, settings: arp, seed: ARP_SEED },
  });
}

/** A bar in 4/4 on the grid of sixteenths. */
function cellsOf(sequence: Sequence, part: Part, bar: number) {
  return gridCells({ sequence, part, bar, meter: '4/4' }, stepsPerBar('4/4'));
}

describe('gridCells for the chord part', () => {
  it('shows a block chord as one accented whole start, then held steps', () => {
    const cells = cellsOf(sequenceOf('block'), 'chords', 0);

    expect(cells).toHaveLength(16);
    expect(cells[0]).toMatchObject({
      index: 0,
      kind: 'start',
      names: ['C3', 'E3', 'G3'],
      whole: true,
      accent: true,
    });
    expect(cells.slice(1).every((c) => c.kind === 'held' && c.names.length === 0)).toBe(true);
  });

  it('shows the bass alone, then the rest, then rests between hits', () => {
    const cells = cellsOf(sequenceOf('boom-chick'), 'chords', 0);

    expect(cells[0]).toMatchObject({ kind: 'start', names: ['C3'], whole: false });
    expect(cells[4]).toMatchObject({ kind: 'start', names: ['E3', 'G3'], whole: false });
    expect(cells[6]?.kind).toBe('rest');
  });

  it('shows the upper notes starting while the bass is held', () => {
    const cells = cellsOf(sequenceOf('ballad'), 'chords', 0);

    expect(cells[6]).toMatchObject({ kind: 'start' });
    expect(cells[6]?.names.length).toBeGreaterThan(0);
    expect(cells[6]?.whole).toBe(false);
  });

  it('is all rests for a bar past the end', () => {
    const cells = cellsOf(sequenceOf('block'), 'chords', 3);

    expect(cells.every((c) => c.kind === 'rest' && !c.accent && !c.whole)).toBe(true);
  });
});

describe('gridCells for the arpeggiator', () => {
  it('starts on every step at 1/16, even for short notes', () => {
    const cells = cellsOf(
      sequenceOf('block', { ...DEFAULT_ARP, rate: '1/16', gate: 'short' }),
      'arp',
      0,
    );

    expect(cells.every((c) => c.kind === 'start')).toBe(true);
  });

  it('leaves a rest where a 1/8 note has already ended', () => {
    const cells = cellsOf(sequenceOf('block', DEFAULT_ARP), 'arp', 0);

    expect(cells[0]).toMatchObject({ kind: 'start', names: ['C4'], whole: false, accent: true });
    expect(cells[1]?.kind).toBe('rest');
    expect(cells[2]).toMatchObject({ kind: 'start', accent: false });
  });
});

describe('gridCells for the bass', () => {
  it('starts a note on every beat and accents the first', () => {
    if (tonic === undefined) throw new Error('no chord');

    const sequence = arrangeProgression({
      chords: [tonic],
      voicings: [[]],
      meter: '4/4',
      chordPart: null,
      arp: null,
      bass: {
        sound,
        settings: DEFAULT_BASS,
        seed: BASS_SEED,
        key: { tonic: noteName('C'), scale: 'major' },
      },
    });
    const starts = cellsOf(sequence, 'bass', 0).filter((cell) => cell.kind === 'start');

    expect(starts.map((cell) => [cell.index, cell.accent])).toEqual([
      [0, true],
      [4, false],
      [8, false],
      [12, false],
    ]);
    // The test sound starts at C1, so the line lies an octave up.
    expect(starts[0]?.names).toEqual(['C2']);
  });
});

/**
 * One arpeggio note in each of the `cells` of every bar, at the times the arpeggiator computes:
 * one division each. Each lasts `length` cells.
 */
function everyCell(meter: Meter, cells: number, bars: number, length = 1): Sequence {
  const size = stepsPerBar(meter);
  const events = Array.from({ length: cells * bars }, (_, slot) => ({
    start: position((slot * size) / cells),
    length: duration((length * size) / cells),
    pitch: midi(60),
    name: pitchName(noteName('C'), midi(60)),
    velocity: 0.7,
    part: 'arp',
  }));

  return { length: stepCount(size * bars), events: events as unknown as Sequence['events'] };
}

describe('gridCells between the steps', () => {
  it.each([
    ['1/8T in 4/4', '4/4', 12],
    ['1/16T in 3/4', '3/4', 18],
    ['1/32 in 6/8', '6/8', 24],
  ] as const)('gives every cell its own start: %s', (_name, meter, cells) => {
    const sequence = everyCell(meter, cells, 16);

    for (const bar of [0, 15]) {
      const shown = gridCells({ sequence, part: 'arp', bar, meter }, stepCount(cells));

      expect(shown.map((cell) => cell.index)).toEqual([...Array(cells).keys()]);
      expect(shown.every((cell) => cell.kind === 'start' && cell.names.length === 1)).toBe(true);
    }
  });

  it('holds no cell when each note ends as the next starts', () => {
    const sequence = everyCell('4/4', 12, 2);
    const long = gridCells({ sequence, part: 'arp', bar: 1, meter: '4/4' }, stepCount(12));

    expect(long.filter((cell) => cell.kind === 'held')).toEqual([]);
  });

  it('holds the cells a note runs on into', () => {
    const whole = everyCell('4/4', 12, 1, 2);
    const sequence = { ...whole, events: whole.events.slice(1, 2) };
    const shown = gridCells({ sequence, part: 'arp', bar: 0, meter: '4/4' }, stepCount(12));

    expect(shown.slice(0, 4).map((cell) => cell.kind)).toEqual(['rest', 'start', 'held', 'rest']);
  });
});

/** G#3 struck in bar 1 and ringing into bar 2 as Ab3, with D4 struck there. */
function tiedSequence(struckInBar2: boolean): Sequence {
  const note = (start: number, length: number, pitch: number, letter: 'G#' | 'D') => ({
    start: position(start),
    length: duration(length),
    pitch: midi(pitch),
    name: pitchName(noteName(letter), midi(pitch)),
    velocity: 0.8,
    part: 'chords',
  });
  const events = [
    { ...note(0, 32, 68, 'G#'), ringsOn: [pitchName(noteName('Ab'), midi(68))] },
    ...(struckInBar2 ? [note(16, 16, 74, 'D')] : []),
  ];

  return { length: stepCount(32), events: events as unknown as Sequence['events'] };
}

describe('gridCells under a tie', () => {
  it('lists only what is struck, which is not the whole chord', () => {
    const cells = cellsOf(tiedSequence(true), 'chords', 1);

    expect(cells[0]).toMatchObject({ kind: 'start', names: ['D4'], whole: false });
    expect(cells.slice(1).every((cell) => cell.kind === 'held')).toBe(true);
  });

  it('holds every square of a bar with nothing struck', () => {
    const cells = cellsOf(tiedSequence(false), 'chords', 1);

    expect(cells.map((cell) => cell.kind)).toEqual(Array(16).fill('held'));
  });

  it('is whole where every note of the chord is struck', () => {
    const cells = cellsOf(tiedSequence(true), 'chords', 0);

    expect(cells[0]).toMatchObject({ names: ['G#3'], whole: true });
  });
});

describe('gridCells with swing', () => {
  /** Two notes, on the first and the fourth sixteenth, with a rest between them. */
  const notes = sequenceOf('block')
    .events.slice(0, 2)
    .map((event, at) => ({
      ...event,
      start: position(at * 3),
      length: duration(1),
    }));
  const straight: Sequence = { events: notes, length: stepCount(16) };

  it.each<[Swing, number]>([
    [54, 16],
    [62, 16],
    [66, 16],
    [66, 32],
  ])('keeps the straight squares at %i, on %i cells', (swing, cells) => {
    const swung = swungSequence(straight, swing, new Set());
    const shown = (sequence: Sequence) =>
      gridCells({ sequence, part: 'chords', bar: 0, meter: '4/4' }, stepCount(cells));

    expect(shown(swung)).toEqual(shown(straight));
  });
});
