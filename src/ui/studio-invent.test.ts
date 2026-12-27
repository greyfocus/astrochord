import { expect, test, vi } from 'vitest';
import { SEED_LIMIT, seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { pattern, sameInvention } from '$core/rhythm';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

/** The first seed whose next one invents the same in 6/8 but not in 4/4. */
function seedBeforeATwin(): number {
  let seed = 0;

  while (!sameInvention(seed, seed + 1, '6/8') || sameInvention(seed, seed + 1, '4/4')) seed += 1;

  return seed;
}

const SEED = seedBeforeATwin();

/** The draw that lands on the seed after `SEED`: one above the current seed is counted past it. */
const DRAWS_NEXT = (SEED + 0.5) / (SEED_LIMIT - 1);

function invented(random: Random): Studio {
  return new Studio(
    {
      ...DEFAULT_STATE,
      settings: { ...DEFAULT_STATE.settings, meter: '6/8' },
      progression: [{ degree: 1, borrowed: false, seventh: false }],
      parts: {
        ...DEFAULT_PARTS,
        chords: { ...DEFAULT_PARTS.chords, pattern: 'invent', seed: SEED },
      },
    },
    vi.fn(),
    TEST_CATALOGUE,
    random,
  );
}

const played = (studio: Studio) =>
  studio.sequence.events.map((e) => `${String(e.start)}:${String(e.length)}:${String(e.pitch)}`);

const hitsOf = (studio: Studio) => pattern('invent', '6/8', studio.parts.chords.seed).hits;

test('plays the pattern its seed invents, and a new seed changes it', () => {
  const studio = invented(seededRandom(1));
  const before = played(studio);

  studio.setChordPart({ seed: SEED + 2 });
  expect(played(studio)).not.toEqual(before);
});

test('Invent another changes the pattern of the meter now playing', () => {
  const studio = invented(() => DRAWS_NEXT);
  const [before, notes] = [hitsOf(studio), played(studio)];

  expect(studio.inventChords()).toBe(true);
  expect(hitsOf(studio)).not.toEqual(before);
  expect(played(studio)).not.toEqual(notes);
});

test('a roll from Invent to Invent changes the pattern of the meter now playing', () => {
  // The first draw lands on the last pair, Spread with Invent; the second on the next seed.
  const draws = [1 - Number.EPSILON, DRAWS_NEXT];
  const studio = invented(() => draws.shift() ?? 0);
  const before = hitsOf(studio);

  expect(studio.rollChordPart()).toBe(true);
  expect(studio.parts.chords.pattern).toBe('invent');
  expect(hitsOf(studio)).not.toEqual(before);
});
