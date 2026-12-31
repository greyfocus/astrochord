/** The recipes of the New idea dice, spec section 3, as data. */
import { DEFAULT_BASS } from '$core/bass';
import { EIGHT_CHORDS, FOUR_CHORDS } from '$core/harmony';
import type { PresetStyle } from '$core/presets';
import { bpm } from '$core/time';
import type { Bpm } from '$core/time';

import { RECIPE_DRUMS } from './recipe-drums';
import type { Recipe, RecipeId } from './types';

/** Walking has a rhythm of its own; this one is what another bass pattern would then play. */
const RHYTHM_AFTER_WALKING = DEFAULT_BASS.rhythm;

/** All but the drums, which `recipe-drums.ts` holds. In the spec's order: two for each style. */
const PITCHED: readonly Omit<Recipe, 'drums'>[] = [
  {
    id: 'bright-pop',
    name: 'Bright pop',
    style: 'pop',
    meter: '4/4',
    tempo: { low: bpm(104), high: bpm(120) },
    scales: ['major', 'mixolydian'],
    chordKind: 'triad',
    lengths: [FOUR_CHORDS, EIGHT_CHORDS],
    chords: { patterns: ['boom-chick'], voicings: ['close'], family: 'keys' },
    arp: {
      modes: ['threes', 'stairs'],
      settings: { rate: '1/8', octaves: 1, gate: 'short' },
      family: 'pluck',
    },
    bass: { patterns: ['root'], rhythms: ['push'], family: 'bass' },
  },
  {
    id: 'slow-ballad',
    name: 'Slow ballad',
    style: 'pop',
    meter: '4/4',
    tempo: { low: bpm(66), high: bpm(78) },
    scales: ['major', 'minor'],
    chordKind: 'triad',
    lengths: [FOUR_CHORDS, EIGHT_CHORDS],
    chords: { patterns: ['ballad'], voicings: ['spread'], family: 'keys' },
    arp: null,
    bass: { patterns: ['root'], rhythms: ['held'], family: 'bass' },
  },
  {
    id: 'driving-rock',
    name: 'Driving rock',
    style: 'rock',
    meter: '4/4',
    tempo: { low: bpm(126), high: bpm(144) },
    scales: ['mixolydian', 'minor', 'major'],
    chordKind: 'triad',
    lengths: [FOUR_CHORDS],
    chords: { patterns: ['pulse'], voicings: ['open'], family: 'keys' },
    arp: null,
    bass: { patterns: ['root'], rhythms: ['eighths'], family: 'bass' },
  },
  {
    id: 'slow-six-eight',
    name: 'Slow six-eight',
    style: 'rock',
    meter: '6/8',
    tempo: { low: bpm(84), high: bpm(100) },
    scales: ['minor', 'major'],
    chordKind: 'triad',
    lengths: [FOUR_CHORDS, EIGHT_CHORDS],
    chords: { patterns: ['broken'], voicings: ['open'], family: 'keys' },
    arp: null,
    bass: { patterns: ['root-fifth'], rhythms: ['held'], family: 'bass' },
  },
  {
    id: 'walking-trio',
    name: 'Walking trio',
    style: 'jazz',
    meter: '4/4',
    tempo: { low: bpm(120), high: bpm(150) },
    scales: ['major', 'minor', 'dorian'],
    chordKind: 'seventh',
    lengths: [FOUR_CHORDS, EIGHT_CHORDS],
    chords: { patterns: ['backbeat'], voicings: ['open'], family: 'keys' },
    arp: null,
    bass: { patterns: ['walking'], rhythms: [RHYTHM_AFTER_WALKING], family: 'bass' },
  },
  {
    id: 'jazz-waltz',
    name: 'Jazz waltz',
    style: 'jazz',
    meter: '3/4',
    tempo: { low: bpm(132), high: bpm(160) },
    scales: ['major', 'dorian', 'lydian'],
    chordKind: 'seventh',
    lengths: [FOUR_CHORDS, EIGHT_CHORDS],
    chords: { patterns: ['boom-chick'], voicings: ['close'], family: 'keys' },
    arp: null,
    bass: { patterns: ['walking'], rhythms: [RHYTHM_AFTER_WALKING], family: 'bass' },
  },
  {
    id: 'slow-groove',
    name: 'Slow groove',
    style: 'soul',
    meter: '4/4',
    tempo: { low: bpm(72), high: bpm(88) },
    scales: ['minor', 'dorian', 'major'],
    chordKind: 'seventh',
    lengths: [2, FOUR_CHORDS],
    chords: { patterns: ['pulse'], voicings: ['close'], family: 'keys' },
    arp: null,
    bass: { patterns: ['octaves'], rhythms: ['push'], family: 'bass' },
  },
  {
    id: 'warm-pads',
    name: 'Warm pads',
    style: 'soul',
    meter: '4/4',
    tempo: { low: bpm(84), high: bpm(98) },
    scales: ['major', 'mixolydian'],
    chordKind: 'seventh',
    lengths: [FOUR_CHORDS],
    chords: { patterns: ['block'], voicings: ['spread'], family: 'pad' },
    arp: {
      modes: ['pedal', 'pinky'],
      settings: { rate: '1/8', octaves: 1, gate: 'long' },
      family: 'keys',
    },
    bass: { patterns: ['root-fifth'], rhythms: ['push'], family: 'bass' },
  },
  {
    id: 'late-night-keys',
    name: 'Late-night keys',
    style: 'lofi',
    meter: '4/4',
    tempo: { low: bpm(70), high: bpm(84) },
    scales: ['major', 'dorian'],
    chordKind: 'seventh',
    lengths: [2, FOUR_CHORDS],
    chords: { patterns: ['ballad'], voicings: ['open'], family: 'keys' },
    arp: null,
    bass: { patterns: ['root-fifth'], rhythms: ['held'], family: 'bass' },
  },
  {
    id: 'drifting-notes',
    name: 'Drifting notes',
    style: 'lofi',
    meter: '4/4',
    tempo: { low: bpm(76), high: bpm(90) },
    scales: ['minor', 'lydian'],
    chordKind: 'seventh',
    lengths: [FOUR_CHORDS],
    chords: { patterns: ['block'], voicings: ['open'], family: 'pad' },
    arp: {
      modes: ['invent'],
      settings: { rate: '1/8', hits: 5, octaves: 1, gate: 'long', bars: 4 },
      family: 'keys',
    },
    bass: { patterns: ['root'], rhythms: ['held'], family: 'bass' },
  },
  {
    id: 'dance-arpeggio',
    name: 'Dance arpeggio',
    style: 'edm',
    meter: '4/4',
    tempo: { low: bpm(122), high: bpm(132) },
    scales: ['minor', 'dorian'],
    chordKind: 'triad',
    lengths: [FOUR_CHORDS],
    chords: { patterns: ['block'], voicings: ['open'], family: 'pad' },
    arp: {
      modes: ['up-down', 'converge'],
      settings: { rate: '1/16', octaves: 2, gate: 'normal' },
      family: 'pluck',
    },
    bass: { patterns: ['root'], rhythms: ['offbeat'], family: 'bass' },
  },
  {
    id: 'club-stabs',
    name: 'Club stabs',
    style: 'edm',
    meter: '4/4',
    tempo: { low: bpm(118), high: bpm(128) },
    scales: ['minor', 'phrygian'],
    chordKind: 'triad',
    lengths: [2, FOUR_CHORDS],
    chords: { patterns: ['stabs'], voicings: ['close'], family: 'pluck' },
    arp: null,
    bass: { patterns: ['octaves'], rhythms: ['eighths'], family: 'bass' },
  },
];

export const RECIPES: readonly Recipe[] = PITCHED.map((recipe) => ({
  ...recipe,
  drums: RECIPE_DRUMS[recipe.id],
}));

/** Each style's main recipe, and the tempo a preset plays it at. */
export const MAIN_RECIPES: Readonly<
  Record<PresetStyle, { readonly recipe: RecipeId; readonly tempo: Bpm }>
> = {
  pop: { recipe: 'bright-pop', tempo: bpm(112) },
  rock: { recipe: 'driving-rock', tempo: bpm(136) },
  jazz: { recipe: 'walking-trio', tempo: bpm(136) },
  soul: { recipe: 'slow-groove', tempo: bpm(80) },
  lofi: { recipe: 'late-night-keys', tempo: bpm(76) },
  edm: { recipe: 'dance-arpeggio', tempo: bpm(126) },
};
