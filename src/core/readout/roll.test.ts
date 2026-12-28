import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { NoteEvent, Sequence } from '$core/arrangement';
import type { PatternId } from '$core/rhythm';
import { soundId, velocity } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, pitchName, scaleChords } from '$core/theory';
import { duration, position, stepCount, seconds } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { keyNames, rollNames, rollRows } from '.';

function note(at: number, pitch: number, name = 'C'): NoteEvent {
  return {
    start: position(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'arp',
  };
}

function loop(...events: NoteEvent[]): Sequence {
  return { events, length: stepCount(16) };
}

/** One note a step at the given pitches, all named C3: rows do not depend on names. */
const atPitches = (...pitches: number[]): Sequence =>
  loop(...pitches.map((pitch, i) => ({ ...note(i, 60), pitch: midi(pitch) })));

describe('rollRows', () => {
  it('runs a semitone beyond the notes on each side', () => {
    expect(rollRows(atPitches(60, 76))).toEqual({ low: 59, high: 77 });
  });

  it('covers an octave at least, around a single pitch', () => {
    expect(rollRows(atPitches(60))).toEqual({ low: 55, high: 66 });
  });

  it('pads above first', () => {
    expect(rollRows(atPitches(60, 61))).toEqual({ low: 55, high: 66 });
    expect(rollRows(atPitches(60, 62))).toEqual({ low: 56, high: 67 });
  });

  it('stays within MIDI', () => {
    expect(rollRows(atPitches(0))).toEqual({ low: 0, high: 11 });
    expect(rollRows(atPitches(127))).toEqual({ low: 116, high: 127 });
    expect(rollRows(atPitches(0, 127))).toEqual({ low: 0, high: 127 });
  });

  it('gives null with no notes', () => {
    expect(rollRows(loop())).toBeNull();
  });
});

describe('keyNames', () => {
  it('spells a key the way most of its notes do', () => {
    const names = keyNames(loop(note(0, 65, 'F'), note(4, 65, 'E#'), note(8, 65, 'E#')), '4/4');

    expect([...names]).toEqual([[65, 'E#3']]);
  });

  it('takes the spelling that starts first on a tie', () => {
    expect(keyNames(loop(note(0, 65, 'E#'), note(4, 65, 'F')), '4/4').get(midi(65))).toBe('E#3');
    expect(keyNames(loop(note(0, 65, 'F'), note(4, 65, 'E#')), '4/4').get(midi(65))).toBe('F3');
  });

  it('counts a tied note once in each bar it rings through, as that bar spells it', () => {
    const sharp = { ...note(0, 68, 'G#'), length: duration(48) };
    const flat = pitchName(noteName('Ab'), midi(68));
    const sequence = { events: [{ ...sharp, ringsOn: [flat, flat] }], length: stepCount(48) };

    expect([...keyNames(sequence, '4/4')]).toEqual([[68, 'Ab3']]);
  });

  it('names only the keys that play', () => {
    const names = keyNames(loop(note(0, 60), note(1, 64, 'E')), '4/4');

    expect([...names]).toEqual([
      [60, 'C3'],
      [64, 'E3'],
    ]);
  });
});

/** Each event's places as "at name room". */
const places = (sequence: Sequence) =>
  rollNames(sequence, '4/4').map((of) => of.map((p) => [p.at, p.name, p.room].join(' ')));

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

/** C, F and G in the chord part's rhythm, with the arpeggio beside it. */
function arpeggiated(pattern: PatternId): Sequence {
  const chords = scaleChords(noteName('C'), 'major', 'triad').filter((chord) =>
    [1, 4, 5].includes(chord.degree),
  );

  return arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'close', voiceLeading: true, range: sound.range }),
    meter: '4/4',
    chordPart: { sound, pattern },
    arp: { sound, settings: DEFAULT_ARP, seed: ARP_SEED },
  });
}

describe('rollNames', () => {
  const room = (sequence: Sequence) =>
    rollNames(sequence, '4/4').map((of) => of.map((p) => p.room));

  it('counts to the next start at the pitch, else to the end of the loop', () => {
    expect(room(loop(note(0, 60), note(2, 64, 'E'), note(4, 60)))).toEqual([[4], [14], [12]]);
  });

  it('stops at the next start, not a later one', () => {
    expect(room(loop(note(0, 60), note(4, 60), note(8, 60)))).toEqual([[4], [4], [8]]);
  });

  it('counts between starts that lie between steps', () => {
    const at = (start: number) => ({ ...note(0, 60), start: position(start) });

    expect(rollNames(loop(at(0), at(4 / 3)), '4/4')[0]?.[0]?.room).toBeCloseTo(4 / 3, 9);
  });

  it('names a tied note again at each bar line, with room to the next name on its row', () => {
    const flat = pitchName(noteName('Ab'), midi(68));
    const tiedNote = {
      ...note(4, 68, 'G#'),
      length: duration(28),
      ringsOn: [flat],
    };
    const later = { ...note(40, 68, 'Ab'), length: duration(8) };
    const sequence = { events: [tiedNote, later], length: stepCount(48) };

    expect(places(sequence)).toEqual([['4 G#3 12', '16 Ab3 24'], ['40 Ab3 8']]);
  });

  it.each<PatternId>(['block', 'pulse', 'stabs', 'boom-chick', 'broken', 'ballad'])(
    'gives each note of a %s loop one place, with room to the next start at its pitch',
    (pattern) => {
      const sequence = arpeggiated(pattern);
      const { events, length } = sequence;
      const expected = events.map((event) => {
        const later = events.filter((e) => e.pitch === event.pitch && e.start > event.start);

        return [Math.min(length, ...later.map((e) => e.start)) - event.start];
      });

      expect(room(sequence)).toEqual(expected);
    },
  );

  it('is empty with no notes', () => {
    expect(rollNames(loop(), '4/4')).toEqual([]);
  });
});
