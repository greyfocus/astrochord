/**
 * Edits that land on a note's start, after a stall between ticks, or in a step whose tempo
 * changed.
 */
import { describe, expect, it, vi } from 'vitest';

import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds, step } from '$core/time';
import {
  C,
  FIRST_STEP_AT,
  G,
  TEST_SOUND,
  TEST_SOUND_2,
  doubles,
  handLoop,
  loop,
  pitchesOf,
  playing,
  rows,
  started,
  t,
  tripletLoop,
} from '$playback/fake-engine';

const GAP = 4 / 3;
const TRIPLETS = tripletLoop([60, 64]);
const BLOCKS = loop(C, G);
/** On the step or note, and a rounding error to either side of it. */
const OFF = [0, 1e-12, -1e-12];

type Playing = ReturnType<typeof playing>;
type Notes = Parameters<typeof handLoop>[1][];

const EDITS = {
  setSequence: (parts: Playing, sequence: typeof BLOCKS) => {
    parts.player.setSequence(sequence, { swing: NO_SWING });
  },
  setTempo: (parts: Playing) => {
    parts.player.setTempo(DEFAULT_TEMPO);
  },
};

/** What sounds, sampled clear of the boundaries. */
const heard = (parts: Playing) =>
  Array.from({ length: 500 }, (_, i) => parts.sounding(10.0512 + i * 0.0071).join());

const starts = (parts: Playing) => rows(parts.engine.struck).map((row) => row.split(' ', 2).join());

interface Run {
  readonly sequence: typeof BLOCKS;
  /** A late tick, which joins what still sounds at the next step. */
  readonly late: number | null;
  readonly at: number;
}

function play({ sequence, late, at }: Run, edit: ((parts: Playing) => void) | null): Playing {
  const parts = playing(sequence, late === null ? at - 0.3 : 1);

  if (late !== null) parts.tickAt(t(late));

  if (edit !== null) {
    parts.at(t(at));
    edit(parts);
  }

  parts.tickThrough(t(at) + 0.01, t(at + 6));

  return parts;
}

describe.each<[string, Run]>([
  ['a triplet between steps', { sequence: TRIPLETS, late: null, at: GAP }],
  ['a triplet on a step', { sequence: TRIPLETS, late: null, at: 4 }],
  ['a bar’s first triplet', { sequence: TRIPLETS, late: null, at: 16 }],
  ['a step within a chord', { sequence: BLOCKS, late: null, at: 4 }],
  ['a bar’s first chord', { sequence: BLOCKS, late: null, at: 16 }],
  ['a step where a chord was joined', { sequence: BLOCKS, late: 3.5, at: 4 }],
  ['a step where a triplet was joined', { sequence: TRIPLETS, late: 5.5, at: 6 }],
])('Player edited exactly on %s', (_, run) => {
  const unedited = play(run, null);

  describe.each(OFF)('%s s off', (off) => {
    const edited = (edit: (parts: Playing) => void) =>
      play(run, (parts) => {
        parts.at(t(run.at) + off);
        edit(parts);
      });

    it('hands over what it would have when the loop is set again', () => {
      const parts = edited((p) => {
        EDITS.setSequence(p, run.sequence);
      });

      expect(rows(parts.engine.struck)).toEqual(rows(unedited.engine.struck));
    });

    it('drops and doubles nothing when the tempo is set again', () => {
      const parts = edited(EDITS.setTempo);

      expect(heard(parts)).toEqual(heard(unedited));
      expect(starts(parts)).toEqual(expect.arrayContaining(starts(unedited)));
      expect(doubles(parts.engine.struck)).toEqual([]);
    });
  });
});

interface Change {
  readonly old: Notes;
  readonly next: Notes;
  readonly at: number;
  /** A loop set half a step before, whose changed note waits to join there. */
  readonly between?: Notes;
}

const HALVES: Notes = [
  [0, 8, 60],
  [8, 8, 60],
];

