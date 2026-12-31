import { describe, expect, it } from 'vitest';

import { NO_SWING } from '$core/swing';

import { RECIPES } from '.';
import type { Recipe } from '.';
import { MAIN_RECIPES } from './recipes';

/** A cell's values, as the spec's table writes them. */
const or = (values: readonly (string | number)[]): string => values.join(' or ');

function arpCell(arp: Recipe['arp']): string {
  if (arp === null) return 'off';

  const settings = Object.entries(arp.settings).map(([name, value]) => `${name} ${String(value)}`);

  return `${arp.family}: ${or(arp.modes)}, ${settings.join(', ')}`;
}

function bassCell(bass: Recipe['bass']): string {
  return bass === null ? 'off' : `${bass.family}: ${or(bass.patterns)}, ${or(bass.rhythms)}`;
}

const chordsCell = ({ patterns, voicings, family }: Recipe['chords']): string =>
  `${or(patterns)}, ${or(voicings)}, ${family}`;

const drumsCell = ({ beats, family }: Recipe['drums']): string =>
  `${or(beats.map(({ beat }) => beat))}, ${family}`;

const swingsOf = (swings: readonly number[]): string =>
  or(swings.map((swing) => (swing === NO_SWING ? 'Off' : swing)));

/** One cell for beats that swing alike, else one for each beat. */
function swingCell({ beats }: Recipe['drums']): string {
  const cells = beats.map(({ swings }) => swingsOf(swings));

  return new Set(cells).size === 1
    ? String(cells[0])
    : beats.map(({ beat }, i) => `${beat}: ${String(cells[i])}`).join(', ');
}

const row = (recipe: Recipe): readonly string[] => [
  recipe.id,
  recipe.name,
  recipe.style,
  recipe.meter,
  `${String(recipe.tempo.low)}-${String(recipe.tempo.high)}`,
  or(recipe.scales),
  `${or(recipe.lengths)} ${recipe.chordKind}`,
  chordsCell(recipe.chords),
  arpCell(recipe.arp),
  bassCell(recipe.bass),
  drumsCell(recipe.drums),
  swingCell(recipe.drums),
];

/** Spec section 3, both tables, and section 8 of the drum spec for the last two columns. Walking has a rhythm of its own, so its cell holds the default. */
const TABLE = [
  [
    ...['bright-pop', 'Bright pop', 'pop', '4/4', '104-120', 'major or mixolydian', '4 or 8 triad'],
    'boom-chick, close, keys',
    'pluck: threes or stairs, rate 1/8, octaves 1, gate short',
    'bass: root, push',
    'rock or four-on-the-floor, acoustic-kit',
    'Off',
  ],
  [
    ...['slow-ballad', 'Slow ballad', 'pop', '4/4', '66-78', 'major or minor', '4 or 8 triad'],
    'ballad, spread, keys',
    'off',
    'bass: root, held',
    'sparse or half-time, acoustic-kit',
    'Off',
  ],
  [
    ...['driving-rock', 'Driving rock', 'rock', '4/4', '126-144'],
    ...['mixolydian or minor or major', '4 triad'],
    'pulse, open, keys',
    'off',
    'bass: root, eighths',
    'rock or half-time, acoustic-kit',
    'Off',
  ],
  [
    ...['slow-six-eight', 'Slow six-eight', 'rock', '6/8', '84-100', 'minor or major'],
    '4 or 8 triad',
    'broken, open, keys',
    'off',
    'bass: root-fifth, held',
    'shuffle or rock, acoustic-kit',
    'Off',
  ],
  [
    ...['walking-trio', 'Walking trio', 'jazz', '4/4', '120-150', 'major or minor or dorian'],
    '4 or 8 seventh',
    'backbeat, open, keys',
    'off',
    'bass: walking, beat',
    'swing-ride, acoustic-kit',
    'Off',
  ],
  [
    ...['jazz-waltz', 'Jazz waltz', 'jazz', '3/4', '132-160', 'major or dorian or lydian'],
    '4 or 8 seventh',
    'boom-chick, close, keys',
    'off',
    'bass: walking, beat',
    'swing-ride, acoustic-kit',
    'Off',
  ],
  [
    ...['slow-groove', 'Slow groove', 'soul', '4/4', '72-88', 'minor or dorian or major'],
    '2 or 4 seventh',
    'pulse, close, keys',
    'off',
    'bass: octaves, push',
    'boom-bap or funk, lofi-kit',
    '58 or 62',
  ],
  [
    ...['warm-pads', 'Warm pads', 'soul', '4/4', '84-98', 'major or mixolydian', '4 seventh'],
    'block, spread, pad',
    'keys: pedal or pinky, rate 1/8, octaves 1, gate long',
    'bass: root-fifth, push',
    'half-time or one-drop, electronic-kit',
    'Off',
  ],
  [
    ...['late-night-keys', 'Late-night keys', 'lofi', '4/4', '70-84', 'major or dorian'],
    '2 or 4 seventh',
    'ballad, open, keys',
    'off',
    'bass: root-fifth, held',
    'boom-bap or sparse, lofi-kit',
    'boom-bap: 62 or 58, sparse: Off',
  ],
  [
    ...['drifting-notes', 'Drifting notes', 'lofi', '4/4', '76-90', 'minor or lydian'],
    '4 seventh',
    'block, open, pad',
    'keys: invent, rate 1/8, hits 5, octaves 1, gate long, bars 4',
    'bass: root, held',
    'bossa or boom-bap, lofi-kit',
    '54 or 58',
  ],
  [
    ...['dance-arpeggio', 'Dance arpeggio', 'edm', '4/4', '122-132', 'minor or dorian'],
    '4 triad',
    'block, open, pad',
    'pluck: up-down or converge, rate 1/16, octaves 2, gate normal',
    'bass: root, offbeat',
    'four-on-the-floor, electronic-kit',
    'Off',
  ],
  [
    ...['club-stabs', 'Club stabs', 'edm', '4/4', '118-128', 'minor or phrygian', '2 or 4 triad'],
    'stabs, close, pluck',
    'off',
    'bass: octaves, eighths',
    'breakbeat or two-step or dembow, electronic-kit',
    'Off or 58',
  ],
];

