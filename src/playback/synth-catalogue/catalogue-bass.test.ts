import { describe, expect, it } from 'vitest';

import { BASS_PATTERNS, BASS_RHYTHMS, BASS_SEED, DEFAULT_BASS, bassLine } from '$core/bass';
import type { BassNote } from '$core/bass';
import { palette, resolveChord } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import { PRESETS } from '$core/presets';
import { pick, seededRandom } from '$core/random';
import type { SoundId, SoundInfo } from '$core/sound';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES, tonicOf } from '$core/theory';
import type { ScaleName } from '$core/theory';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';

import { SYNTH_CATALOGUE, SYNTH_SOUNDS } from '.';

const RANDOM_LOOPS = 50;
const LOOP_LENGTH = 8;

/** For the tests that go through every key or setting: slow with coverage on CI. */
const EXHAUSTIVE_TIMEOUT_MS = 30_000;

function soundOf(id: SoundId): SoundInfo {
  const found = SYNTH_SOUNDS.find((sound) => sound.id === id);

  if (found === undefined) throw new Error(`No sound ${id}`);

  return found;
}

const keysOf = (scale: ScaleName): readonly Key[] =>
  PITCH_CLASSES.map((pc) => ({ tonic: tonicOf(pc, scale), scale }));

/** Every chord of the key's palette, in both kinds, the borrowed ones included. */
const everyChord = (key: Key): readonly Chord[] =>
  CHORD_KINDS.flatMap((kind) => {
    const { diatonic, borrowed } = palette(key, kind);

    return [...diatonic, ...borrowed];
  });

/** The scale's presets and seeded random loops of the palette's chords, in one key. */
function loopsIn(key: Key): readonly (readonly Chord[])[] {
  const chords = everyChord(key);
  const random = seededRandom(1);
  const presets = PRESETS.filter((preset) => preset.scale === key.scale);

  return [
    ...presets.map((preset) => preset.chords.map((ref) => resolveChord(key, ref))),
    ...Array.from({ length: RANDOM_LOOPS }, () =>
      Array.from({ length: LOOP_LENGTH }, () => pick(random, chords)),
    ),
  ];
}

const lowest = (notes: readonly { readonly pitch: number }[]) =>
  Math.min(...notes.map((note) => note.pitch));

/** The bars whose bass root lies above the chord part's lowest note, described. */
function above(key: Key, chords: readonly Chord[]): string[] {
  const chordSound = soundOf(SYNTH_CATALOGUE.defaults.chords);
  const bars = bassLine({
    key,
    chords,
    meter: '4/4',
    settings: DEFAULT_BASS,
    range: soundOf(SYNTH_CATALOGUE.defaults.bass).range,
    seed: BASS_SEED,
  });

  return VOICING_STYLES.flatMap((style) =>
    [true, false].flatMap((voiceLeading) => {
      const voicings = voiceProgression(chords, { style, voiceLeading, range: chordSound.range });

      return chords.flatMap((chord, bar) => {
        const root = bars[bar]?.[0]?.note.pitch ?? Infinity;

        return root <= lowest(voicings[bar] ?? [])
          ? []
          : [`${key.tonic} ${chord.symbol} ${style} ${String(voiceLeading)}`];
      });
    }),
  );
}

describe('below the chords', () => {
  it.each(SCALE_NAMES)(
    'with the default sounds, in every %s key',
    (scale) => {
      const found = keysOf(scale).flatMap((key) =>
        loopsIn(key).flatMap((chords) => above(key, chords)),
      );

      expect(found).toEqual([]);
    },
    EXHAUSTIVE_TIMEOUT_MS,
  );
});

/** Every pattern in every rhythm; Walking once, as it has a rhythm of its own. */
const EVERY_WAY = BASS_PATTERNS.flatMap((pattern) =>
  (pattern === 'walking' ? [DEFAULT_BASS.rhythm] : BASS_RHYTHMS).map((rhythm) => ({
    ...DEFAULT_BASS,
    pattern,
    rhythm,
  })),
);

/** A loop of every chord of a key, in every key and scale, played every way. */
function everyLine(sound: SoundInfo): readonly BassNote[] {
  const keys = SCALE_NAMES.flatMap(keysOf);

  return keys.flatMap((key) => {
    const chords = everyChord(key);

    return EVERY_WAY.flatMap((settings) =>
      bassLine({
        key,
        chords,
        meter: '4/4',
        settings,
        range: sound.range,
        seed: BASS_SEED,
      }).flat(),
    );
  });
}

describe('in every sound', () => {
  it.each(SYNTH_SOUNDS)(
    '$name has the whole line within its range',
    (sound) => {
      const pitches = everyLine(sound).map((bass) => bass.note.pitch);

      // Not spread into Math.min: there are too many notes for one call's arguments.
      expect(pitches.reduce<number>((a, b) => Math.min(a, b), Infinity)).toBeGreaterThanOrEqual(
        sound.range.low,
      );
      expect(pitches.reduce<number>((a, b) => Math.max(a, b), -Infinity)).toBeLessThanOrEqual(
        sound.range.high,
      );
    },
    EXHAUSTIVE_TIMEOUT_MS,
  );
});
