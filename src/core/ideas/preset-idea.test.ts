import { describe, expect, it } from 'vitest';

import { PRESETS } from '$core/presets';
import type { Preset } from '$core/presets';
import { PITCH_CLASSES } from '$core/theory';
import type { PitchClass } from '$core/theory';

import { presetIdea } from '.';
import { PLAYABLE, recipeOf } from './idea-fixtures';

function presetOf(id: string): Preset {
  const found = PRESETS.find((preset) => preset.id === id);

  if (found === undefined) throw new Error(`No preset ${id}`);

  return found;
}

const chords = (pattern: string, voicing: string, id: string | null = 'piano') => ({
  pattern,
  voicing,
  voiceLeading: true,
  sound: id,
});

const bass = (pattern: string, rhythm: string) => ({
  pattern,
  rhythm,
  outsideNotes: true,
  sound: 'bass',
  seed: 1,
});

const drums = (beat: string, sound: string) => ({ beat, seed: 1, bent: [], sound });

/** Spec section 5, one preset of each style: the values of its main recipe. */
const IN_STYLE = [
  [
    'axis',
    {
      swing: 50,
      recipe: 'bright-pop',
      drums: drums('rock', 'room'),
      scale: 'major',
      tempo: 112,
      chordKind: 'triad',
      chords: chords('boom-chick', 'close'),
      arp: {
        mode: 'threes',
        rate: '1/8',
        octaves: 1,
        gate: 'short',
        hits: 'all',
        rotate: 0,
        bars: 1,
        lift: true,
        sound: 'pluck',
        seed: 1,
      },
      bass: bass('root', 'push'),
    },
  ],
  [
    'mixolydian-rock',
    {
      swing: 50,
      recipe: 'driving-rock',
      drums: drums('rock', 'room'),
      scale: 'mixolydian',
      tempo: 136,
      chordKind: 'triad',
      chords: chords('pulse', 'open'),
      arp: null,
      bass: bass('root', 'eighths'),
    },
  ],
  [
    'two-five-one',
    {
      swing: 50,
      recipe: 'walking-trio',
      drums: drums('swing-ride', 'room'),
      scale: 'major',
      tempo: 136,
      chordKind: 'seventh',
      chords: chords('backbeat', 'open'),
      arp: null,
      bass: bass('walking', 'beat'),
    },
  ],
  [
    'neo-soul-walk',
    {
      swing: 58,
      recipe: 'slow-groove',
      drums: drums('boom-bap', 'dusty'),
      scale: 'major',
      tempo: 80,
      chordKind: 'seventh',
      chords: chords('pulse', 'close'),
      arp: null,
      bass: bass('octaves', 'push'),
    },
  ],
  [
    'late-night',
    {
      swing: 62,
      recipe: 'late-night-keys',
      drums: drums('boom-bap', 'dusty'),
      scale: 'major',
      tempo: 76,
      chordKind: 'seventh',
      chords: chords('ballad', 'open'),
      arp: null,
      bass: bass('root-fifth', 'held'),
    },
  ],
  [
    'anthem',
    {
      swing: 50,
      recipe: 'dance-arpeggio',
      drums: drums('four-on-the-floor', 'machine'),
      scale: 'minor',
      tempo: 126,
      chordKind: 'triad',
      chords: chords('block', 'open', 'pad'),
      arp: {
        mode: 'up-down',
        rate: '1/16',
        octaves: 2,
        gate: 'normal',
        hits: 'all',
        rotate: 0,
        bars: 1,
        lift: true,
        sound: 'pluck',
        seed: 1,
      },
      bass: bass('root', 'offbeat'),
    },
  ],
] as const;

describe('presetIdea', () => {
  const tonic = PITCH_CLASSES[2] as PitchClass;

  it.each(IN_STYLE)('plays %s in its style, with nothing drawn', (id, expected) => {
    const preset = presetOf(id);

    expect(presetIdea(preset, tonic, PLAYABLE)).toEqual({
      ...expected,
      recipe: recipeOf(expected.recipe),
      tonic,
      meter: '4/4',
      progression: preset.chords,
    });
  });

  it('gives Gospel triads in Slow groove', () => {
    const idea = presetIdea(presetOf('gospel'), tonic, PLAYABLE);

    expect([idea.recipe.id, idea.chordKind]).toEqual(['slow-groove', 'triad']);
  });

  it('leaves the default sounds with nothing to play', () => {
    const idea = presetIdea(presetOf('axis'), tonic, []);

    expect([idea.chords.sound, idea.arp?.sound, idea.bass?.sound]).toEqual([null, null, null]);
    expect(idea.drums.sound).toBeNull();
  });
});
