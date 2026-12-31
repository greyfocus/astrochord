/** Strummed chords: notes between steps that begin a gap apart (ADR 0028, 0029). */
import { describe, expect, it } from 'vitest';

import type { Sequence } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import { bpm } from '$core/time';
import {
  C,
  G,
  TEST_SOUND,
  TEST_SOUND_2,
  doubles,
  loopWithArp,
  playing,
  rows,
  struckAt,
  t,
} from '$playback/fake-engine';
import type { PartsLoop } from '$playback/fake-engine';

const BAR = 16;
/** A Slow strum of a triad starts its notes at 0, 0.5 and 1 step. */
const [C4, E4, G4] = [60, 64, 67];
const FAST = bpm(120);
/** How many tempo changes a dragged slider makes here. */
const DRAGGED = 40;

const strummed = (change: Partial<PartsLoop> = {}): Sequence =>
  loopWithArp({ degrees: [C, G], arp: null, strum: 'slow', ...change });

const pitches = (notes: readonly { readonly pitch: number }[]) =>
  notes.map((n) => n.pitch).sort((a, b) => a - b);

describe.each(['fast', 'slow'] as const)('Player with a %s strum', (strum) => {
  it.each(['block', 'pulse'] as const)(
    'hands each note of %s over once, at its own time, across the loop’s end',
    (chordPattern) => {
      const sequence = strummed({ strum, chordPattern });
      const { engine } = playing(sequence, 2 * sequence.length + 1);
      const end = t(2 * sequence.length) - 1e-6;
      const handed = engine.struck.filter((n) => n.time < end);
      const expected = [0, sequence.length].flatMap((pass) =>
        sequence.events.map((e) => ({
          pitch: e.pitch,
          time: t(pass + e.start),
          end: t(pass + e.start + e.length),
        })),
      );

      expect(sequence.events.some((e) => !Number.isInteger(e.start))).toBe(true);
      expect(handed).toHaveLength(expected.length);
      handed
        .map(({ pitch, time, end: ends }) => ({ pitch, time, end: ends }))
        .sort((a, b) => a.time - b.time || a.pitch - b.pitch)
        .forEach((note, i) => {
          const want = expected[i];

          expect(note.pitch).toBe(want?.pitch);
          expect(note.time).toBeCloseTo(want?.time ?? 0, 9);
          expect(note.end).toBeCloseTo(want?.end ?? 0, 9);
        });
      expect(doubles(engine.struck)).toEqual([]);
    },
  );
});

/** Plays `before`, sets `after` at `at` steps and plays on to the end of the loop. */
function edited(before: Sequence, after: Sequence, at: number) {
  const parts = playing(before, at - 0.1);

  parts.at(t(at));
  parts.player.setSequence(after, { swing: NO_SWING });
  parts.tickThrough(t(at) + 0.01, t(BAR));

  return parts;
}

/** Between the first and second note of the strike, and between the second and third. */
describe.each([0.25, 0.75])('Player edited %s steps into a Slow strike', (at) => {
  it('strikes the notes still to come once in another chord sound, and joins the begun', () => {
    const { engine, sounding } = edited(strummed(), strummed({ chordSound: TEST_SOUND_2 }), at);
    const fresh = engine.struck.filter((n) => n.sound === TEST_SOUND_2.id && n.time < t(BAR));
    const begun = at < 0.5 ? [C4] : [C4, E4];

    expect(doubles(engine.struck)).toEqual([]);
    expect(pitches(struckAt(fresh, t(0.5)))).toEqual(at < 0.5 ? [E4] : []);
    expect(pitches(struckAt(fresh, t(1)))).toEqual([...begun, G4]);
    expect(fresh).toHaveLength(3);
    expect(engine.struck.filter((n) => n.sound === TEST_SOUND.id && n.end > t(at) + 1e-9)).toEqual(
      [],
    );
    expect(sounding(t(2))).toEqual([C4, E4, G4]);
  });

  it('leaves the strike alone when a later chord changes', () => {
    const next = strummed({ degrees: [C, C] });
    const { engine } = edited(strummed(), next, at);
    const unedited = playing(next, BAR);

    expect(rows(engine.struck)).toEqual(rows(unedited.engine.struck));
  });

  it('joins every note once at the next step when Strum is switched off', () => {
    const { engine, sounding } = edited(strummed(), strummed({ strum: 'off' }), at);
    const afterEdit = engine.struck.filter((n) => n.time > t(at) && n.time < t(BAR) - 1e-6);

    expect(pitches(afterEdit)).toEqual([C4, E4, G4]);
    expect(pitches(struckAt(afterEdit, t(1)))).toEqual([C4, E4, G4]);
    expect(sounding(t(at) + 1e-6)).toEqual([]);
    expect(sounding(t(2))).toEqual([C4, E4, G4]);
  });
});

describe('Player.setTempo dragged during a Slow strike', () => {
  const run = (changes: (parts: ReturnType<typeof playing>) => void) => {
    const parts = playing(strummed(), 0.02);

    changes(parts);
    parts.tickThrough(t(0.95), t(BAR));

    return parts.engine.struck;
  };

  const once = run(({ player, at }) => {
    at(t(0.05));
    player.setTempo(FAST);
  });

  it('strikes the begun notes again once at the next step and keeps the one to come', () => {
    expect(doubles(once)).toEqual([]);
    expect(struckAt(once, t(0)).map((n) => n.pitch)).toEqual([C4]);
    expect(struckAt(once, t(0.5)).map((n) => n.pitch)).toEqual([E4]);
    expect(pitches(struckAt(once, t(1)))).toEqual([C4, E4, G4]);
  });

  it(`gives the same notes for ${String(DRAGGED)} changes within a step as for one`, () => {
    const dragged = run(({ player, at, tickAt }) => {
      for (let i = 1; i <= DRAGGED; i += 1) {
        const time = t(0.05 + (i * 0.9) / DRAGGED);

        at(time);
        player.setTempo(i === DRAGGED ? FAST : bpm(60 + ((i * 37) % 140)));
        tickAt(time);
      }
    });

    expect(rows(dragged)).toEqual(rows(once));
    expect(doubles(dragged)).toEqual([]);
  });
});
