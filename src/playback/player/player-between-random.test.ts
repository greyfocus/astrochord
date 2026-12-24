/**
 * Triplets and thirty-seconds under tempo changes and edits at random times, against a model
 * that knows only the tempo changes and the loop.
 */
import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { DEFAULT_TEMPO, bpm, seconds } from '$core/time';
import { FIRST_STEP_AT, handLoop, started } from '$playback/fake-engine';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed + 1);
const STEPS = 16;
const END = 14;
const PITCHES = 8;
/** How far from a boundary of the model a sample must be, in seconds. */
const MARGIN = 0.001;

/** A sixteenth at this tempo, in seconds. */
const stepSeconds = (tempo: number) => 60 / tempo / 4;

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

/** Where each tempo begins, in steps and on the clock. */
class Model {
  private segments = [{ step: 0, time: FIRST_STEP_AT, length: stepSeconds(DEFAULT_TEMPO) }];

  timeOf(steps: number): number {
    const found = this.segments.filter((s) => s.step <= steps).at(-1) ?? this.segments[0];

    return found === undefined ? 0 : found.time + (steps - found.step) * found.length;
  }

  stepAtOrAfter(time: number): number {
    let next = 0;

    while (this.timeOf(next) < time - 1e-9) next += 1;

    return next;
  }

  change(time: number, tempo: number): void {
    const next = this.stepAtOrAfter(time);
    const segment = { step: next, time: this.timeOf(next), length: stepSeconds(tempo) };

    this.segments = [...this.segments.filter((s) => s.step < next), segment];
  }

  stepsAt(time: number): number {
    const found = this.segments.filter((s) => s.time <= time).at(-1);

    return found === undefined ? -1 : found.step + (time - found.time) / found.length;
  }

  pitchesAt(time: number, notes: ReturnType<typeof loopOf>['notes']): string {
    const steps = this.stepsAt(time);

    if (steps < 0) return '';

    const within = steps % STEPS;
    const sounding = notes.filter(([start, length]) => start <= within && within < start + length);

    return [...new Set(sounding.map(([, , pitch]) => pitch))].sort((a, b) => a - b).join();
  }
}

/** Plays a random loop to `END`, with ticks at most `gap` seconds apart and random edits. */
function playRandomly(seed: number, gap: number) {
  const random = seededRandom(seed);
  const { notes, sequence } = loopOf(random);
  const { player, engine, at, tickAt } = started();
  const model = new Model();
  let now = 10;

  player.play(sequence, DEFAULT_TEMPO);

  while (now < END) {
    const then = now + random() * gap;

    if (random() < 0.3) {
      const onStep = model.timeOf(model.stepAtOrAfter(now + 1e-6));
      const time = random() < 0.3 && onStep <= then ? onStep : now + random() * (then - now);

      at(time);

      if (random() < 0.5) {
        const tempo = bpm(60 + Math.floor(random() * 141));

        player.setTempo(tempo);
        model.change(time, tempo);
      } else player.setSequence(sequence);
    }

    now = then;
    tickAt(now);
  }

  return { notes, model, struck: engine.struck, sounding: engine.soundingAt.bind(engine) };
}

function doubles(struck: ReturnType<typeof playRandomly>['struck']): number {
  const keys = struck.map((n) => `${n.time.toFixed(6)} ${String(n.pitch)}`);

  return keys.length - new Set(keys).size;
}

/** The first sample at which what sounds is not what the model gives. */
function firstWrong({ notes, model, sounding }: ReturnType<typeof playRandomly>): string | null {
  for (let time = 10; time < END - 0.1; time += 0.007) {
    const expected = model.pitchesAt(time, notes);
    const edge = [-MARGIN, MARGIN].some((by) => model.pitchesAt(time + by, notes) !== expected);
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
      const found = firstWrong(played) ?? (doubles(played.struck) > 0 ? 'struck twice' : null);

      return found === null ? [] : [`seed ${String(seed)} ${found}`];
    });

    expect(wrong).toEqual([]);
  });

  it('strikes nothing twice with ticks far apart', () => {
    expect(SEEDS.filter((seed) => doubles(playRandomly(seed, 0.4).struck) > 0)).toEqual([]);
  });
});
