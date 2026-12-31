/** Loops with every part, drawn at random from the app's own settings, for tests of swing. */
import { ARP_GATES, ARP_MODES, ARP_RATES, ARP_SEED, DEFAULT_ARP, inTriplets } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { Part, Sequence } from '$core/arrangement';
import { BASS_PATTERNS, BASS_RHYTHMS, BASS_SEED, DEFAULT_BASS } from '$core/bass';
import { BEAT_IDS, DEFAULT_DRUMS, beatInTriplets } from '$core/drums';
import { pick } from '$core/random';
import type { Random } from '$core/random';
import { PATTERN_IDS, STRUMS } from '$core/rhythm';
import { swungSequence } from '$core/swing';
import type { Swing } from '$core/swing';
import { noteName, scaleChords } from '$core/theory';
import { METERS } from '$core/time';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';

import { TEST_BASS, TEST_KIT, TEST_SOUND, TEST_SOUND_2 } from './doubles';

const KEY = { tonic: noteName('C'), scale: 'major' } as const;
const CHORDS = scaleChords(KEY.tonic, KEY.scale, 'triad');
const BARS = { fewest: 1, some: 2, most: 3 };

/** What each part of a loop plays, each drawn on its own. */
const DRAW = {
  chords: (random: Random) => ({ pattern: pick(random, PATTERN_IDS), strum: pick(random, STRUMS) }),
  arp: (random: Random) => ({
    ...DEFAULT_ARP,
    mode: pick(random, ARP_MODES),
    rate: pick(random, ARP_RATES),
    gate: pick(random, ARP_GATES),
  }),
  bass: (random: Random) => ({
    ...DEFAULT_BASS,
    pattern: pick(random, BASS_PATTERNS),
    rhythm: pick(random, BASS_RHYTHMS),
  }),
  drums: (random: Random) => ({ ...DEFAULT_DRUMS, beat: pick(random, BEAT_IDS) }),
  voicing: (random: Random) => ({ style: pick(random, VOICING_STYLES) }),
  sounds: (random: Random) => ({
    chords: pick(random, [TEST_SOUND, TEST_SOUND_2]),
    arp: pick(random, [TEST_SOUND, TEST_SOUND_2]),
    bass: pick(random, [TEST_BASS, TEST_SOUND]),
  }),
};

type Draw = typeof DRAW;

type Choices = { readonly [K in keyof Draw]: ReturnType<Draw[K]> };

export interface RandomSong extends Choices {
  readonly degrees: readonly number[];
  readonly meter: (typeof METERS)[number];
  readonly drumsOn: boolean;
}

const KINDS = ['chords', 'arp', 'bass', 'drums', 'voicing', 'sounds'] as const;

export function randomSong(random: Random): RandomSong {
  const bars = pick(random, Object.values(BARS));

  return {
    degrees: Array.from({ length: bars }, () => pick(random, [...CHORDS.keys()])),
    meter: pick(random, METERS),
    drumsOn: true,
    chords: DRAW.chords(random),
    arp: DRAW.arp(random),
    bass: DRAW.bass(random),
    drums: DRAW.drums(random),
    voicing: DRAW.voicing(random),
    sounds: DRAW.sounds(random),
  };
}

/** The song with one thing drawn again. */
export function redrawn(song: RandomSong, random: Random): RandomSong {
  const kind = pick(random, KINDS);

  return { ...song, drumsOn: true, [kind]: DRAW[kind](random) };
}

/** The song arranged, and swung last. */
export function arranged(song: RandomSong, swing: Swing): Sequence {
  const { meter, arp, drums, sounds } = song;
  const chords = song.degrees.flatMap((degree) => CHORDS[degree] ?? []);
  const still = new Set<Part>();

  if (inTriplets(arp.rate, meter)) still.add('arp');

  if (beatInTriplets(drums, meter)) still.add('drums');

  const straight = arrangeProgression({
    chords,
    voicings: voiceProgression(chords, {
      style: song.voicing.style,
      voiceLeading: false,
      range: TEST_SOUND.range,
    }),
    meter,
    chordPart: { sound: sounds.chords, ...song.chords },
    arp: { sound: sounds.arp, settings: arp, seed: ARP_SEED },
    bass: { sound: sounds.bass, settings: song.bass, seed: BASS_SEED, key: KEY },
    drums: song.drumsOn ? { sound: TEST_KIT, settings: drums } : null,
  });

  return swungSequence(straight, swing, still);
}
