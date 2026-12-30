import { midi } from '$core/theory';
import { seconds } from '$core/time';
import { soundId, type SoundInfo } from '$core/sound';
import type { SoundCatalogue } from '$core/arrangement';

export const ELECTRIC_PIANO = soundId('electric-piano');
export const SOFT_PAD = soundId('soft-pad');
export const PLUCK = soundId('pluck');
export const ROUND_BASS = soundId('round-bass');
export const ROOM_KIT = soundId('room-kit');
export const MACHINE_KIT = soundId('machine-kit');
export const DUSTY_KIT = soundId('dusty-kit');

function synthSound(
  sound: Pick<SoundInfo, 'id' | 'name' | 'character' | 'family' | 'range' | 'envelope'>,
): SoundInfo {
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
    family: 'keys',
    range: { low: midi(36), high: midi(96) },
    envelope: {
      attack: seconds(0.005),
      decay: seconds(0.8),
      sustain: 0.35,
      release: seconds(1.2),
    },
  }),
  synthSound({
    id: SOFT_PAD,
    name: 'Soft pad',
    character: 'Slow and airy, a wash behind the music.',
    family: 'pad',
    range: { low: midi(36), high: midi(84) },
    // The sustain matches the electric piano's held level.
    envelope: {
      attack: seconds(0.6),
      decay: seconds(0.4),
      sustain: 0.35,
      release: seconds(1.5),
    },
  }),
  synthSound({
    id: PLUCK,
    name: 'Pluck',
    character: 'Short and bright, for arpeggios.',
    family: 'pluck',
    range: { low: midi(48), high: midi(96) },
    envelope: {
      attack: seconds(0.002),
      decay: seconds(0.25),
      sustain: 0,
      release: seconds(0.15),
    },
  }),
  synthSound({
    id: ROUND_BASS,
    name: 'Round bass',
    character: 'Round and warm, for bass lines.',
    family: 'bass',
    // Higher than a bass needs, so that the chords and the arpeggiator can play it too.
    range: { low: midi(28), high: midi(84) },
    // A short release, so that one low note does not ring into the next.
    envelope: {
      attack: seconds(0.008),
      decay: seconds(0.4),
      sustain: 0.5,
      release: seconds(0.12),
    },
  }),
];

/** A kit's hits ring out by themselves: one quick fall, for the page to draw (ADR 0038). */
const KIT_FALL: SoundInfo['envelope'] = {
  attack: seconds(0.001),
  decay: seconds(0.3),
  sustain: 0,
  release: seconds(0.1),
};

/** From the kick's key to the ride's. */
function synthKit(kit: Pick<SoundInfo, 'id' | 'name' | 'character' | 'family'>): SoundInfo {
  return synthSound({ ...kit, range: { low: midi(36), high: midi(51) }, envelope: KIT_FALL });
}

export const SYNTH_KITS: readonly SoundInfo[] = [
  synthKit({
    id: ROOM_KIT,
    name: 'Room kit',
    character: 'Dry and natural, for rock, pop and jazz.',
    family: 'acoustic-kit',
  }),
  synthKit({
    id: MACHINE_KIT,
    name: 'Machine kit',
    character: 'Deep and crisp, for dance and R&B.',
    family: 'electronic-kit',
  }),
  synthKit({
    id: DUSTY_KIT,
    name: 'Dusty kit',
    character: 'Short and muffled, for lo-fi and hip-hop.',
    family: 'lofi-kit',
  }),
];

export const SYNTH_CATALOGUE: SoundCatalogue = {
  sounds: [...SYNTH_SOUNDS, ...SYNTH_KITS],
  defaults: { chords: ELECTRIC_PIANO, arp: PLUCK, bass: ROUND_BASS, drums: ROOM_KIT },
  fallback: ELECTRIC_PIANO,
};
