import { describe, expect, it } from 'vitest';

import { NO_SWING } from '$core/swing';
import { bpm, step } from '$core/time';
import {
  Am,
  C,
  G,
  STEP,
  handLoop,
  loop,
  playing,
  rows,
  struckAt as at,
  t,
  tripletLoop,
} from '$playback/fake-engine';

const TRIPLETS = tripletLoop([60, 64]);
const OTHER = tripletLoop([67, 71]);
const GAP = 4 / 3;
/** `TRIPLETS` up to its second note, with other pitches from there on. */
const LATER = handLoop(
  16,
  ...Array.from({ length: 12 }, (_, i) => {
    const pitch = i === 0 ? 60 : i % 2 === 0 ? 67 : 71;

    return [(i * 4) / 3, 4 / 3, pitch] as const;
  }),
);
const FAST = bpm(120);
const FAST_STEP = 0.125;

describe('Player with notes between steps', () => {
  it('hands every note over once, at its own time, across the loop’s end', () => {
    const { engine } = playing(TRIPLETS, 33);
    const notes = engine.struck.filter((n) => n.time < t(32) - 1e-6);

    expect(notes).toHaveLength(24);
    notes.forEach((n, i) => {
      expect(n.time).toBeCloseTo(t(i * GAP), 9);
      expect(n.end).toBeCloseTo(t((i + 1) * GAP), 9);
    });
  });

  it('strikes the note still to come once when the loop is set again', () => {
    const { player, engine, at: moveTo, tickThrough } = playing(TRIPLETS);

    moveTo(t(1.1));
    player.setSequence(TRIPLETS, { swing: NO_SWING });
    tickThrough(t(1.1), t(3));

    const [note, ...more] = at(engine.struck, t(GAP));

    expect(more).toEqual([]);
    expect(note?.end).toBeCloseTo(t(2 * GAP), 9);
    expect(at(engine.struck, t(2))).toEqual([]);
  });

  it('releases a note begun between steps that changed, and joins the new one', () => {
    const { player, engine, at: moveTo, tickThrough, sounding } = playing(TRIPLETS);

    moveTo(t(1.5));
    player.setSequence(OTHER, { swing: NO_SWING });

    expect(sounding(t(1.5) + 1e-6)).toEqual([]);

    tickThrough(t(1.5), t(2.5));

    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
    expect(sounding(t(2.5))).toEqual([71]);
  });

  it('counts a note begun between steps as sounding when it compares the parts', () => {
    const { player, engine, at: moveTo, tickThrough, sounding } = playing(TRIPLETS);

    moveTo(t(1.5));
    player.setSequence(LATER, { swing: NO_SWING });

    expect(sounding(t(1.5) + 1e-6)).toEqual([]);

    tickThrough(t(1.5), t(2.5));

    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
  });

  it('strikes the new note still to come once, though its part changed', () => {
    const { player, engine, at: moveTo, tickThrough } = playing(TRIPLETS);

    moveTo(t(1.1));
    player.setSequence(OTHER, { swing: NO_SWING });
    tickThrough(t(1.1), t(2.5));

    expect(at(engine.struck, t(GAP)).map((n) => n.pitch)).toEqual([71]);
    expect(at(engine.struck, t(2))).toEqual([]);
  });
});

