/** Which envelope each note is handed over with (ADR 0032). */
import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { Part } from '$core/arrangement';
import { envelopeOf } from '$core/sound';
import type { Envelope, Shape, SoundInfo } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds } from '$core/time';
import {
  C,
  EIGHTHS,
  G,
  STEP,
  TEST_SOUND,
  TEST_SOUND_2,
  THIRD_SOUND,
  loop,
  loopWithArp,
  playing,
  started,
  struckAt,
  t,
  tap,
  mixOf,
} from '$playback/fake-engine';
import type { StruckNote } from '$playback/fake-engine';

import { NATURAL_SHAPES, envelopeFor } from './shapes';
import type { Shapes } from './shapes';

const CUSTOM: Envelope = {
  attack: seconds(0.3),
  decay: seconds(0.7),
  sustain: 0.1,
  release: seconds(2),
};
const SHAPES: Shapes = { ...NATURAL_SHAPES, chords: 'long-tail', arp: CUSTOM };
const LOOP = loopWithArp({ degrees: [C, G], arp: EIGHTHS });
const ONE_SOUND = loopWithArp({ degrees: [C, G], arp: EIGHTHS, arpSound: TEST_SOUND });
const FAST = bpm(140);

const inChannel = (notes: readonly StruckNote[], channel: Part | 'preview') =>
  notes.filter((note) => note.channel === channel);

/** The envelopes of a part's notes, each one once. */
const envelopes = (notes: readonly StruckNote[], channel: Part | 'preview') => [
  ...new Set(inChannel(notes, channel).map((note) => JSON.stringify(note.envelope))),
];

/** What `envelopes` gives when every note has `shape` in `sound`. */
const all = (shape: Shape, sound: SoundInfo) => [JSON.stringify(envelopeOf(shape, sound.envelope))];

const from = (notes: readonly StruckNote[], time: number) =>
  notes.filter((note) => note.time > time - 1e-9);

describe('the shapes of a loop', () => {
  it('are each sound’s own until any is set', () => {
    const { struck } = playing(LOOP, 4).engine;

    expect(envelopes(struck, 'chords')).toEqual(all('natural', TEST_SOUND));
    expect(envelopes(struck, 'arp')).toEqual(all('natural', TEST_SOUND_2));
  });

  it('hold from the first note when set before it plays, apart in one sound too', () => {
    const { player, engine, tickThrough } = started();

    player.setShapes(SHAPES);
    player.play(ONE_SOUND, DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(4));

    expect(envelopes(engine.struck, 'chords')).toEqual(all('long-tail', TEST_SOUND));
    expect(envelopes(engine.struck, 'arp')).toEqual(all(CUSTOM, TEST_SOUND));
  });

  it('change for the notes to come and touch none handed over', () => {
    const { player, engine, at, tickThrough } = playing(LOOP, 2.5);

    at(t(2.5));

    const before = engine.struck;

    player.setShapes(SHAPES);

    expect(engine.struck).toEqual(before);

    tickThrough(t(2.5) + 0.01, t(18));

    const later = engine.struck.slice(before.length);

    expect(engine.struck.slice(0, before.length)).toEqual(before);
    expect(inChannel(later, 'chords')).not.toHaveLength(0);
    expect(envelopes(later, 'chords')).toEqual(all('long-tail', TEST_SOUND));
    expect(envelopes(later, 'arp')).toEqual(all(CUSTOM, TEST_SOUND_2));
  });

  it.each<[string, Shape]>([
    ['Natural is the new sound’s own', 'natural'],
    ['a custom one stays', CUSTOM],
  ])('after another sound for a part, %s', (_, shape) => {
    const { player, engine, at, tickThrough } = playing(LOOP, 2.5);

    player.setShapes({ ...NATURAL_SHAPES, arp: shape });
    at(t(2.5));
    player.setSequence(loopWithArp({ degrees: [C, G], arp: EIGHTHS, arpSound: THIRD_SOUND }), {
      swing: NO_SWING,
    });
    tickThrough(t(2.5) + 0.01, t(8));

    const later = from(engine.struck, t(4)).filter((note) => note.sound === THIRD_SOUND.id);

    expect(envelopes(later, 'arp')).toEqual(all(shape, THIRD_SOUND));
  });

  it('are what a tempo change strikes the sounding notes again with', () => {
    const { player, engine, at } = playing(LOOP, 2.5);

    player.setShapes(SHAPES);
    at(t(2.5));
    player.setTempo(FAST);

    const again = struckAt(engine.struck, t(3));

    expect(envelopes(again, 'chords')).toEqual(all('long-tail', TEST_SOUND));
  });
});

describe('the shapes of a loop that replaces another', () => {
  /** An arpeggio with a note between the steps, at 4 and two thirds. */
  const OLD = loopWithArp({ degrees: [C, G], arp: { ...DEFAULT_ARP, mode: 'up', rate: '1/16T' } });
  const BETWEEN = t(4 + 2 / 3);
  const OLD_SHAPES: Shapes = { ...NATURAL_SHAPES, arp: 'soft' };

  it.each<[string, (parts: ReturnType<typeof playing>) => void]>([
    ['nothing else', () => undefined],
    [
      'another one',
      ({ player }) => {
        player.replace(ONE_SOUND, FAST, NO_SWING, mixOf(SHAPES));
      },
    ],
    [
      'an edit',
      ({ player }) => {
        player.setSequence(ONE_SOUND, { swing: NO_SWING });
      },
    ],
  ])('leave the old one’s last notes theirs, with %s before the step', (_, then) => {
    const parts = playing(OLD, 3);

    parts.player.setShapes(OLD_SHAPES);
    parts.tickThrough(t(3) + 0.01, t(4.1));
    parts.player.replace(LOOP, FAST, NO_SWING, mixOf(SHAPES));
    parts.at(t(4.2));
    then(parts);
    parts.tickThrough(t(4.2) + 0.01, t(6));

    const last = struckAt(parts.engine.struck, BETWEEN);
    const first = struckAt(parts.engine.struck, t(5));

    expect(last).toHaveLength(1);
    expect(envelopes(last, 'arp')).toEqual(all('soft', TEST_SOUND_2));
    expect(envelopes(first, 'chords')).toEqual(all('long-tail', TEST_SOUND));
    // A custom envelope is the same in either sound.
    expect(envelopes(first, 'arp')).toEqual(all(CUSTOM, TEST_SOUND));
  });
});

describe('the shape of a preview', () => {
  it('is the one given, and the loop keeps its own', () => {
    const { player, engine, at, tickThrough } = playing(loop(C, G), 2.5);

    player.setShapes(SHAPES);
    at(t(2.5));
    player.preview(tap(G), DEFAULT_TEMPO, 'short');
    tickThrough(t(2.5) + STEP, t(18));

    expect(envelopes(engine.struck, 'preview')).toEqual(all('short', TEST_SOUND));
    expect(envelopes(from(engine.struck, t(16)), 'chords')).toEqual(all('long-tail', TEST_SOUND));
  });
});

it('envelopeFor refuses a sound the engine does not have', () => {
  const [event] = tap(C).events;

  expect(event).toBeDefined();

  if (event !== undefined) expect(() => envelopeFor([], event, 'natural')).toThrow('Unknown sound');
});
