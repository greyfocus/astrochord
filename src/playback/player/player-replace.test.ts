/** Another loop at another tempo, started at the next step of the one playing. */
import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpRate } from '$core/arpeggio';
import type { Sequence } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, duration, position } from '$core/time';
import {
  Am,
  C,
  EIGHTHS,
  G,
  SLOW_ARP,
  STEP,
  TEST_SOUND_2,
  THIRD_SOUND,
  doubles,
  loopRows,
  loopWithArp,
  playing,
  struckAt,
  struckFrom,
  t,
  tap,
  mixOf,
} from '$playback/fake-engine';
import type { PartsLoop } from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const FAST = bpm(140);
/** A sixteenth at `FAST`, in seconds. */
const FAST_STEP = 3 / 28;
/** `steps` steps of the new loop from `from`. */
const fast = (from: number, steps: number) => ({ from, length: FAST_STEP, steps });

const arpAt = (rate: ArpRate): Sequence =>
  loopWithArp({ degrees: [C, G, Am, C], arp: { ...DEFAULT_ARP, mode: 'up', rate } });
const OLD = loopWithArp({ degrees: [C, G, Am, C], arp: EIGHTHS });
/** A loop unlike `OLD` in meter and sounds. */
const inSixEight = (degrees: PartsLoop['degrees'], arp: PartsLoop['arp']): Sequence =>
  loopWithArp({ degrees, arp, meter: '6/8', chordSound: THIRD_SOUND, arpSound: THIRD_SOUND });
const NEW = inSixEight([Am, G], SLOW_ARP);
const OTHER = inSixEight([G, C, G], EIGHTHS);

type Playing = ReturnType<typeof playing>;

/** The notes of `OLD`'s sounds that start at or after `time`, or sound past it. */
const oldPast = ({ engine }: Playing, time: number) =>
  engine.struck.filter((n) => n.sound !== THIRD_SOUND.id && n.end > time + 1e-9);

/** Plays `OLD` to `at` steps and replaces it with `NEW` there. */
function replaced(at: number, sequence: Sequence = OLD): Playing {
  const parts = playing(sequence, at - 0.1);

  parts.at(t(at));
  parts.player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));

  return parts;
}

describe('Player.replace in the middle of a step of the third bar', () => {
  const T = t(36);
  const parts = replaced(35.4);

  parts.tickThrough(t(35.4) + 0.01, T + 40 * FAST_STEP);

  it('starts the new loop from its first step at the next step, at the new tempo', () => {
    expect(struckFrom(parts.engine.struck, fast(T, 36))).toEqual(loopRows(NEW, fast(T, 36)));
  });

  it('leaves nothing of the old loop at or past that step, and strikes nothing twice', () => {
    expect(oldPast(parts, T)).toEqual([]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });

  it('has no place before that step, and then the new loop’s', () => {
    const { player, at } = replaced(35.4);

    at(t(35.7));
    expect(player.currentPosition()).toBeNull();
    at(T + 1.5 * FAST_STEP);
    expect(player.currentPosition()).toBeCloseTo(1.5, 6);
  });
});

describe('Player.replace and the step it is called in', () => {
  it('still strikes an arpeggio note of the old loop before the next step, at its time', () => {
    const parts = replaced(4.1, arpAt('1/16T'));

    parts.tickThrough(t(4.1) + 0.01, t(7));

    const [note, ...more] = struckAt(parts.engine.struck, t(4 + 2 / 3));

    expect(more).toEqual([]);
    expect(note?.sound).toBe(TEST_SOUND_2.id);
    expect(note?.end).toBeCloseTo(t(5), 9);
  });

  it('makes the step it is called exactly on the new loop’s first', () => {
    const parts = replaced(36);

    parts.tickThrough(t(36) + 0.01, t(36) + 12 * FAST_STEP);

    expect(struckFrom(parts.engine.struck, fast(t(36), 12))).toEqual(
      loopRows(NEW, fast(t(36), 12)),
    );
    expect(oldPast(parts, t(36))).toEqual([]);
  });

  it('releases a preview at once', () => {
    const parts = playing(OLD, 2);

    parts.player.preview(tap(G), DEFAULT_TEMPO, 'natural');
    parts.at(t(3.5));
    parts.player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));

    const preview = parts.engine.struck.filter((n) => n.channel === 'preview');

    expect(preview).not.toHaveLength(0);
    preview.forEach((n) => {
      expect(n.end).toBeLessThanOrEqual(t(3.5) + 1e-9);
    });
  });

  it('lets a held chord and bass ring to the next step, and strikes them again there', () => {
    const block = loopWithArp({ degrees: [C], arp: null });
    const bass = block.events.slice(0, 1).map((e) => ({
      ...e,
      part: 'bass' as const,
      pitch: e.pitch,
      start: position(0),
      length: duration(16),
    }));
    const held = { ...block, events: [...block.events, ...bass] };
    const parts = playing(held, 2.4);

    parts.at(t(2.5));
    parts.player.replace(held, FAST, NO_SWING, mixOf(NATURAL_SHAPES));
    parts.tickThrough(t(2.5) + 0.01, t(4));

    const [before, after] = [
      struckAt(parts.engine.struck, t(0)),
      struckAt(parts.engine.struck, t(3)),
    ];

    expect(before).toHaveLength(4);
    expect(after.map((n) => [n.channel, n.pitch])).toEqual(before.map((n) => [n.channel, n.pitch]));
    before.forEach((n) => {
      expect(n.end).toBeCloseTo(t(3), 9);
    });
  });
});

