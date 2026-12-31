/** What of a loop sounds on over the eighth a new swing waits for (ADR 0039). */
import { describe, expect, it } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { velocity } from '$core/sound';
import { FULL_SWING, HEAVY_SWING, NO_SWING } from '$core/swing';
import type { Swing } from '$core/swing';
import { DEFAULT_TEMPO, duration, position } from '$core/time';
import {
  Am,
  C,
  G,
  SLOW,
  TEST_SOUND_2,
  chordsAt,
  mixOf,
  pitchesOf,
  playingAt,
  spans,
  swung,
  t,
  waiting,
} from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

const TRIAD = [48, 52, 55];

/** The loop of `waiting` in full swing, with each of its chord notes changed. */
const chordsRemade = (change: (e: NoteEvent) => NoteEvent, by: Swing = FULL_SWING): Sequence => {
  const loop = swung({ pitches: TRIAD }, by);

  return { ...loop, events: loop.events.map((e) => (e.part === 'chords' ? change(e) : e)) };
};

const RELEASED_AND_JOINED = [
  ...Array<string>(3).fill('0.000-4.000'),
  ...Array<string>(3).fill('4.000-16.000'),
];

describe('What sounds on over the eighth of a new swing', () => {
  it.each<[string, (e: NoteEvent) => NoteEvent, readonly string[]]>([
    ['sound', (e) => ({ ...e, sound: TEST_SOUND_2.id }), RELEASED_AND_JOINED],
    ['velocity', (e) => ({ ...e, velocity: velocity(0.3) }), RELEASED_AND_JOINED],
    [
      'length',
      (e) => ({ ...e, length: duration(e.length - 2) }),
      [...Array<string>(3).fill('0.000-4.000'), ...Array<string>(3).fill('4.000-14.000')],
    ],
    [
      'start',
      (e) => ({ ...e, start: position(e.start + 2), length: duration(e.length - 2) }),
      RELEASED_AND_JOINED,
    ],
  ])('a held note that differs in its %s is released and joined', (_what, change, expected) => {
    const parts = waiting({ pitches: TRIAD });

    parts.at(t(2.6));
    parts.player.setSequence(chordsRemade(change), { swing: FULL_SWING });
    parts.tickThrough(t(2.6), t(6));

    expect(spans(parts, 'chords', [0, 6])).toEqual(expected);
  });

  it('a chord with a pitch more is released and joined whole', () => {
    const parts = waiting({ pitches: TRIAD });

    parts.at(t(2.6));
    parts.player.setSequence(swung({ pitches: [...TRIAD, 60] }), { swing: FULL_SWING });
    parts.tickThrough(t(2.6), t(6));

    expect(spans(parts, 'chords', [0, 6])).toEqual([
      ...Array<string>(3).fill('0.000-4.000'),
      ...Array<string>(4).fill('4.000-16.000'),
    ]);
  });

  it('what an edit joins at that eighth does not count as sounding', () => {
    const parts = playingAt(2.3, swung({}), FULL_SWING);

    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.at(t(2.6));
    parts.player.setSequence(swung({ degrees: [Am, G] }, HEAVY_SWING), { swing: HEAVY_SWING });
    parts.tickThrough(t(2.6), t(6));

    expect(chordsAt(parts, t(4.5))).toEqual(pitchesOf(Am));
  });

  it('a chord changed and changed back while it waits is joined again', () => {
    const parts = waiting();

    parts.at(t(2.6));
    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.at(t(3.2));
    parts.player.setSequence(swung({}), { swing: FULL_SWING });
    parts.tickThrough(t(3.2), t(6));

    expect(chordsAt(parts, t(4.5))).toEqual(pitchesOf(C));
  });

  it('notes of one part that end apart each keep their end', () => {
    const shortened = (e: NoteEvent) => (e.pitch === 52 ? { ...e, length: duration(8) } : e);
    const parts = playingAt(2.3, chordsRemade(shortened, NO_SWING), NO_SWING);

    parts.player.setSequence(chordsRemade(shortened), { swing: FULL_SWING });
    parts.tickThrough(t(2.3), t(10));

    expect(spans(parts, 'chords', [0, 6])).toEqual(['0.000-16.000', '0.000-16.000', '0.000-8.000']);
  });

  it('a new loop hands over none of the notes of the loop that waits', () => {
    const parts = waiting();

    parts.at(t(3.1));
    parts.player.replace(
      swung({ degrees: [G, C] }),
      DEFAULT_TEMPO,
      FULL_SWING,
      mixOf(NATURAL_SHAPES),
    );
    parts.tickThrough(t(3.1), t(4));

    expect(spans(parts, 'arp', [3.1, 4])).toEqual([]);
  });

  it('two tempos and an edit within its eighth leave the position where it is', () => {
    const parts = playingAt(2.3, swung({}, NO_SWING), NO_SWING);

    parts.player.setTempo(SLOW);
    parts.at(t(2.4));
    parts.player.setSequence(swung({}), { swing: FULL_SWING });
    parts.at(t(2.5));
    parts.player.setTempo(DEFAULT_TEMPO);
    parts.at(t(2.6));
    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });

    expect(parts.player.currentPosition()).toBeCloseTo(2.6, 6);
  });
});
