import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { NoteEvent } from '$core/arrangement';
import { DEFAULT_BASS } from '$core/bass';
import { DEFAULT_DRUMS } from '$core/drums';
import { ideaLoop, resolveChord } from '$core/harmony';
import type { Chord, Key, LoopLength } from '$core/harmony';
import { seededRandom } from '$core/random';
import type { SoundFamily, SoundInfo } from '$core/sound';
import { PITCH_CLASSES, midi, tonicOf } from '$core/theory';
import { voiceProgression } from '$core/voicing';
import type { VoicingStyle } from '$core/voicing';

import { RECIPES } from '.';
import type { Recipe } from '.';
import { sound } from './idea-fixtures';

/** Every key with every cell of a recipe takes seconds on a slow machine, with coverage on. */
const EXHAUSTIVE_TIMEOUT_MS = 30_000;

/** The ranges of today's synthesised sounds, written out: core may not import playback. */
const RANGES: Readonly<Record<SoundFamily, readonly [number, number]>> = {
  keys: [36, 96],
  pad: [36, 84],
  pluck: [48, 96],
  bass: [28, 84],
  'acoustic-kit': [36, 51],
  'electronic-kit': [36, 51],
  'lofi-kit': [36, 51],
};

function soundOf(family: SoundFamily): SoundInfo {
  const [low, high] = RANGES[family];

  return sound(family, family, { low: midi(low), high: midi(high) });
}

function drumsOf({ drums }: Recipe) {
  return drums.beats.map((beat) => ({
    sound: soundOf(drums.family),
    settings: { ...DEFAULT_DRUMS, beat },
  }));
}

/** Every way the recipe's cells of one part can be filled. */
function arpsOf({ arp }: Recipe) {
  if (arp === null) return [null];

  return arp.modes.map((mode) => ({
    sound: soundOf(arp.family),
    settings: { ...DEFAULT_ARP, ...arp.settings, mode },
    seed: 1,
  }));
}

function bassesOf({ bass }: Recipe, key: Key) {
  if (bass === null) return [null];

  return bass.patterns.flatMap((pattern) =>
    bass.rhythms.map((rhythm) => ({
      sound: soundOf(bass.family),
      settings: { ...DEFAULT_BASS, pattern, rhythm },
      seed: 1,
      key,
    })),
  );
}

function arrangements(recipe: Recipe, key: Key, chords: readonly Chord[], style: VoicingStyle) {
  const chordSound = soundOf(recipe.chords.family);
  const voicings = voiceProgression(chords, {
    style,
    voiceLeading: true,
    range: chordSound.range,
  });

  return recipe.chords.patterns.flatMap((pattern) =>
    arpsOf(recipe).flatMap((arp) =>
      bassesOf(recipe, key).flatMap((bass) =>
        drumsOf(recipe).map((drums) =>
          arrangeProgression({
            chords,
            voicings,
            meter: recipe.meter,
            chordPart: { sound: chordSound, pattern },
            arp,
            bass,
            drums,
          }),
        ),
      ),
    ),
  );
}

function expectNotes(events: readonly NoteEvent[], recipe: Recipe): void {
  const parts = new Set(events.map((event) => event.part));
  const on = [
    'chords',
    ...(recipe.arp === null ? [] : ['arp']),
    ...(recipe.bass === null ? [] : ['bass']),
    'drums',
  ];

  expect([...parts].sort()).toEqual(on.sort());
}

const ROWS = RECIPES.flatMap((recipe) =>
  recipe.scales.flatMap((scale) =>
    recipe.lengths.map((length) => [recipe.name, scale, length, recipe] as const),
  ),
);

describe('every recipe', () => {
  it.each(ROWS)(
    '%s arranges in every key: %s, %i chords',
    (_name, scale, length: LoopLength, recipe) => {
      for (const pc of PITCH_CLASSES) {
        const key = { tonic: tonicOf(pc, scale), scale };
        const chords = ideaLoop(key, recipe.chordKind, length, seededRandom(pc)).map((ref) =>
          resolveChord(key, ref),
        );

        for (const style of recipe.chords.voicings) {
          for (const { events } of arrangements(recipe, key, chords, style)) {
            expectNotes(events, recipe);
          }
        }
      }
    },
    EXHAUSTIVE_TIMEOUT_MS,
  );
});
