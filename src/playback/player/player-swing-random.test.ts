/**
 * Swing, edits, tempos and new loops changed at random, often several times within an eighth,
 * against the oracle of `fake-engine`.
 */
import { describe, expect, it } from 'vitest';

import type { Part } from '$core/arrangement';
import { pick, seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { NO_SWING, SWINGS } from '$core/swing';
import type { Swing } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds, step, stepsPerBar } from '$core/time';
import {
  FIRST_STEP_AT,
  Oracle,
  STEP,
  TEST_BASS,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
  doubles,
  arranged,
  mixOf,
  randomSong,
  redrawn,
  started,
  t,
} from '$playback/fake-engine';
import type { RandomSong } from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed + 1);
const END = 16;
/** How far from a change of the oracle a sample must be, in seconds. */
const MARGIN = 0.001;
/** In steps, how far the player's position may be from the oracle's. */
const SLACK = 1e-6;
/** The longest time between two ticks, under the lookahead. */
const TICK_GAP = 0.09;
const PARTS: readonly Part[] = ['chords', 'arp', 'bass', 'drums'];

interface Session {
  readonly random: Random;
  readonly player: ReturnType<typeof started>['player'];
  readonly oracle: Oracle;
  song: RandomSong;
  swing: Swing;
}

/** The song with one thing drawn again, or, now and then, another song. */
const anew = (random: Random, song: RandomSong) =>
  random() < 0.2 ? randomSong(random) : redrawn(song, random);

type Change = (session: Session, time: number) => void;

const changeSwing: Change = (session, time) => {
  const { random, player, oracle, song } = session;

  session.swing = pick(random, SWINGS);

  // Sometimes what waits for a sound to load comes with it.
  if (random() < 0.2) session.song = anew(random, song);

  const sequence = arranged(session.song, session.swing);

  player.setSequence(sequence, { swing: session.swing });
  oracle.edit(time, sequence, { swing: session.swing });
};

const edit: Change = (session, time) => {
  const { random, player, oracle, swing } = session;

  session.song = anew(random, session.song);

  const sequence = arranged(session.song, swing);
  const bar = stepsPerBar(session.song.meter);
  const follow = (at: number) => step((at + bar) % sequence.length);
  const change = random() < 0.2 ? { swing, follow } : { swing };

  player.setSequence(sequence, change);
  oracle.edit(time, sequence, change);
};

const switchDrumsOff: Change = (session, time) => {
  const { player, oracle, song, swing } = session;

  session.song = { ...song, drumsOn: false };

  const change = { swing, off: new Set<Part>(['drums']) };
  const sequence = arranged(session.song, swing);

  player.setSequence(sequence, change);
  oracle.edit(time, sequence, change);
};

const changeTempo: Change = ({ random, player, oracle }, time) => {
  const tempo = bpm(60 + Math.floor(random() * 141));

  player.setTempo(tempo);
  oracle.changeTempo(time, tempo);
};

const replace: Change = (session, time) => {
  const { random, player, oracle } = session;
  const tempo = bpm(60 + Math.floor(random() * 141));

  session.song = randomSong(random);
  session.swing = pick(random, SWINGS);

  const sequence = arranged(session.song, session.swing);

  player.replace(sequence, tempo, session.swing, mixOf(NATURAL_SHAPES));
  oracle.replace(time, sequence, tempo, session.swing);
};

const CHANGES = [changeSwing, changeSwing, changeSwing, edit, edit, edit, changeTempo, changeTempo];

/** One to four times before `then`, in order, some on a step or a rounding error from it. */
function momentsIn(random: Random, oracle: Oracle, now: number, then: number): readonly number[] {
  const onStep = oracle.timeOf(oracle.stepAtOrAfter(now + 1e-6));
  const times = Array.from({ length: pick(random, [1, 1, 2, 3, 4]) }, () => {
    const landing = onStep + pick(random, [0, 1e-12, -1e-12]);

    return random() < 0.3 && landing <= then ? landing : now + random() * (then - now);
  });

  return times.map((time) => Math.max(time, FIRST_STEP_AT)).sort((a, b) => a - b);
}

