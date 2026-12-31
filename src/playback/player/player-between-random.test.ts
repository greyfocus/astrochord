/**
 * Triplets and thirty-seconds under tempo changes and edits at random times, against a model
 * that knows only the tempo changes and the loop.
 */
import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds } from '$core/time';
import { TempoMap, doubles, handLoop, started } from '$playback/fake-engine';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed + 1);
const STEPS = 16;
const END = 14;
const PITCHES = 8;
/** How far from a boundary of the model a sample must be, in seconds. */
const MARGIN = 0.001;

const pick = <T>(random: Random, of: readonly T[]): T => of[Math.floor(random() * of.length)] as T;

/** A bar of 1/16T or 1/32 notes, held a part of a gap, one gap or two, but not past the bar. */
function loopOf(random: Random) {
  const perBar = pick(random, [24, 32]);
  const length = (STEPS / perBar) * pick(random, [0.6, 1, 2]);
  const notes = Array.from({ length: perBar }, (_, i) => {
    const start = (i * STEPS) / perBar;

    return [start, Math.min(length, STEPS - start), 60 + (i % PITCHES)] as const;
  });

  return { notes, sequence: handLoop(STEPS, ...notes) };
}

/** What of the loop covers `time`: each pitch once, lowest first. */
function pitchesAt(tempos: TempoMap, time: number, notes: ReturnType<typeof loopOf>['notes']) {
  const steps = tempos.stepsAt(time);

  if (steps < 0) return '';

  const within = steps % STEPS;
  const sounding = notes.filter(([start, length]) => start <= within && within < start + length);

  return [...new Set(sounding.map(([, , pitch]) => pitch))].sort((a, b) => a - b).join();
}

/** Plays a random loop to `END`, with ticks at most `gap` seconds apart and random edits. */
function playRandomly(seed: number, gap: number) {
  const random = seededRandom(seed);
  const { notes, sequence } = loopOf(random);
  const { player, engine, at, tickAt } = started();
  const tempos = new TempoMap();
  let now = 10;

  player.play(sequence, DEFAULT_TEMPO, NO_SWING);

  while (now < END) {
    const then = now + random() * gap;

    if (random() < 0.3) {
      const onStep = tempos.timeOf(tempos.stepAtOrAfter(now + 1e-6));
      const time = random() < 0.3 && onStep <= then ? onStep : now + random() * (then - now);

      at(time);

      if (random() < 0.5) {
        const tempo = bpm(60 + Math.floor(random() * 141));

        player.setTempo(tempo);
        tempos.change(time, tempo);
      } else player.setSequence(sequence, { swing: NO_SWING });
    }

    now = then;
    tickAt(now);
  }

  return { notes, tempos, struck: engine.struck, sounding: engine.soundingAt.bind(engine) };
}

/** The first sample at which what sounds is not what the model gives. */
function firstWrong({ notes, tempos, sounding }: ReturnType<typeof playRandomly>): string | null {
  for (let time = 10; time < END - 0.1; time += 0.007) {
    const expected = pitchesAt(tempos, time, notes);
    const edge = [-MARGIN, MARGIN].some((by) => pitchesAt(tempos, time + by, notes) !== expected);
    const heard = [...new Set(sounding(seconds(time)))].join();

    if (!edge && heard !== expected) {
      return `at ${time.toFixed(4)}: ${heard} for ${expected}`;
    }
  }

  return null;
}

describe('Player with random edits between steps', () => {
  it('sounds as the model has it and strikes nothing twice, over 200 seeds', () => {
    const wrong = SEEDS.flatMap((seed) => {
      const played = playRandomly(seed, 0.09);
      const found =
        firstWrong(played) ?? (doubles(played.struck).length > 0 ? 'struck twice' : null);

      return found === null ? [] : [`seed ${String(seed)} ${found}`];
    });

    expect(wrong).toEqual([]);
  });

  it('strikes nothing twice with ticks far apart', () => {
    expect(SEEDS.filter((seed) => doubles(playRandomly(seed, 0.4).struck).length > 0)).toEqual([]);
  });
});