describe.each<[string, Change]>([
  [
    'an earlier note of the same pitch and end',
    {
      old: HALVES,
      next: [
        [0, 6, 60],
        [6, 10, 60],
      ],
      at: 8,
    },
  ],
  ['one note over the whole bar', { old: HALVES, next: [[0, 16, 60]], at: 8 }],
  [
    'a note begun a step before, in triplets',
    { old: [[GAP, 2 * GAP, 60]], next: [[0, 4, 60]], at: GAP },
  ],
  [
    'a note starting there, over one joined there',
    { old: [[0, 16, 62]], between: [[0, 16, 60]], next: HALVES, at: 8 },
  ],
])('Player edited on a note’s start to %s', (_, { old, next, at, between }) => {
  it.each(OFF)('keeps sounding, %s s off', (off) => {
    const parts = playing(handLoop(16, ...old), at - 0.7);
    const end = Math.max(...old.map(([start, length]) => start + length));

    if (between !== undefined) {
      parts.at(t(at - 0.5));
      parts.player.setSequence(handLoop(16, ...between), { swing: NO_SWING });
    }

    parts.at(t(at) + off);
    parts.player.setSequence(handLoop(16, ...next), { swing: NO_SWING });
    parts.tickThrough(t(at) + 0.01, t(end));

    // A join waits for the next step.
    for (let place = Math.ceil(at) + 0.5; place < end; place += 1) {
      expect(parts.sounding(t(place))).toEqual([60]);
    }

    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});

describe('Player edited a microsecond after a note’s start', () => {
  it.each([GAP, 4])('hands nothing over again, at step %s', (at) => {
    for (const edit of Object.values(EDITS)) {
      const parts = playing(TRIPLETS, at - 0.3);

      parts.at(t(at) + 1e-6);
      edit(parts, TRIPLETS);

      const there = parts.engine.played.filter((n) => Math.abs(n.time - t(at)) < 1e-9);

      // `played` keeps the cancelled ones, so a note handed over again shows.
      expect(there).toHaveLength(1);
    }
  });
});

describe.each([
  ['block chords', BLOCKS, pitchesOf(G)],
  ['triplets', tripletLoop([60, 64], [67, 71]), [71]],
])('Player with %s set again after a stall between ticks', (_, sequence, there) => {
  it('hands over what a late tick would have', () => {
    const run = (edit: boolean) => {
      const parts = playing(sequence, 10);

      parts.at(t(17.5));

      if (edit) parts.player.setSequence(sequence, { swing: NO_SWING });
      else parts.tickAt(t(17.5));

      parts.tickThrough(t(17.5) + 0.01, t(24));

      return parts;
    };

    const edited = run(true);

    expect(rows(edited.engine.struck)).toEqual(rows(run(false).engine.struck));
    expect(edited.sounding(t(18.5))).toEqual(there);
  });
});

describe('Player with its sound unloaded during a stall', () => {
  it('takes a new loop and passes over the old one', () => {
    const { player, engine, at } = playing(BLOCKS);
    const other = {
      ...BLOCKS,
      events: BLOCKS.events.map((e) => ({ ...e, sound: TEST_SOUND_2.id })),
    };

    engine.unload(TEST_SOUND.id);
    at(t(17.5));
    player.setSequence(other, { swing: NO_SWING });

    expect(player.isPlaying()).toBe(true);
  });
});

describe('Player in a step whose tempo changed', () => {
  it('reads the place before the next step with the old tempo', () => {
    const { player, at } = playing(TRIPLETS);

    at(t(1.1));
    player.setTempo(bpm(200));
    at(t(1.3));

    expect(player.currentPosition()).toBeCloseTo(1.3, 6);
  });

  it('releases at once a note that changed, begun between the steps', () => {
    const { player, at, sounding } = playing(TRIPLETS);

    at(t(1.1));
    player.setTempo(bpm(200));
    at(t(1.5));
    player.setSequence(tripletLoop([60, 71]), { swing: NO_SWING });

    expect(sounding(seconds(t(1.5) + 1e-6))).toEqual([]);
  });
});

describe('Player with a part taken out on its first note’s start', () => {
  it('releases that part’s channel, though nothing of it has begun', () => {
    const { player, engine, at } = started();
    const release = vi.spyOn(engine, 'releaseAll');

    player.play(TRIPLETS, DEFAULT_TEMPO, NO_SWING);
    at(FIRST_STEP_AT);
    player.setSequence({ events: [], length: TRIPLETS.length }, { swing: NO_SWING });

    expect(release).toHaveBeenCalledWith(FIRST_STEP_AT, 'arp');
  });
});

describe('Player.setSequence and its follow', () => {
  it('asks it once where the playhead goes', () => {
    const { player, at } = playing(BLOCKS);
    const follow = vi.fn(() => step(0));

    at(t(1.5));
    player.setSequence(BLOCKS, { follow: follow, swing: NO_SWING });

    expect(follow).toHaveBeenCalledTimes(1);
  });

  it('plays on where the map sends it past the start of the timeline', () => {
    const { player, at, sounding } = playing(handLoop(16, [0, 16, 60]));

    at(t(2.5));
    player.setSequence(handLoop(32, [0, 32, 60]), { follow: (s) => step(s + 16), swing: NO_SWING });

    expect(player.currentPosition()).toBeCloseTo(18.5, 6);
    expect(sounding(seconds(t(3)))).toEqual([60]);
  });
});
