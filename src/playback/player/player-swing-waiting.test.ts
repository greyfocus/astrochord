/** Edits, changes of tempo, Stop and new loops while a new swing waits for its eighth (ADR 0039). */
import { describe, expect, it } from 'vitest';

import { DEFAULT_DRUMS } from '$core/drums';
import { FULL_SWING, HEAVY_SWING, NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, step } from '$core/time';
import {
  Am,
  C,
  G,
  STEP,
  loopWithArp,
  mixOf,
  pitchesOf,
  struckAt,
  t,
  chordsAt,
  waiting,
  DOWN,
  LATE,
  playingAt,
  SLOW,
  SLOW_STEP,
  spans,
  swung,
} from '$playback/fake-engine';

import { NATURAL_SHAPES } from './shapes';

describe('While a new swing waits', () => {
  it('an edit takes hold at the same eighth, and only what it changed is struck again', () => {
    const parts = waiting();

    parts.at(t(2.6));
    parts.player.setSequence(swung({ degrees: [Am, G] }), { swing: FULL_SWING });
    parts.tickThrough(t(2.6), t(6));

    expect(chordsAt(parts, t(3.99))).toEqual(pitchesOf(C));
    expect(chordsAt(parts, t(4))).toEqual(pitchesOf(Am));
    // The arpeggio plays its old notes, straight, up to the eighth.
    expect(spans(parts, 'arp', [2, 6])).toEqual([
      '2.000-3.000',
      '3.000-4.000',
      '4.000-5.240',
      '5.240-6.000',
    ]);
    expect(struckAt(parts.engine.struck, t(3)).map((n) => n.pitch)).toEqual(
      swung({}, NO_SWING)
        .events.filter((e) => e.start === 3)
        .map((e) => e.pitch),
    );
  });

  it('an edit of the arpeggio leaves the held chord ringing', () => {
    const parts = waiting();

    parts.at(t(3.2));
    parts.player.setSequence(swung({ arp: DOWN }), { swing: FULL_SWING });
    parts.tickThrough(t(3.2), t(8));

    expect(spans(parts, 'chords', [0, 8])).toEqual(Array<string>(3).fill('0.000-16.000'));
  });

  it('another swing is taken at the same eighth', () => {
    const parts = waiting();

    parts.at(t(3.2));
    parts.player.setSequence(swung({}, HEAVY_SWING), { swing: HEAVY_SWING });
    parts.tickThrough(t(3.2), t(6));

    expect(spans(parts, 'arp', [2, 6])).toEqual([
      '2.000-3.000',
      '3.000-4.000',
      '4.000-5.320',
      '5.320-6.000',
    ]);
    expect(spans(parts, 'chords', [0, 6])).toEqual(Array<string>(3).fill('0.000-16.000'));
  });

  it('a change of tempo takes hold at the same eighth', () => {
    const parts = waiting();

    parts.at(t(2.6));
    parts.player.setTempo(SLOW);
    expect(parts.player.currentPosition()).toBeCloseTo(2.6, 6);
    parts.tickThrough(t(2.6), t(7));

    const slow = SLOW_STEP / STEP;

    expect(spans(parts, 'arp', [2, 4.5])).toEqual([
      '2.000-3.000',
      '3.000-4.000',
      `4.000-${(4 + LATE * slow).toFixed(3)}`,
    ]);
    expect(spans(parts, 'chords', [0, 7])).toEqual([
      ...Array<string>(3).fill('0.000-4.000'),
      ...Array<string>(3).fill(`4.000-${(4 + 12 * slow).toFixed(3)}`),
    ]);
  });

  it('a tempo changed before the swing keeps its own step', () => {
    const parts = playingAt(2.3, swung({}, NO_SWING), NO_SWING);

    parts.player.setTempo(SLOW);
    parts.player.setSequence(swung({}), { swing: FULL_SWING });
    parts.at(t(2.5));
    expect(parts.player.currentPosition()).toBeCloseTo(2.5, 6);
    parts.player.setTempo(DEFAULT_TEMPO);
    expect(parts.player.currentPosition()).toBeCloseTo(2.5, 6);
    parts.tickThrough(t(2.5), t(8));

    // Step 3 takes the slow tempo; the eighth after it starts the swing at the first one again.
    expect(spans(parts, 'arp', [2, 6])).toEqual([
      '2.000-3.000',
      '3.000-4.600',
      '4.600-5.840',
      '5.840-6.600',
    ]);
    expect(spans(parts, 'chords', [0, 6])).toEqual([
      ...Array<string>(3).fill('0.000-3.000'),
      ...Array<string>(3).fill('3.000-4.600'),
      ...Array<string>(3).fill('4.600-16.600'),
    ]);
  });

  it('Stop drops it', () => {
    const parts = waiting();

    parts.at(t(2.6));
    parts.player.stop();

    expect(parts.engine.struck.filter((n) => n.time >= t(2.6))).toEqual([]);
    expect(parts.engine.struck.filter((n) => n.end > t(2.6) + 1e-9)).toEqual([]);
  });

  it('a new loop takes over at the next step and drops it', () => {
    const parts = waiting();

    parts.player.replace(
      swung({ degrees: [G, C] }),
      DEFAULT_TEMPO,
      FULL_SWING,
      mixOf(NATURAL_SHAPES),
    );
    parts.tickThrough(t(2.3), t(4));
    // A change within the step before hands the old notes over again, still cut.
    expect(chordsAt(parts, t(2.99))).toEqual(pitchesOf(C));
    expect(chordsAt(parts, t(3))).toEqual(pitchesOf(G));
    expect(spans(parts, 'arp', [2, 4])).toEqual(['2.000-3.000', '3.000-4.240']);
  });

  it('an edit follows a bar that moved', () => {
    const parts = waiting({ arp: null });

    parts.at(t(3.2));
    parts.player.setSequence(swung({ arp: null, degrees: [G, C] }), {
      follow: (at) => step(at + 16),
      swing: FULL_SWING,
    });

    expect(parts.player.currentPosition()).toBeCloseTo(19.2, 6);
    parts.tickThrough(t(3.2), t(6));
    expect(spans(parts, 'chords', [0, 6])).toEqual(Array<string>(3).fill('0.000-16.000'));
  });

  it('drums switched off are silent at once, and their hits to come are dropped', () => {
    const drums = { ...DEFAULT_DRUMS, beat: 'funk' as const };
    const parts = waiting({ drums });

    parts.at(t(2.6));
    parts.player.setSequence(swung({}), { off: new Set(['drums']), swing: FULL_SWING });
    parts.tickThrough(t(2.6), t(6));

    const hits = parts.engine.struck.filter((n) => n.channel === 'drums');

    expect(hits.length).toBeGreaterThan(0);
    expect(Math.max(...hits.map((n) => n.end))).toBeLessThanOrEqual(t(2.6) + 1e-9);
  });

  it('a sequence of no bars stops', () => {
    const parts = waiting();

    parts.player.setSequence(loopWithArp({ degrees: [], arp: null }), { swing: FULL_SWING });

    expect(parts.player.isPlaying()).toBe(false);
  });
});
