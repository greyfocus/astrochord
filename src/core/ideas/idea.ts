/** A recipe turned into an idea: by the dice, or for a preset with the first of everything. */
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import { DEFAULT_DRUMS, DRUM_SEED } from '$core/drums';
import { ideaLoop } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import type { Preset, PresetStyle } from '$core/presets';
import { pick, randomSeed } from '$core/random';
import type { Random } from '$core/random';
import type { PatternId } from '$core/rhythm';
import type { SoundFamily, SoundId, SoundInfo } from '$core/sound';
import { PITCH_CLASSES, tonicOf } from '$core/theory';
import type { PitchClass } from '$core/theory';
import { bpm } from '$core/time';
import type { Bpm } from '$core/time';

import { MAIN_RECIPES, RECIPES } from './recipes';
import { familySounds } from './sounds';
import type { Idea, LastIdea, Recipe, RecipeId } from './types';

export interface IdeaDice {
  readonly random: Random;
  readonly last: LastIdea | null;
  /** The catalogue's sounds that can play without a download, in its order. */
  readonly playable: readonly SoundInfo[];
}

/** How a recipe's open choices are settled. */
interface Choices {
  readonly value: <T>(cell: readonly T[]) => T;
  /** Null when there is no sound of the family. */
  readonly sound: (family: SoundFamily) => SoundId | null;
  /** A new seed, or else the part's own default. */
  readonly seed: (fallback: number) => number;
}

/** What an idea takes from the dice or a preset, beside its recipe's parts. */
type Music = Pick<Idea, 'tonic' | 'scale' | 'tempo' | 'chordKind'> & {
  readonly progression: readonly ChordRef[];
  readonly patterns: readonly PatternId[];
};

function drawn(random: Random, playable: readonly SoundInfo[]): Choices {
  return {
    value: (cell) => pick(random, cell),
    sound: (family) => {
      const ids = familySounds(playable, family);

      return ids.length === 0 ? null : pick(random, ids);
    },
    seed: () => randomSeed(random),
  };
}

function first(playable: readonly SoundInfo[]): Choices {
  return {
    value: <T>(cell: readonly T[]) => cell[0] as T,
    sound: (family) => familySounds(playable, family)[0] ?? null,
    seed: (fallback) => fallback,
  };
}

function arpOf(arp: Recipe['arp'], choices: Choices): Idea['arp'] {
  if (arp === null) return null;

  return {
    ...DEFAULT_ARP,
    ...arp.settings,
    mode: choices.value(arp.modes),
    sound: choices.sound(arp.family),
    seed: choices.seed(ARP_SEED),
  };
}

function bassOf(bass: Recipe['bass'], choices: Choices): Idea['bass'] {
  if (bass === null) return null;

  return {
    ...DEFAULT_BASS,
    pattern: choices.value(bass.patterns),
    rhythm: choices.value(bass.rhythms),
    sound: choices.sound(bass.family),
    seed: choices.seed(BASS_SEED),
  };
}

/** The drums, and the swing that their beat comes with. */
function drumsOf(
  { beats, family }: Recipe['drums'],
  choices: Choices,
): Pick<Idea, 'drums' | 'swing'> {
  const { beat, swings } = choices.value(beats);
  const drums = {
    ...DEFAULT_DRUMS,
    beat,
    sound: choices.sound(family),
    seed: choices.seed(DRUM_SEED),
  };

  // Drawn after the drums' own values, which stay what they were before ideas had a swing.
  return { drums, swing: choices.value(swings) };
}

function ideaOf(recipe: Recipe, choices: Choices, music: Music): Idea {
  const { patterns, ...chosen } = music;

  return {
    recipe,
    meter: recipe.meter,
    ...chosen,
    chords: {
      pattern: choices.value(patterns),
      voicing: choices.value(recipe.chords.voicings),
      voiceLeading: true,
      sound: choices.sound(recipe.chords.family),
    },
    arp: arpOf(recipe.arp, choices),
    bass: bassOf(recipe.bass, choices),
    // Drawn last, so that the draws before are those of an idea without drums.
    ...drumsOf(recipe.drums, choices),
  };
}

/** Any even tempo of the range, each as likely as another. */
function drawnTempo({ low, high }: Recipe['tempo'], random: Random): Bpm {
  return bpm(low + 2 * Math.floor(random() * ((high - low) / 2 + 1)));
}

/** An idea from the recipe with everything drawn, its chord rhythm from the patterns given. */
function rolled(recipe: Recipe, patterns: readonly PatternId[], dice: IdeaDice): Idea {
  const { random, playable } = dice;
  const choices = drawn(random, playable);
  const tonic = pick(random, PITCH_CLASSES);
  const scale = choices.value(recipe.scales);
  const length = choices.value(recipe.lengths);
  const key = { tonic: tonicOf(tonic, scale), scale };

  return ideaOf(recipe, choices, {
    tonic,
    scale,
    tempo: drawnTempo(recipe.tempo, random),
    chordKind: recipe.chordKind,
    progression: ideaLoop(key, recipe.chordKind, length, random),
    patterns,
  });
}

function recipeOf(id: RecipeId): Recipe {
  return RECIPES.find((recipe) => recipe.id === id) as Recipe;
}

/**
 * New idea from the recipes of a table: never the last one's style or chord rhythm. Some recipe
 * of the table must be left.
 */
export function ideaFrom(table: readonly Recipe[], dice: IdeaDice): Idea {
  const { last, random } = dice;
  const lastStyle = last === null ? null : recipeOf(last.recipe).style;
  const unused = (recipe: Recipe): readonly PatternId[] =>
    recipe.chords.patterns.filter((pattern) => pattern !== last?.pattern);
  const recipe = pick(
    random,
    table.filter((each) => each.style !== lastStyle && unused(each).length > 0),
  );

  return rolled(recipe, unused(recipe), dice);
}

export function newIdea(dice: IdeaDice): Idea {
  return ideaFrom(RECIPES, dice);
}

/** An idea in the style, never from the last recipe used. */
export function styleIdea(style: PresetStyle, dice: IdeaDice): Idea {
  const recipe = pick(
    dice.random,
    RECIPES.filter((each) => each.style === style && each.id !== dice.last?.recipe),
  );

  return rolled(recipe, recipe.chords.patterns, dice);
}

/** The preset in its style's main recipe, with nothing drawn. */
export function presetIdea(
  preset: Preset,
  tonic: PitchClass,
  playable: readonly SoundInfo[],
): Idea {
  const main = MAIN_RECIPES[preset.style];
  const recipe = recipeOf(main.recipe);

  return ideaOf(recipe, first(playable), {
    tonic,
    scale: preset.scale,
    tempo: main.tempo,
    // A preset's chords are all of one kind.
    chordKind: preset.chords[0]?.seventh === true ? 'seventh' : 'triad',
    progression: preset.chords,
    patterns: recipe.chords.patterns,
  });
}