describe('Player.replace with ticks far apart', () => {
  it('starts at the next step after a gap of two bars before the call', () => {
    const parts = playing(OLD);

    parts.at(t(33.5));
    parts.player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));
    parts.tickThrough(t(33.5) + 0.01, t(34) + 12 * FAST_STEP);

    expect(struckFrom(parts.engine.struck, fast(t(34), 12))).toEqual(
      loopRows(NEW, fast(t(34), 12)),
    );
    expect(oldPast(parts, t(34))).toEqual([]);
  });

  it('is where the new loop should be when the next tick comes two bars late', () => {
    const parts = replaced(3.5);
    const now = t(4) + (NEW.length + 0.5) * FAST_STEP;

    parts.tickAt(now);

    expect(parts.player.currentPosition()).toBeCloseTo(0.5, 6);

    parts.tickThrough(now + 0.01, now + 3 * FAST_STEP);

    const there = NEW.events.filter((e) => e.start <= 2 && 2 < e.start + e.length);

    expect(parts.sounding(t(4) + (NEW.length + 2) * FAST_STEP)).toEqual(
      there.map((e) => e.pitch).sort((a, b) => a - b),
    );
    expect(oldPast(parts, t(4))).toEqual([]);
    parts.player.stop();
    expect(parts.sounding(now + 4 * FAST_STEP)).toEqual([]);
  });
});

interface Second {
  readonly call: (parts: Playing) => void;
  readonly loop: Sequence;
  readonly length: number;
}

describe.each<[string, Second]>([
  [
    'replace',
    {
      call: (p) => {
        p.player.replace(OTHER, FAST, NO_SWING, mixOf(NATURAL_SHAPES));
      },
      loop: OTHER,
      length: FAST_STEP,
    },
  ],
  [
    'setSequence with another loop',
    {
      call: (p) => {
        p.player.setSequence(OTHER, { swing: NO_SWING });
      },
      loop: OTHER,
      length: FAST_STEP,
    },
  ],
  [
    'setSequence with the same loop',
    {
      call: (p) => {
        p.player.setSequence(NEW, { swing: NO_SWING });
      },
      loop: NEW,
      length: FAST_STEP,
    },
  ],
  [
    'setTempo',
    {
      call: (p) => {
        p.player.setTempo(bpm(120));
      },
      loop: NEW,
      length: 0.125,
    },
  ],
])('Player.%s in the step of a replace', (_, { call, loop, length }) => {
  const parts = replaced(4.1, arpAt('1/32'));

  parts.at(t(4.3));
  call(parts);
  parts.tickThrough(t(4.3) + 0.01, t(5) + 30 * length);

  it('strikes the old loop’s note still to come once, at its time', () => {
    const [note, ...more] = struckAt(parts.engine.struck, t(4.5));

    expect(more).toEqual([]);
    expect(note?.sound).toBe(TEST_SOUND_2.id);
    expect(note?.end).toBeLessThanOrEqual(t(5) + 1e-9);
    expect(oldPast(parts, t(5))).toEqual([]);
  });

  it('starts the last loop given at the last tempo given', () => {
    expect(struckFrom(parts.engine.struck, { from: t(5), length, steps: 24 })).toEqual(
      loopRows(loop, { from: t(5), length, steps: 24 }),
    );
    expect(doubles(parts.engine.struck)).toEqual([]);
  });
});

describe('Player.replace back again half a bar later', () => {
  it('starts the first loop from its first step, at its tempo', () => {
    const parts = replaced(35.4);
    const back = t(36) + 7 * FAST_STEP;

    parts.tickThrough(t(35.4) + 0.01, t(36) + 6.4 * FAST_STEP);
    parts.at(t(36) + 6.5 * FAST_STEP);
    parts.player.replace(OLD, DEFAULT_TEMPO, NO_SWING, mixOf(NATURAL_SHAPES));
    parts.tickThrough(t(36) + 6.5 * FAST_STEP + 0.01, back + 20 * STEP);

    expect(struckFrom(parts.engine.struck, { from: back, length: STEP, steps: 16 })).toEqual(
      loopRows(OLD, { from: back, length: STEP, steps: 16 }),
    );
    expect(
      parts.engine.struck.filter((n) => n.sound === THIRD_SOUND.id && n.end > back + 1e-9),
    ).toEqual([]);
  });
});

describe('Player.replace with nothing to go on', () => {
  it('does nothing when stopped', () => {
    const { player, engine } = playing(OLD);

    player.stop();

    const before = engine.played.length;

    player.replace(NEW, FAST, NO_SWING, mixOf(NATURAL_SHAPES));

    expect(player.isPlaying()).toBe(false);
    expect(engine.played).toHaveLength(before);
  });

  it.each<[string, Sequence, boolean]>([
    [
      'an empty sequence',
      { ...NEW, events: [], length: loopWithArp({ degrees: [], arp: null }).length },
      false,
    ],
    ['a sound not loaded', NEW, true],
  ])('stops and releases for %s', (_, sequence, unload) => {
    const parts = playing(OLD, 2);

    if (unload) parts.engine.unload(THIRD_SOUND.id);

    parts.player.replace(sequence, FAST, NO_SWING, mixOf(NATURAL_SHAPES));

    expect(parts.player.isPlaying()).toBe(false);
    expect(parts.sounding(t(3))).toEqual([]);
  });
});
