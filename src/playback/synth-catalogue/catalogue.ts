import { midi } from '$core/theory';
import { soundId, type SoundInfo } from '$core/sound';
import type { SoundCatalogue } from '$core/arrangement';

export const ELECTRIC_PIANO = soundId('electric-piano');
export const SOFT_PAD = soundId('soft-pad');
export const PLUCK = soundId('pluck');

function synthSound(sound: Pick<SoundInfo, 'id' | 'name' | 'character' | 'range'>): SoundInfo {
  return {
    ...sound,
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    credit: null,
  };
}

export const SYNTH_SOUNDS: readonly SoundInfo[] = [
  synthSound({
    id: ELECTRIC_PIANO,
    name: 'Electric piano',
    character: 'Warm and bell-like, for chords.',
    range: { low: midi(36), high: midi(96) },
  }),
  synthSound({
    id: SOFT_PAD,
    name: 'Soft pad',
    character: 'Slow and airy, a wash behind the music.',
    range: { low: midi(36), high: midi(84) },
  }),
  synthSound({
    id: PLUCK,
    name: 'Pluck',
    character: 'Short and bright, for arpeggios.',
    range: { low: midi(48), high: midi(96) },
  }),
];

export const SYNTH_CATALOGUE: SoundCatalogue = {
  sounds: SYNTH_SOUNDS,
  defaults: { chords: ELECTRIC_PIANO, arp: PLUCK },
  fallback: ELECTRIC_PIANO,
};
