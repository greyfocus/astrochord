/**
 * Loops replaced, edited and retimed at random, often several times within a step, against the
 * oracle of `fake-engine`.
 */
import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds, stepCount } from '$core/time';
import { FIRST_STEP_AT, Oracle, doubles, handLoop, started, mixOf } from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed + 1);
const END = 16;
/** How far from a change of the oracle a sample must be, in seconds. */
const MARGIN = 0.001;
/** The longest time between two ticks, under the lookahead. */
const TICK_GAP = 0.09;
const PARTS: readonly Part[] = ['chords', 'arp'];

type Note = readonly [number, number, number];

const pick = <T>(random: Random, of: readonly T[]): T => of[Math.floor(random() * of.length)] as T;

/** Steps between the notes of a chord: none, a Fast strum and a Slow one. */
const STRUMS = [0, 0.125, 0.5];

/** One chord over the bar, or one in each half, its notes a strum apart and ending together. */
function chordsIn(random: Random, bar: number, at: number): readonly Note[] {
  const length = bar / pick(random, [1, 2]);
  const strum = pick(random, STRUMS);

  return Array.from({ length: bar / length }, (_, i) => i * length).flatMap((start) =>
    pick(random, [
      [60, 64],
      [62, 65],
    ]).map((pitch, i) => [at + start + i * strum, length - i * strum, pitch] as const),
  );
}

/** Triplets or thirty-seconds, held a part of a gap, one gap or two, but not past the bar. */
function arpIn(random: Random, bar: number, at: number): readonly Note[] {
  const gap = pick(random, [2 / 3, 1 / 2, 4 / 3]);
  const held = gap * pick(random, [0.5, 1, 2]);
  const top = pick(random, [76, 79]);

  return Array.from({ length: Math.round(bar / gap) }, (_, i) => {
    const start = i * gap;

    return [at + start, Math.min(held, bar - start), i % 2 === 0 ? 72 : top] as const;
  });
}

/** One to three bars of 4/4 or 6/8, with chords and an arpeggio. */
function loopOf(random: Random): Sequence {
  const bar = pick(random, [16, 12]);
  const starts = Array.from({ length: pick(random, [1, 2, 3]) }, (_, i) => i * bar);
  const length = stepCount(starts.length * bar);
  const events = PARTS.flatMap((part) => {
    const notes = starts.flatMap((at) => (part === 'arp' ? arpIn : chordsIn)(random, bar, at));

    return handLoop(length, ...notes).events.map((e): NoteEvent => ({ ...e, part }));
  });

  return { events, length };
}

type Rig = ReturnType<typeof started>;

interface Session {
  readonly random: Random;
  readonly player: Rig['player'];
  readonly oracle: Oracle;
  loop: Sequence;
}

/** A new loop at a new tempo, the loop set again or anew, or another tempo. */
function change(session: Session, time: number): void {
  const { random, player, oracle } = session;
  const kind = random();
  const tempo = bpm(60 + Math.floor(random() * 141));

  if (kind < 0.4) {
    session.loop = loopOf(random);
    player.replace(session.loop, tempo, NO_SWING, mixOf(NATURAL_SHAPES));
    oracle.replace(time, session.loop, tempo);
  } else if (kind < 0.75) {
    if (random() < 0.5) session.loop = loopOf(random);

    player.setSequence(session.loop, { swing: NO_SWING });
    oracle.edit(time, session.loop);
  } else {
    player.setTempo(tempo);
    oracle.changeTempo(time, tempo);
  }
}

/** One to three times before `then`, in order, some on a step or a rounding error from it. */
function momentsIn(random: Random, oracle: Oracle, now: number, then: number): readonly number[] {
  const onStep = oracle.timeOf(oracle.stepAtOrAfter(now + 1e-6));
  const times = Array.from({ length: pick(random, [1, 2, 3]) }, () => {
    const landing = onStep + pick(random, [0, 1e-12, -1e-12]);

    return random() < 0.3 && landing <= then ? landing : now + random() * (then - now);
  });

  return times.map((time) => Math.max(time, FIRST_STEP_AT)).sort((a, b) => a - b);
}

/** Plays to `END`, with ticks under the lookahead apart and random changes. */
function playRandomly(seed: number) {
  const random = seededRandom(seed);
  const first = loopOf(random);
  const { player, engine, at, tickAt } = started();
  const session: Session = { random, player, oracle: new Oracle(first), loop: first };
  let now = 10;

  player.play(first, DEFAULT_TEMPO, NO_SWING);

  while (now < END) {
    const then = now + random() * TICK_GAP;

    if (random() < 0.2 && then > FIRST_STEP_AT) {
      for (const time of momentsIn(random, session.oracle, now, then)) {
        at(time);
        change(session, time);
      }
    }

    now = then;
    tickAt(now);
  }

  return { player, engine, oracle: session.oracle, lastTick: now };
}

/** The first sample at which a part does not sound as the oracle has it. */
function firstWrong({ engine, oracle }: ReturnType<typeof playRandomly>): string | null {
  const byPart = PARTS.map((part) => ({
    part,
    notes: engine.struck.filter((n) => n.channel === part),
  }));

  for (let time = 10; time < END - 0.1; time += 0.007) {
    for (const { part, notes } of byPart) {
      const expected = oracle.pitchesAt(time, part);
      const edge = [-MARGIN, MARGIN].some((by) => oracle.pitchesAt(time + by, part) !== expected);
      const heard = notes
        .filter((n) => n.time <= seconds(time) && seconds(time) < n.end)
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

describe('Player with its loop replaced at random', () => {
  it('sounds as the oracle has it, strikes nothing twice and stops clean, over 200 seeds', () => {
    const wrong = SEEDS.flatMap((seed) => {
      const played = playRandomly(seed);
      const found =
        firstWrong(played) ?? (doubles(played.engine.struck).length > 0 ? 'twice' : null);

      played.player.stop();

      const hangs = played.engine.struck.some((n) => n.end > played.lastTick + 1e-9);

      return found === null && !hangs ? [] : [`seed ${String(seed)} ${found ?? 'hangs'}`];
    });

    expect(wrong.slice(0, 10)).toEqual([]);
    expect(wrong).toHaveLength(0);
  }, 60_000);
});
