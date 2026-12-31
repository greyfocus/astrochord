/** Tied chords: notes that ring on over the bar lines, edited while they sound (ADR 0028). */
import { describe, expect, it } from 'vitest';

import type { Sequence } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import { bpm } from '$core/time';
import { C, G, TempoMap, doubles, loopWithArp, playing, struckAt, t } from '$playback/fake-engine';
import type { PartsLoop } from '$playback/fake-engine';

/** E minor shares E and G with C, and G and B with G major. */
const Em = 3;
const BAR = 16;
const [C4, E4, G4, B4, D5] = [60, 64, 67, 71, 74];
/** When an edit comes, half way through the sixth step. */
const AT = 5.5;
const FAST = bpm(120);

const tied = (degrees: PartsLoop['degrees'], change: Partial<PartsLoop> = {}): Sequence =>
  loopWithArp({ degrees, arp: null, chordPattern: 'tied', ...change });

const BEFORE = tied([C, Em, G]);

/** What the loop has sounding at a place, lowest first. */
function written(sequence: Sequence, steps: number): readonly number[] {
  const at = steps % sequence.length;

  return sequence.events
    .filter((e) => e.start <= at && at < e.start + e.length)
    .map((e) => e.pitch)
    .sort((a, b) => a - b);
}

/** The first steps from `from` to `to` where what sounds, sampled mid-step, is not the loop's. */
function wrong(
  parts: ReturnType<typeof playing>,
  sequence: Sequence,
  [from, to]: readonly [number, number],
  timeOf: (steps: number) => number = t,
): readonly string[] {
  return Array.from({ length: to - from }, (_, i) => from + i).flatMap((step) => {
    const heard = parts.sounding(timeOf(step + 0.5)).join();
    const want = written(sequence, step + 0.5).join();

    return heard === want ? [] : [`step ${String(step)}: ${heard} for ${want}`];
  });
}

describe('Player with tied chords', () => {
  const { engine, sounding } = playing(BEFORE, 2 * BEFORE.length);

  it('strikes nothing again at the bar lines', () => {
    expect(struckAt(engine.struck, t(BAR)).map((n) => n.pitch)).toEqual([B4]);
    expect(struckAt(engine.struck, t(2 * BAR)).map((n) => n.pitch)).toEqual([D5]);
    expect(sounding(t(BAR + 0.5))).toEqual([E4, G4, B4]);
  });

  it('strikes all of bar 1 again on the next pass', () => {
    const next = struckAt(engine.struck, t(BEFORE.length));

    expect(next.map((n) => n.pitch).sort((a, b) => a - b)).toEqual([C4, E4, G4]);
  });
});

describe.each([
  ['a chord added', tied([C, Em, G, G])],
  ['the second chord changed', tied([C, G, G])],
  ['the later chords swapped', tied([C, G, Em])],
  ['the last chord removed', tied([C, Em])],
])('Player with %s under a tie', (_, after) => {
  it('sounds what the new loop says from the next step, and nothing hangs', () => {
    const parts = playing(BEFORE, AT - 0.5);

    parts.at(t(AT));
    parts.player.setSequence(after, { swing: NO_SWING });
    parts.tickThrough(t(AT) + 0.01, t(2 * after.length));

    expect(wrong(parts, after, [Math.ceil(AT), 2 * after.length])).toEqual([]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});

/** In bar 1, and in bar 3 while a note of bar 1 still rings. */
describe.each([AT, 2 * BAR + AT])('Player.setTempo at step %s of a tied loop', (at) => {
  it('keeps what rings and strikes the new pass from the start', () => {
    const parts = playing(BEFORE, at - 0.5);
    const tempos = new TempoMap();
    const to = 2 * BEFORE.length;

    parts.at(t(at));
    parts.player.setTempo(FAST);
    tempos.change(t(at), FAST);
    parts.tickThrough(t(at) + 0.01, tempos.timeOf(to));

    expect(wrong(parts, BEFORE, [Math.ceil(at), to], (s) => tempos.timeOf(s))).toEqual([]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});

describe('Player with the tied part switched off and on', () => {
  it('is silent while off and joins the ringing notes when on', () => {
    const off = tied([C, Em, G], { chordsOff: true });
    const parts = playing(BEFORE, AT - 0.5);
    const on = BAR + AT;

    parts.at(t(AT));
    parts.player.setSequence(off, { swing: NO_SWING });
    parts.tickThrough(t(AT) + 0.01, t(on - 0.5));
    parts.at(t(on));
    parts.player.setSequence(BEFORE, { swing: NO_SWING });
    parts.tickThrough(t(on) + 0.01, t(2 * BEFORE.length));

    expect(parts.sounding(t(AT) + 1e-6)).toEqual([]);
    expect(wrong(parts, off, [Math.ceil(AT), Math.floor(on)])).toEqual([]);
    expect(wrong(parts, BEFORE, [Math.ceil(on), 2 * BEFORE.length])).toEqual([]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});

/** Into bar 3, where bar 1's notes still ring, and into the next pass. */
describe.each([2 * BAR + AT, BEFORE.length + BAR + AT])(
  'Player with a tied loop and a tick as late as step %s',
  (late) => {
    it('sounds what the loop says from then on', () => {
      const parts = playing(BEFORE, AT);
      const to = 2 * BEFORE.length;

      parts.tickAt(t(late));
      parts.tickThrough(t(late) + 0.01, t(to));

      expect(wrong(parts, BEFORE, [Math.ceil(late), to])).toEqual([]);
      expect(doubles(parts.engine.struck)).toEqual([]);
    });
  },
);

describe.each<[string, Partial<PartsLoop>, number]>([
  ['during a tie', {}, BAR + 4.5],
  ['during a strike', { chordPattern: 'block', strum: 'slow' }, 0.75],
  ['during a later strike', { chordPattern: 'block', strum: 'slow' }, BAR + 0.75],
])('Player from 4/4 to 6/8 %s', (_, settings, at) => {
  const before = tied([C, Em, G], settings);
  const after = tied([C, Em, G], { ...settings, meter: '6/8' });
  const parts = playing(before, at - 0.25);

  parts.at(t(at));
  parts.player.setSequence(after, { swing: NO_SWING });

  const handedBefore = parts.engine.struck.filter((n) => n.time < t(at));

  parts.tickThrough(t(at) + 0.01, t(2 * after.length));

  it('ends the old loop’s notes and sounds the new loop’s', () => {
    expect(handedBefore.length).toBeGreaterThan(0);
    expect(handedBefore.filter((n) => n.end > t(at) + 1e-9)).toEqual([]);
    expect(wrong(parts, after, [Math.ceil(at), 2 * after.length])).toEqual([]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});
