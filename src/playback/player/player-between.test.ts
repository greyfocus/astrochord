import { describe, expect, it } from 'vitest';

import { DEFAULT_TEMPO, bpm, step } from '$core/time';
import { Am, C, G, STEP, handLoop, loop, started, t, tripletLoop } from '$playback/fake-engine';
import type { StruckNote } from '$playback/fake-engine';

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

/** Within a nanosecond. */
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

const at = (notes: readonly StruckNote[], time: number) => notes.filter((n) => near(n.time, time));

const rows = (notes: readonly StruckNote[], before = Infinity) =>
  notes
    .filter((n) => n.time < before)
    .map((n) => `${n.time.toFixed(6)} ${String(n.pitch)} ${n.end.toFixed(6)}`)
    .sort();

/** Pairs of notes struck twice: one pitch at one time. */
function doubles(notes: readonly StruckNote[]): readonly string[] {
  const keys = notes.map((n) => `${n.time.toFixed(6)} ${n.channel} ${String(n.pitch)}`);

  return keys.filter((key, i) => keys.indexOf(key) !== i);
}

/** A player looping `sequence`, ticked up to `steps` steps in. */
function playing(sequence = TRIPLETS, steps = 1) {
  const parts = started();

  parts.player.play(sequence, DEFAULT_TEMPO);
  parts.tickThrough(10.025, t(steps));

  return parts;
}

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
    const { player, engine, at: moveTo, tickThrough } = playing();

    moveTo(t(1.1));
    player.setSequence(TRIPLETS);
    tickThrough(t(1.1), t(3));

    const [note, ...more] = at(engine.struck, t(GAP));

    expect(more).toEqual([]);
    expect(note?.end).toBeCloseTo(t(2 * GAP), 9);
    expect(at(engine.struck, t(2))).toEqual([]);
  });

  it('releases a note begun between steps that changed, and joins the new one', () => {
    const { player, engine, at: moveTo, tickThrough, sounding } = playing();

    moveTo(t(1.5));
    player.setSequence(OTHER);

    expect(sounding(t(1.5) + 1e-6)).toEqual([]);

    tickThrough(t(1.5), t(2.5));

    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
    expect(sounding(t(2.5))).toEqual([71]);
  });
  it('counts a note begun between steps as sounding when it compares the parts', () => {
    const { player, engine, at: moveTo, tickThrough, sounding } = playing();

    moveTo(t(1.5));
    player.setSequence(LATER);

    expect(sounding(t(1.5) + 1e-6)).toEqual([]);

    tickThrough(t(1.5), t(2.5));

    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
  });

  it('strikes the new note still to come once, though its part changed', () => {
    const { player, engine, at: moveTo, tickThrough } = playing();

    moveTo(t(1.1));
    player.setSequence(OTHER);
    tickThrough(t(1.1), t(2.5));

    expect(at(engine.struck, t(GAP)).map((n) => n.pitch)).toEqual([71]);
    expect(at(engine.struck, t(2))).toEqual([]);
  });
});

describe('Player.setTempo between steps', () => {
  it('keeps the time of the note still to come, ends it at the step and joins it there', () => {
    const { player, engine, at: moveTo, tickThrough } = playing();

    moveTo(t(1.1));
    player.setTempo(FAST);
    tickThrough(t(1.1), t(3));

    expect(at(engine.struck, t(GAP))[0]?.end).toBeCloseTo(t(2), 9);

    const [joined, ...more] = at(engine.struck, t(2));

    expect(more).toEqual([]);
    expect(joined?.pitch).toBe(64);
    expect(joined?.duration).toBeCloseTo((2 / 3) * FAST_STEP, 9);
    expect(at(engine.struck, t(2) + (2 / 3) * FAST_STEP)).toHaveLength(1);
  });

  it('cuts and joins the notes of a loop set in the same step, not the old ones', () => {
    const { player, engine, at: moveTo, tickThrough } = playing();

    moveTo(t(1.1));
    player.setTempo(FAST);
    moveTo(t(1.3));
    player.setSequence(LATER);
    tickThrough(t(1.3), t(3));

    // Given only up to the step, not left for the joined note to cut off.
    expect(at(engine.struck, t(GAP))[0]?.duration).toBeCloseTo((2 / 3) * STEP, 9);
    expect(at(engine.struck, t(2)).map((n) => n.pitch)).toEqual([71]);
  });

  it('gives the same notes for three changes and a loop set again as for one change', () => {
    const changed = (calls: (parts: ReturnType<typeof playing>) => void) => {
      const parts = playing();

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
      player.setSequence(TRIPLETS);
    });

    expect(often).toEqual(once);
  });
});

describe('Player after a late tick between steps', () => {
  it('joins the note that began before the tick and hands over the next at its time', () => {
    const { engine, tickAt } = playing();

    tickAt(t(5.5));

    const [joined] = at(engine.struck, t(6));

    expect(joined?.duration).toBeCloseTo((2 / 3) * STEP, 9);
    expect(at(engine.struck, t(4 * GAP))).toEqual([]);
    expect(at(engine.struck, t(5 * GAP))).toHaveLength(1);
  });

  it('hands over the note of the current step that is still to come', () => {
    const { engine, tickAt } = playing();

    tickAt(t(5.2));

    expect(at(engine.struck, t(4 * GAP))).toHaveLength(1);
    expect(at(engine.struck, t(6))).toEqual([]);
  });
});

describe.each([
  ['triplets', TRIPLETS],
  ['block chords', loop(C, G)],
])('Player edited exactly on a step, with %s', (_, sequence) => {
  // On the step, and a rounding error to either side of it.
  it.each([0, 1e-12, -1e-12])('strikes each note once, %s s off', (off) => {
    for (const steps of [4, 16]) {
      const edits = [
        (p: ReturnType<typeof playing>) => {
          p.player.setSequence(sequence);
        },
        (p: ReturnType<typeof playing>) => {
          p.player.setTempo(DEFAULT_TEMPO);
        },
      ];

      for (const edit of edits) {
        const parts = playing(sequence, steps - 0.3);

        parts.at(t(steps) + off);
        edit(parts);
        parts.tickThrough(t(steps) + 0.01, t(steps + 6));

        expect(doubles(parts.engine.struck)).toEqual([]);
        expect(parts.engine.struck.filter((n) => n.end - n.time < 1e-6)).toEqual([]);
      }
    }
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
        parts.player.setSequence(after, (position) => step(position + 16));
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
    player.setSequence(handLoop(16, ...quarters));
    tickThrough(t(0.5), t(20));

    const old = engine.struck.filter((n) => n.pitch !== 72);

    expect(old.filter((n) => n.end > t(0.5) + 1e-9)).toEqual([]);
  });
});
