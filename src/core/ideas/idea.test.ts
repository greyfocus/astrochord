import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import type { SoundInfo } from '$core/sound';
import { DEFAULT_ARP } from '$core/arpeggio';
import { DEFAULT_BASS } from '$core/bass';
import { PITCH_CLASSES } from '$core/theory';

import { RECIPES, newIdea, styleIdea } from '.';
import type { Idea, LastIdea, Recipe } from '.';
import { ideaFrom } from './idea';
import { PLAYABLE, recipeOf } from './idea-fixtures';

/** A recipe's own draws are checked over this many ideas, enough for every value to come up. */
const DRAWS = 150;
/** 2,000 ideas in a row, in runs short enough for a test each. */
const RUNS = Array.from({ length: 20 }, (_, run) => run);
const RUN_LENGTH = 100;
const SEEDS = Array.from({ length: 40 }, (_, seed) => seed);

const lastOf = (idea: Idea): LastIdea => ({ recipe: idea.recipe.id, pattern: idea.chords.pattern });

/** Ideas one after another, each told what the one before was. */
function chain(count: number, random: Random, next: typeof newIdea): readonly Idea[] {
  const ideas: Idea[] = [];
  let last: LastIdea | null = null;

  for (let i = 0; i < count; i += 1) {
    const idea = next({ random, last, playable: PLAYABLE });

    ideas.push(idea);
    last = lastOf(idea);
  }

  return ideas;
}

const set = <T>(values: readonly T[]): Set<T> => new Set(values);

describe('newIdea', () => {
  it('gives equal ideas for the same seed', () => {
    const roll = () => newIdea({ random: seededRandom(3), last: null, playable: PLAYABLE });

    expect(roll()).toEqual(roll());
  });

  it.each(SEEDS)('draws the drums and the swing after everything else, seed %i', (seed) => {
    // The beat, the kit, the seed and the swing.
    const drumDraws = 4;
    let calls = 0;
    const roll = (random: Random) => newIdea({ random, last: null, playable: PLAYABLE });
    const counted = seededRandom(seed);
    const { drums, swing, ...rest } = roll(() => {
      calls += 1;

      return counted();
    });
    const replayed = seededRandom(seed);
    let left = calls - drumDraws;
    const other = roll(() => {
      const value = replayed();

      left -= 1;

      return left >= 0 ? value : (value + 0.5) % 1;
    });

    expect(other.drums.seed).not.toBe(drums.seed);
    expect({ ...other, drums, swing }).toEqual({ ...rest, drums, swing });
  });

  it.each(SEEDS)('draws the swing last, after the drums’ seed, seed %i', (seed) => {
    let calls = 0;
    const roll = (random: Random) => newIdea({ random, last: null, playable: PLAYABLE });
    const counted = seededRandom(seed);
    const idea = roll(() => {
      calls += 1;

      return counted();
    });
    const replayed = seededRandom(seed);
    const other = roll(() => {
      const value = replayed();

      calls -= 1;

      return calls > 0 ? value : (value + 0.5) % 1;
    });

    expect({ ...other, swing: idea.swing }).toEqual(idea);
  });

  it.each(RUNS)('never repeats the style or the chord rhythm, run %i', (run) => {
    const ideas = chain(RUN_LENGTH, seededRandom(run), newIdea);

    ideas.slice(1).forEach((idea, i) => {
      expect(idea.recipe.style).not.toBe(ideas[i]?.recipe.style);
      expect(idea.chords.pattern).not.toBe(ideas[i]?.chords.pattern);
    });
  });

  it('draws every recipe', () => {
    const ideas = chain(DRAWS, seededRandom(1), newIdea);

    expect(set(ideas.map((idea) => idea.recipe.id))).toEqual(set(RECIPES.map(({ id }) => id)));
  });

  it('draws among the rhythms of a recipe all but the last one', () => {
    const ballad = recipeOf('slow-ballad');
    const table: readonly Recipe[] = [
      { ...ballad, chords: { ...ballad.chords, patterns: ['ballad', 'pulse'] } },
    ];
    const patterns = (last: LastIdea | null) =>
      set(
        SEEDS.map(
          (seed) =>
            ideaFrom(table, { random: seededRandom(seed), last, playable: PLAYABLE }).chords
              .pattern,
        ),
      );

    expect(patterns({ recipe: 'driving-rock', pattern: 'ballad' })).toEqual(set(['pulse']));
    expect(patterns(null)).toEqual(set(['ballad', 'pulse']));
  });
});

/** An idea holds only what its recipe allows, with the rest at the defaults. */
function expectFromRecipe(idea: Idea, recipe: Recipe): void {
  expect(idea.recipe).toBe(recipe);
  expect([idea.meter, idea.chordKind]).toEqual([recipe.meter, recipe.chordKind]);
  expect(recipe.scales).toContain(idea.scale);
  expect(recipe.lengths).toContain(idea.progression.length);
  expect(idea.progression.every((ref) => ref.seventh === (idea.chordKind === 'seventh'))).toBe(
    true,
  );
  expect(idea.tempo % 2).toBe(0);
  expect(idea.tempo).toBeGreaterThanOrEqual(recipe.tempo.low);
  expect(idea.tempo).toBeLessThanOrEqual(recipe.tempo.high);
  expect(idea.chords.voiceLeading).toBe(true);
  expect(recipe.chords.patterns).toContain(idea.chords.pattern);
  expect(recipe.chords.voicings).toContain(idea.chords.voicing);
  expectArp(idea.arp, recipe.arp);
  expectBass(idea.bass, recipe.bass);
  expectDrums(idea, recipe.drums);
}

