/**
 * The drums under edits, changes of tempo, switching off and new loops at random times, against
 * a model that knows which hits ring out.
 */
import { describe, expect, it } from 'vitest';

import type { Part, Sequence } from '$core/arrangement';
import { BEAT_IDS, DEFAULT_DRUMS, DRUMS } from '$core/drums';
import type { DrumSettings } from '$core/drums';
import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { NO_SWING } from '$core/swing';
import type { Degree } from '$core/theory';
import { DEFAULT_TEMPO, bpm, seconds } from '$core/time';
import {
  Am,
  C,
  G,
  Oracle,
  TEST_KIT,
  TEST_SOUND,
  doubles,
  loopWithArp,
  mixOf,
  started,
} from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed + 1);
const END = 20;
/** How far from a boundary of the model a sample must be, in seconds. */
const MARGIN = 0.001;

const pick = <T>(random: Random, of: readonly T[]): T => of[Math.floor(random() * of.length)] as T;

/** Any beat, with up to two drums bent. */
function drumsOf(random: Random): DrumSettings {
  const bent = DRUMS.filter(() => random() < 0.2)
    .slice(0, 2)
    .map((drum) => ({ drum, hits: Math.floor(random() * 6), rotate: Math.floor(random() * 4) }));

  return { ...DEFAULT_DRUMS, beat: pick(random, BEAT_IDS), seed: pick(random, [1, 2, 3]), bent };
}

/** One or two chords over the drums, which are off one time in five. */
function loopOf(random: Random): Sequence {
  const one = [pick<Degree>(random, [C, G, Am])];
  const two: readonly Degree[] = [C, pick<Degree>(random, [G, Am])];
  const degrees = random() < 0.5 ? one : two;

  return loopWithArp({
    degrees,
    arp: null,
    ...(random() < 0.2 ? {} : { drums: drumsOf(random) }),
  });
}

const hasDrums = (loop: Sequence) => loop.events.some((e) => e.part === 'drums');

/** The drums, when the loop before had them and `loop` does not. */
const offOf = (before: Sequence, loop: Sequence): ReadonlySet<Part> =>
  new Set(hasDrums(before) && !hasDrums(loop) ? ['drums' as const] : []);

type Rig = ReturnType<typeof started>;

/** An edit, a change of tempo or a new loop at `time`; returns the loop the player has then. */
function change(
  random: Random,
  { player }: Rig,
  model: { oracle: Oracle; loop: Sequence },
  time: number,
): Sequence {
  const { oracle } = model;
  const kind = random();
  const tempo = bpm(60 + Math.floor(random() * 141));

  if (kind < 0.3) {
    player.setTempo(tempo);
    oracle.changeTempo(time, tempo);

    return model.loop;
  }

  const loop = loopOf(random);

  if (kind < 0.85) {
    const off = offOf(model.loop, loop);

    player.setSequence(loop, { off, swing: NO_SWING });
    oracle.edit(time, loop, { off });
  } else {
    player.replace(loop, tempo, NO_SWING, mixOf(NATURAL_SHAPES));
    oracle.replace(time, loop, tempo);
  }

  return loop;
}

/** Plays a random loop to `END`, with ticks at most `gap` seconds apart and random changes. */
function playRandomly(seed: number, gap: number) {
  const random = seededRandom(seed);
  const rig = started([TEST_SOUND, TEST_KIT]);
  const first = loopOf(random);
  const oracle = new Oracle(first);
  let now = 10;
  let loop = first;

  rig.player.play(first, DEFAULT_TEMPO, NO_SWING);

  while (now < END) {
    const then = now + random() * gap;

    if (random() < 0.3) {
      const onStep = oracle.timeOf(oracle.stepAtOrAfter(now + 1e-6));
      const time = random() < 0.3 && onStep <= then ? onStep : now + random() * (then - now);

      rig.at(time);
      loop = change(random, rig, { oracle, loop }, time);
    }

    now = then;
    rig.tickAt(now);
  }

  return { oracle, struck: rig.engine.struck };
}

/** The first sample at which a part's notes are not those the model gives. */
function firstWrong({ oracle, struck }: ReturnType<typeof playRandomly>): string | null {
  for (let time = 10.1; time < END - 0.1; time += 0.007) {
    for (const part of ['drums', 'chords'] as const) {
      const expected = oracle.pitchesAt(time, part);
      const edge = [-MARGIN, MARGIN].some((by) => oracle.pitchesAt(time + by, part) !== expected);
      const heard = struck
        .filter((n) => n.channel === part && n.time <= seconds(time) && seconds(time) < n.end)
        .map((n) => n.pitch)
        .sort((a, b) => a - b)
        .join();

      if (!edge && heard !== expected) {
        return `${part} at ${time.toFixed(4)}: ${heard} for ${expected}`;
      }
    }
  }

  return null;
}

describe('the drums under random changes', () => {
  it('ring as the model has them and strike nothing twice, over 200 seeds', () => {
    const wrong = SEEDS.flatMap((seed) => {
      const played = playRandomly(seed, 0.09);
      const found =
        firstWrong(played) ?? (doubles(played.struck).length > 0 ? 'struck twice' : null);

      return found === null ? [] : [`seed ${String(seed)} ${found}`];
    });

    expect(wrong).toEqual([]);
  }, 60_000);

  it('are struck once each with ticks far apart', () => {
    expect(SEEDS.filter((seed) => doubles(playRandomly(seed, 0.4).struck).length > 0)).toEqual([]);
  });
});