describe('Player.setTempo between steps', () => {
  it('keeps the time of the note still to come, ends it at the step and joins it there', () => {
    const { player, engine, at: moveTo, tickThrough } = playing(TRIPLETS);

    moveTo(t(1.1));
    player.setTempo(FAST);
    tickThrough(t(1.1), t(3));

    expect(at(engine.struck, t(GAP))[0]?.end).toBeCloseTo(t(2), 9);
    // Given only up to the step, not left for the joined note to cut off.
    expect(at(engine.struck, t(GAP))[0]?.duration).toBeCloseTo((2 / 3) * STEP, 9);

    const [joined, ...more] = at(engine.struck, t(2));

    expect(more).toEqual([]);
    expect(joined?.pitch).toBe(64);
    expect(joined?.duration).toBeCloseTo((2 / 3) * FAST_STEP, 9);
    expect(at(engine.struck, t(2) + (2 / 3) * FAST_STEP)).toHaveLength(1);
  });

  it('cuts and joins the notes of a loop set in the same step, not the old ones', () => {
    const { player, engine, at: moveTo, tickThrough } = playing(TRIPLETS);

    moveTo(t(1.1));
    player.setTempo(FAST);
    moveTo(t(1.3));
    player.setSequence(LATER, { swing: NO_SWING });
    tickThrough(t(1.3), t(3));

    // Given only up to the step, not left for the joined note to cut off.
    expect(at(engine.struck, t(GAP))[0]?.duration).toBeCloseTo((2 / 3) * STEP, 9);
    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
  });

  it('gives the same notes for three changes and a loop set again as for one change', () => {
    const changed = (calls: (parts: ReturnType<typeof playing>) => void) => {
      const parts = playing(TRIPLETS);

      calls(parts);
      parts.tickThrough(t(1.4), t(6));

      return rows(parts.engine.struck);
    };

    const once = changed(({ player, at: moveTo }) => {
      moveTo(t(1.05));
      player.setTempo(FAST);
    });
    const often = changed(({ player, at: moveTo }) => {
      moveTo(t(1.05));
      player.setTempo(bpm(150));
      moveTo(t(1.2));
      player.setTempo(bpm(60));
      moveTo(t(1.3));
      player.setTempo(FAST);
      moveTo(t(1.32));
      player.setSequence(TRIPLETS, { swing: NO_SWING });
    });

    expect(often).toEqual(once);
  });
});

describe('Player after a late tick between steps', () => {
  it('joins the note that began before the tick and hands over the next at its time', () => {
    const { engine, tickAt } = playing(TRIPLETS);

    tickAt(t(5.5));

    const [joined] = at(engine.struck, t(6));

    expect(joined?.duration).toBeCloseTo((2 / 3) * STEP, 9);
    expect(at(engine.struck, t(4 * GAP))).toEqual([]);
    expect(at(engine.struck, t(5 * GAP))).toHaveLength(1);
  });

  it('hands over the note of the current step that is still to come', () => {
    const { engine, tickAt } = playing(TRIPLETS);

    tickAt(t(5.2));

    expect(at(engine.struck, t(4 * GAP))).toHaveLength(1);
    expect(at(engine.struck, t(6))).toEqual([]);
  });
});

describe('Player after a late tick a rounding error from a note’s start', () => {
  it.each([0, 1e-12, -1e-12])('strikes that note once, %s s off', (off) => {
    const { engine, tickAt, tickThrough } = playing(TRIPLETS);

    tickAt(t(4 * GAP) + off);
    tickThrough(t(4 * GAP) + 0.01, t(6.5));

    expect(at(engine.struck, t(4 * GAP))).toHaveLength(1);
    expect(at(engine.struck, t(6))).toEqual([]);
  });
});

describe.each([
  ['block chords', loop(C, G), loop(Am, C, G)],
  ['triplets', tripletLoop([60, 64], [62, 65]), tripletLoop([72, 76], [60, 64], [62, 65])],
])('Player with a bar of %s moved by one bar', (_, before, after) => {
  it('releases and strikes nothing again, wherever in the step it moves', () => {
    const run = (moveAt: number | null) => {
      const parts = playing(before, 0.9);

      if (moveAt !== null) {
        parts.at(moveAt);
        parts.player.setSequence(after, {
          follow: (position) => step(position + 16),
          swing: NO_SWING,
        });
      }

      parts.tickThrough(t(2), t(20));

      return rows(parts.engine.struck, t(32) - 1e-6);
    };

    const unmoved = run(null);
    const places = Array.from({ length: 200 }, (_value, i) => t(1 + i / 200));

    expect(places.filter((place) => run(place).join() !== unmoved.join())).toEqual([]);
  });
});

describe('Player.setSequence from short notes to long ones', () => {
  it('leaves nothing of the old loop sounding', () => {
    const slots = Array.from({ length: 24 }, (_, i) => [(i * 4) / 6, 4 / 6, 60 + (i % 2)] as const);
    const quarters = [0, 4, 8, 12].map((start) => [start, 4, 72] as const);
    const { player, engine, at: moveTo, tickThrough } = playing(handLoop(16, ...slots), 0.3);

    moveTo(t(0.5));
    player.setSequence(handLoop(16, ...quarters), { swing: NO_SWING });
    tickThrough(t(0.5), t(20));

    const old = engine.struck.filter((n) => n.pitch !== 72);

    expect(old.filter((n) => n.end > t(0.5) + 1e-9)).toEqual([]);
  });
});
