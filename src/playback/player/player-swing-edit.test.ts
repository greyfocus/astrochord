/**
 * Edits and changes of tempo in a loop with swing, which join at eighths only (ADR 0039).
 */
import { describe, expect, it } from 'vitest';

import { FULL_SWING } from '$core/swing';
import { bpm } from '$core/time';
import {
  Am,
  C,
  G,
  STEP,
  doubles,
  mixOf,
  pitchesOf,
  struckAt,
  t,
  chordsAt,
  DOWN,
  LATE,
  playingAt,
  SLOW,
  SLOW_STEP,
  spans,
  swung,
} from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

describe('In a loop with swing', () => {
  it.each([2.3, 3.1])('a change of tempo at step %s takes hold at the next eighth', (at) => {
    const parts = playingAt(at, swung({}), FULL_SWING);

    parts.player.setTempo(SLOW);
    parts.tickThrough(t(at), t(8));

    // One step of the new tempo is 1.6 of the old one.
    const slow = SLOW_STEP / STEP;

    expect(spans(parts, 'arp', [2, 4 + 2 * slow])).toEqual([
      '2.000-3.240',
      '3.240-4.000',
      `4.000-${(4 + LATE * slow).toFixed(3)}`,
      `${(4 + LATE * slow).toFixed(3)}-${(4 + 2 * slow).toFixed(3)}`,
    ]);
    expect(spans(parts, 'chords', [0, 8])).toEqual([
      ...Array<string>(3).fill('0.000-4.000'),
      ...Array<string>(3).fill(`4.000-${(4 + 12 * slow).toFixed(3)}`),
    ]);
    expect(doubles(parts.engine.struck)).toEqual([]);
  });

  it('two changes of tempo in a pair leave the last one at its eighth', () => {
    const parts = playingAt(2.3, swung({}), FULL_SWING);

    parts.player.setTempo(bpm(200));
    parts.at(t(3.5));
    parts.player.setTempo(SLOW);
    expect(parts.player.currentPosition()).toBeCloseTo(3.5, 6);
    parts.tickThrough(t(3.5), t(5));

    expect(spans(parts, 'arp', [2, 4.5])).toEqual([
      '2.000-3.240',
      '3.240-4.000',
      `4.000-${(4 + (LATE * SLOW_STEP) / STEP).toFixed(3)}`,
    ]);
  });

  it.each([2.3, 3.1])('an edit of the arpeggio at step %s strikes no note between', (at) => {
    const parts = playingAt(at, swung({}), FULL_SWING);

    parts.player.setSequence(swung({ arp: DOWN }), { swing: FULL_SWING });
    parts.tickThrough(t(at), t(6));

    expect(spans(parts, 'arp', [2, 6])).toEqual([
      '2.000-3.240',
      '3.240-4.000',
      '4.000-5.240',
      '5.240-6.000',
    ]);
    // The note still to come is the new one's: the edit is heard at once.
    expect(struckAt(parts.engine.struck, t(3.24)).map((n) => n.pitch)).toEqual(
      swung({ arp: DOWN })
        .events.filter((e) => Math.abs(e.start - 3.24) < 1e-6)
        .map((e) => e.pitch),
    );
  });

  it.each([2.3, 3.5])('a new key at step %s leaves no gap and joins at the eighth', (at) => {
    const parts = playingAt(at, swung({}), FULL_SWING);

    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.tickThrough(t(at), t(6));

    expect(chordsAt(parts, t(3.99))).toEqual(pitchesOf(C));
    expect(chordsAt(parts, t(4))).toEqual(pitchesOf(Am));
    expect(spans(parts, 'chords', [0, 6])).toEqual([
      ...Array<string>(3).fill('0.000-4.000'),
      ...Array<string>(3).fill('4.000-16.000'),
    ]);
  });

  it('a late tick in the first half of a pair joins at the eighth', () => {
    const parts = playingAt(2.3, swung({ chordsOff: true }), FULL_SWING);

    parts.tickThrough(t(4.3), t(8));

    expect(spans(parts, 'arp', [4, 8])).toEqual(['5.240-6.000', '6.000-7.240', '7.240-8.000']);
  });

  it('a second edit before the eighth joins there, and the first is not heard', () => {
    const parts = playingAt(2.3, swung({}), FULL_SWING);

    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.at(t(3.6));
    parts.player.setSequence(swung({ degrees: [G, G] }), { swing: FULL_SWING });
    parts.tickThrough(t(3.6), t(6));

    expect(chordsAt(parts, t(3.99))).toEqual(pitchesOf(C));
    expect(chordsAt(parts, t(4.01))).toEqual(pitchesOf(G));
    expect(spans(parts, 'chords', [3, 6])).toHaveLength(3);
  });

  it('a new loop still takes over at the next step', () => {
    const parts = playingAt(2.3, swung({}), FULL_SWING);

    parts.player.setTempo(SLOW);
    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.player.replace(swung({ degrees: [G, C] }), SLOW, FULL_SWING, mixOf(NATURAL_SHAPES));
    parts.tickThrough(t(2.3), t(6));

    expect(chordsAt(parts, t(2.99))).toEqual(pitchesOf(C));
    expect(chordsAt(parts, t(3.01))).toEqual(pitchesOf(G));
    expect(spans(parts, 'arp', [2, 3.1])[0]).toBe('2.000-3.000');
    parts.at(t(3.5));
    expect(parts.player.currentPosition()).toBeCloseTo((0.5 * STEP) / SLOW_STEP, 6);
  });
});
