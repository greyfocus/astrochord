import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { pattern } from '$core/rhythm';
import { soundId, velocity } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, pitchName, scaleChords } from '$core/theory';
import { duration, step } from '$core/time';
import type { VoicedNote } from '$core/voicing';

import { arrangeProgression } from '.';
import type { NoteEvent, Sequence } from '.';
import { damped } from './damper';

const sound: SoundInfo = {
  id: soundId('one'),
  name: 'One',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  character: 'For tests.',
  credit: null,
};

const second: SoundInfo = { ...sound, id: soundId('two') };

const [C, , , F] = scaleChords(noteName('C'), 'major', 'triad');

function note(name: string, pitch: number): VoicedNote {
  return { name: noteName(name), pitch: midi(pitch) };
}

function arrange(options: {
  chord: typeof C;
  voicing: readonly VoicedNote[];
  arpSound: SoundInfo | null;
  pattern?: 'block' | 'pulse';
}): Sequence {
  if (options.chord === undefined) throw new Error('no chord');

  return arrangeProgression({
    chords: [options.chord],
    voicings: [options.voicing],
    meter: '4/4',
    chordPart: { sound, pattern: options.pattern ?? 'block' },
    arp:
      options.arpSound === null
        ? null
        : { sound: options.arpSound, settings: DEFAULT_ARP, seed: ARP_SEED },
  });
}

const openC = [note('C', 60), note('G', 67), note('E', 76)];

function chordNote(sequence: Sequence, pitch: number) {
  return sequence.events.find((e) => e.part === 'chords' && e.pitch === pitch);
}

describe('the damper rule', () => {
  it('leaves a chord note the arpeggio also plays, in one sound', () => {
    const sequence = arrange({ chord: C, voicing: openC, arpSound: sound });

    expect(chordNote(sequence, 76)?.length).toBe(16);
    expect(chordNote(sequence, 60)?.length).toBe(16);
  });

  it('shortens nothing when the parts use different sounds', () => {
    const sequence = arrange({ chord: C, voicing: openC, arpSound: second });

    expect(chordNote(sequence, 76)?.length).toBe(16);
  });

  it('leaves repeated pulse chords unchanged', () => {
    const sequence = arrange({ chord: C, voicing: openC, arpSound: null, pattern: 'pulse' });
    const hits = pattern('pulse', '4/4').hits;

    expect(sequence.events.map((e) => e.length)).toEqual(
      hits.flatMap((h) => openC.map(() => h.length)),
    );
  });

  it('keeps both notes when both parts start one on the same step', () => {
    const voicing = [note('A', 69), note('C', 72), note('F', 77)];
    const sequence = arrange({ chord: F, voicing, arpSound: sound });
    const together = sequence.events.filter((e) => e.step === 0 && e.pitch === 77);

    expect(together.map((e) => e.part).sort()).toEqual(['arp', 'chords']);
  });

  it.each([
    ['struck together', 0],
    ['one after the other', 4],
  ])('keeps a held bass note and a chord note on its key, %s, whole', (_case, later) => {
    const on = (part: NoteEvent['part'], start: number, length: number): NoteEvent => ({
      step: step(start),
      length: duration(length),
      pitch: midi(40),
      name: pitchName(noteName('E'), midi(40)),
      velocity: velocity(0.8),
      articulation: 'sustain',
      sound: sound.id,
      part,
    });

    expect(damped([on('bass', 0, 16), on('chords', later, 8)]).map((e) => e.length)).toEqual([
      16, 8,
    ]);
  });

  it('damps a repeated pitch within a part', () => {
    const at = (start: number, length: number): NoteEvent => ({
      step: step(start),
      length: duration(length),
      pitch: midi(60),
      name: pitchName(noteName('C'), midi(60)),
      velocity: velocity(0.8),
      articulation: 'sustain',
      sound: sound.id,
      part: 'chords',
    });

    expect(damped([at(0, 4), at(2, 4)]).map((e) => e.length)).toEqual([2, 4]);
    expect(damped([at(0, 4), at(0, 6)]).map((e) => e.length)).toEqual([6]);
  });
});
