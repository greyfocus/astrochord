/** Calls made between a `replace` and the step where its loop starts. */
import { describe, expect, it } from 'vitest';

import { NO_SWING } from '$core/swing';
import { bpm } from '$core/time';
import {
  C,
  G,
  THIRD_SOUND,
  loop,
  loopWithArp,
  playing,
  struckAt,
  t,
  mixOf,
} from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const FAST = bpm(140);
/** A Slow strum of a triad starts its notes at 0, 0.5 and 1 step. */
const STRUMMED = loopWithArp({ degrees: [C, G], arp: null, strum: 'slow' });
const [C4, E4] = [60, 64];
const NEW = loopWithArp({ degrees: [G], arp: null, chordSound: THIRD_SOUND });

type Playing = ReturnType<typeof playing>;

describe.each<[string, (parts: Playing) => void]>([
  ['nothing else', () => undefined],
  [
    'another tempo before its second note',
    (p) => {
      p.player.setTempo(bpm(120));
    },
  ],
])('Player.replace between two notes of a strum, then %s', (_, then) => {
  it('strikes the second once at its time, and ends both at the next step', () => {
    const parts = playing(STRUMMED, 0.1);

    parts.at(t(0.25));
    parts.player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));
    parts.at(t(0.4));
    then(parts);
    parts.tickThrough(t(0.4) + 0.01, t(4));

    const [first, second] = [t(0), t(0.5)].map((time) => struckAt(parts.engine.struck, time));

    expect(first?.map((n) => n.pitch)).toEqual([C4]);
    expect(second?.map((n) => n.pitch)).toEqual([E4]);
    expect(first?.[0]?.end).toBeCloseTo(t(1), 9);
    expect(second?.[0]?.end).toBeCloseTo(t(1), 9);
    expect(struckAt(parts.engine.struck, t(1)).map((n) => n.sound)).toEqual(
      NEW.events.filter((e) => e.start === 0).map((e) => e.sound),
    );
  });
});

describe.each([
  ['at once', 2.5],
  ['a little later, before the new loop starts', 2.9],
])('Player stopped %s after a replace', (_, at) => {
  it('leaves nothing sounding', () => {
    const parts = playing(loop(C, G), 2.4);

    parts.at(t(2.5));
    parts.player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));
    parts.at(t(at));
    parts.player.stop();
    parts.tickThrough(t(at) + 0.01, t(6));

    expect(parts.engine.struck).not.toHaveLength(0);
    expect(parts.engine.struck.filter((n) => n.end > t(at) + 1e-9)).toEqual([]);
  });
});