/** Whether the player is where the oracle has it, round the loop; a word on it if not. */
function astray({ player, oracle }: Session, time: number): readonly string[] {
  const [found, expected] = [player.currentPosition(), oracle.positionAt(time)];
  const alike =
    found === null || expected === null ? found === expected : Math.abs(found - expected) < SLACK;

  return alike ? [] : [`at ${time.toFixed(4)} on ${String(found)} for ${String(expected)}`];
}

/** Plays to `END`, with ticks at most `gap` seconds apart and changes as `changes` has them. */
function playRandomly(
  seed: number,
  changes: readonly Change[] = [...CHANGES, replace, switchDrumsOff],
  gap = TICK_GAP,
) {
  const random = seededRandom(seed);
  const song = randomSong(random);
  const swing = pick(random, SWINGS);
  const first = arranged(song, swing);
  const { player, engine, at, tickAt } = started([TEST_SOUND, TEST_SOUND_2, TEST_BASS, TEST_KIT]);
  const session: Session = { random, player, oracle: new Oracle(first, swing), song, swing };
  const lost: string[] = [];
  let now = 10;

  player.play(first, DEFAULT_TEMPO, swing);

  while (now < END) {
    const then = now + random() * gap;

    if (random() < 0.25 && then > FIRST_STEP_AT) {
      for (const time of momentsIn(random, session.oracle, now, then)) {
        at(time);
        pick(random, changes)(session, time);
      }
    }

    now = then;
    tickAt(now);
    lost.push(...astray(session, now));
  }

  return { player, engine, oracle: session.oracle, song: session.song, lastTick: now, lost };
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

/** How often each note of a loop is struck in the passes that are over. */
function strikes({ engine, song }: ReturnType<typeof playRandomly>): readonly string[] {
  const { events, length } = arranged(song, NO_SWING);
  const over = Math.floor((END - FIRST_STEP_AT) / STEP / length);
  const until = t(over * length) - 1e-6;
  const struck = engine.struck.filter((n) => n.time < until);

  return PARTS.flatMap((part) =>
    [...new Set(events.filter((e) => e.part === part).map((e) => e.pitch))].flatMap((pitch) => {
      const wanted = over * events.filter((e) => e.part === part && e.pitch === pitch).length;
      const found = struck.filter((n) => n.channel === part && n.pitch === pitch).length;

      return found === wanted
        ? []
        : [`${part} ${String(pitch)}: ${String(found)} for ${String(wanted)}`];
    }),
  );
}

describe('Player with its swing changed at random', () => {
  it('sounds as the oracle has it, strikes nothing twice and stops clean, over 300 seeds', () => {
    const wrong = SEEDS.flatMap((seed) => {
      const played = playRandomly(seed);
      const found =
        played.lost[0] ??
        firstWrong(played) ??
        (doubles(played.engine.struck).length > 0 ? 'twice' : null);

      played.player.stop();

      const hangs = played.engine.struck.some((n) => n.end > played.lastTick + 1e-9);

      return found === null && !hangs ? [] : [`seed ${String(seed)} ${found ?? 'hangs'}`];
    });

    expect(wrong.slice(0, 10)).toEqual([]);
    expect(wrong).toHaveLength(0);
  }, 120_000);

  it('strikes every note once a pass when nothing but the swing changes', () => {
    const swingOnly: Change = (session, time) => {
      session.swing = pick(session.random, SWINGS);

      const sequence = arranged(session.song, session.swing);

      session.player.setSequence(sequence, { swing: session.swing });
      session.oracle.edit(time, sequence, { swing: session.swing });
    };

    const wrong = SEEDS.flatMap((seed) =>
      strikes(playRandomly(seed, [swingOnly])).map((found) => `seed ${String(seed)} ${found}`),
    );

    expect(wrong.slice(0, 10)).toEqual([]);
  }, 60_000);

  it('strikes nothing twice with ticks far apart', () => {
    const twice = SEEDS.filter((seed) => {
      const { engine } = playRandomly(seed, CHANGES, 0.6);

      return doubles(engine.struck).length > 0;
    });

    expect(twice).toEqual([]);
  }, 60_000);
});
