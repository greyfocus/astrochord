import { expect, it } from 'vitest';
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { BASS_SEED } from '$core/bass';
import { CHORD_SEED } from '$core/rhythm';
import { DEFAULT_PARTS } from './index';

it('starts with a close block voicing, voice leading and the arpeggiator off', () => {
  expect(DEFAULT_PARTS).toEqual({
    chords: {
      on: true,
      voicing: 'close',
      voiceLeading: true,
      pattern: 'block',
      strum: 'off',
      sound: null,
      seed: CHORD_SEED,
    },
    arp: { ...DEFAULT_ARP, on: false, sound: null, seed: ARP_SEED },
    bass: {
      on: false,
      pattern: 'root',
      rhythm: 'beat',
      outsideNotes: true,
      sound: null,
      seed: BASS_SEED,
    },
    drums: { beat: 'rock', seed: 1, bent: [], on: false, sound: null },
    levels: { chords: 100, arp: 100, bass: 100, drums: 100 },
    shapes: { chords: 'natural', arp: 'natural', bass: 'natural' },
  });
});