/** A beat of the cell with no drum bent and a swing of that beat; the kit and seed are drawn too. */
function expectDrums({ drums, swing }: Idea, cell: Recipe['drums']): void {
  const { beat, sound, seed } = drums;
  const drawn = cell.beats.find((each) => each.beat === beat);

  expect(drawn?.swings).toContain(swing);
  expect(drums).toEqual({ beat, seed, bent: [], sound });
}

/** The recipe's settings over the defaults; the mode, sound and seed are drawn. */
function expectArp(arp: Idea['arp'], cell: Recipe['arp']): void {
  if (arp === null || cell === null) {
    expect([arp, cell]).toEqual([null, null]);

    return;
  }

  const { mode, sound, seed } = arp;

  expect(cell.modes).toContain(mode);
  expect(arp).toEqual({ ...DEFAULT_ARP, ...cell.settings, mode, sound, seed });
}

function expectBass(bass: Idea['bass'], cell: Recipe['bass']): void {
  if (bass === null || cell === null) {
    expect([bass, cell]).toEqual([null, null]);

    return;
  }

  expect(cell.patterns).toContain(bass.pattern);
  expect(cell.rhythms).toContain(bass.rhythm);
  expect(bass.outsideNotes).toBe(DEFAULT_BASS.outsideNotes);
}

describe('what an idea draws', () => {
  it.each(RECIPES.map((recipe) => [recipe.name, recipe] as const))(
    'takes every value %s allows, and no other',
    (_name, recipe) => {
      const random = seededRandom(1);
      const ideas = Array.from({ length: DRAWS }, () =>
        ideaFrom([recipe], { random, last: null, playable: PLAYABLE }),
      );

      for (const idea of ideas) expectFromRecipe(idea, recipe);

      expect(set(ideas.map((idea) => idea.tonic))).toEqual(set(PITCH_CLASSES));
      expect(set(ideas.map((idea) => idea.scale))).toEqual(set(recipe.scales));
      expect(set(ideas.map((idea) => idea.progression.length))).toEqual(set(recipe.lengths));
      const drawn = (value: (idea: Idea) => unknown) => set(ideas.map(value));

      expect(drawn((idea) => idea.chords.pattern)).toEqual(set(recipe.chords.patterns));
      expect(drawn((idea) => idea.chords.voicing)).toEqual(set(recipe.chords.voicings));
      expect(drawn((idea) => idea.arp?.mode)).toEqual(set(recipe.arp?.modes ?? [undefined]));
      expect(drawn((idea) => idea.bass?.pattern)).toEqual(
        set(recipe.bass?.patterns ?? [undefined]),
      );
      expect(drawn((idea) => idea.bass?.rhythm)).toEqual(set(recipe.bass?.rhythms ?? [undefined]));

      expect(drawn((idea) => idea.drums.beat)).toEqual(set(recipe.drums.beats.map((b) => b.beat)));
      expect(drawn((idea) => idea.swing)).toEqual(set(recipe.drums.beats.flatMap((b) => b.swings)));

      const tempos = ideas.map((idea) => idea.tempo);

      expect([Math.min(...tempos), Math.max(...tempos)]).toEqual([
        recipe.tempo.low,
        recipe.tempo.high,
      ]);
    },
  );

  it('gives the arpeggio, the bass and the drums new seeds', () => {
    const ideas = SEEDS.map((seed) =>
      ideaFrom([recipeOf('bright-pop')], {
        random: seededRandom(seed),
        last: null,
        playable: PLAYABLE,
      }),
    );

    expect(set(ideas.map((idea) => idea.arp?.seed)).size).toBe(SEEDS.length);
    expect(set(ideas.map((idea) => idea.bass?.seed)).size).toBe(SEEDS.length);
    expect(set(ideas.map((idea) => idea.drums.seed)).size).toBe(SEEDS.length);
  });

  const bright = (playable: readonly SoundInfo[]) =>
    SEEDS.map((seed) =>
      ideaFrom([recipeOf('bright-pop')], { random: seededRandom(seed), last: null, playable }),
    );

  it('draws any playable sound of the family', () => {
    const ideas = bright(PLAYABLE);

    expect(set(ideas.map((idea) => idea.chords.sound))).toEqual(set(['piano', 'organ']));
    expect(set(ideas.map((idea) => idea.arp?.sound))).toEqual(set(['pluck']));
    expect(set(ideas.map((idea) => idea.bass?.sound))).toEqual(set(['bass']));
    expect(set(ideas.map((idea) => idea.drums.sound))).toEqual(set(['room']));
  });

  it("leaves the part's default with no sound of the family", () => {
    for (const idea of bright([])) {
      expect([idea.chords.sound, idea.arp?.sound, idea.bass?.sound]).toEqual([null, null, null]);
      expect(idea.drums.sound).toBeNull();
    }
  });
});

describe('styleIdea', () => {
  it('takes turns between the two recipes of the style', () => {
    const ids = chain(10, seededRandom(1), (dice) => styleIdea('jazz', dice)).map(
      (idea) => idea.recipe.id,
    );

    expect(set(ids)).toEqual(set(['walking-trio', 'jazz-waltz']));
    ids.slice(1).forEach((id, i) => {
      expect(id).not.toBe(ids[i]);
    });
  });

  it('draws either when the last recipe was of another style', () => {
    const last: LastIdea = { recipe: 'bright-pop', pattern: 'boom-chick' };
    const ideas = SEEDS.map((seed) =>
      styleIdea('jazz', { random: seededRandom(seed), last, playable: PLAYABLE }),
    );

    // Jazz waltz has the last rhythm: only New idea avoids it.
    expect(set(ideas.map((idea) => idea.recipe.id))).toEqual(set(['walking-trio', 'jazz-waltz']));
  });
});
