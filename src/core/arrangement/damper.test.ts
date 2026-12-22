import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { pattern } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import type { VoicedNote } from '$core/voicing';

import { arrangeProgression } from '.';
import type { Sequence } from '.';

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

describe('the damper rule across the parts', () => {
  it('ends a chord note where the arpeggio plays the same pitch, in one sound', () => {
    const sequence = arrange({ chord: C, voicing: openC, arpSound: sound });

    expect(chordNote(sequence, 76)?.length).toBe(2);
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

  it('drops the chord note when both start on one step, and never leaves a length of 0', () => {
    const voicing = [note('A', 69), note('C', 72), note('F', 77)];
    const sequence = arrange({ chord: F, voicing, arpSound: sound });

    expect(chordNote(sequence, 77)).toBeUndefined();
    expect(sequence.events.find((e) => e.part === 'arp')?.pitch).toBe(77);
    expect(sequence.events.every((e) => e.length > 0)).toBe(true);
  });
});