const STYLES = ['pop', 'rock', 'jazz', 'soul', 'lofi', 'edm'] as const;

describe('RECIPES', () => {
  it("is the spec's table, in its order", () => {
    expect(RECIPES.map(row)).toEqual(TABLE);
  });

  it('has two recipes for each style', () => {
    for (const style of STYLES) {
      expect(RECIPES.filter((recipe) => recipe.style === style)).toHaveLength(2);
    }
  });

  it('has even tempos at both ends of every range', () => {
    for (const { tempo } of RECIPES) expect([tempo.low % 2, tempo.high % 2]).toEqual([0, 0]);
  });

  it.each(RECIPES.map((recipe) => [recipe.name, recipe] as const))(
    'leaves at least eight of another style and rhythm after %s',
    (_name, last) => {
      for (const pattern of last.chords.patterns) {
        const others = RECIPES.filter(
          ({ style, chords }) =>
            style !== last.style && chords.patterns.some((each) => each !== pattern),
        );

        expect(others.length).toBeGreaterThanOrEqual(8);
      }
    },
  );
});

describe('MAIN_RECIPES', () => {
  it("gives each style its main recipe and a preset's tempo", () => {
    expect(MAIN_RECIPES).toEqual({
      pop: { recipe: 'bright-pop', tempo: 112 },
      rock: { recipe: 'driving-rock', tempo: 136 },
      jazz: { recipe: 'walking-trio', tempo: 136 },
      soul: { recipe: 'slow-groove', tempo: 80 },
      lofi: { recipe: 'late-night-keys', tempo: 76 },
      edm: { recipe: 'dance-arpeggio', tempo: 126 },
    });
  });

  const mains = STYLES.map((style) => {
    const found = RECIPES.find((recipe) => recipe.id === MAIN_RECIPES[style].recipe);

    if (found === undefined) throw new Error(`No main recipe for ${style}`);

    return found;
  });

  it('names a recipe of the style, at a tempo in its range', () => {
    mains.forEach((recipe, i) => {
      const style = STYLES[i] as (typeof STYLES)[number];

      expect(recipe.style).toBe(style);
      expect(MAIN_RECIPES[style].tempo).toBeGreaterThanOrEqual(recipe.tempo.low);
      expect(MAIN_RECIPES[style].tempo).toBeLessThanOrEqual(recipe.tempo.high);
    });
  });

  it('differs between any two styles in two of rhythm, voicing, chord sound, arpeggio and bass', () => {
    const traits = mains.map(({ chords, arp, bass }) => [
      or(chords.patterns),
      or(chords.voicings),
      chords.family,
      arpCell(arp),
      bassCell(bass),
    ]);

    traits.forEach((one, i) => {
      for (const other of traits.slice(i + 1)) {
        const differing = one.filter((trait, at) => trait !== other[at]);

        expect(differing.length).toBeGreaterThanOrEqual(2);
      }
    });
  });
});
