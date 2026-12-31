import { describe, expect, it } from 'vitest';

import type { NoteEvent } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO } from '$core/time';
import {
  C,
  EIGHTHS,
  SLOW_ARP,
  STEP,
  TEST_SOUND,
  THIRD_SOUND,
  loopWithArp,
  pitchesOf,
  started,
  t,
} from '$playback/fake-engine';

const ONE_SOUND = {
  degrees: [C],
  arp: EIGHTHS,
  chordSound: TEST_SOUND,
  arpSound: TEST_SOUND,
} as const;

const sorted = (pitches: readonly number[]) => [...pitches].sort((a, b) => a - b);

function playedAsRows(notes: readonly { time: number; pitch: number; duration: number }[]) {
  return notes
    .map((n) => `${n.time.toFixed(6)} ${String(n.pitch)} ${n.duration.toFixed(6)}`)
    .sort();
}

describe('Player with one sound for both parts', () => {
  it('plays exactly the notes of the sequence', () => {
    const { player, engine, tickThrough, sounding } = started();
    const sequence = loopWithArp({ ...ONE_SOUND, pitches: [60, 67, 76] });

    player.play(sequence, DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 12.4);

    const expected = sequence.events.map((e) => ({
      time: t(e.start),
      pitch: e.pitch,
      duration: e.length * STEP,
    }));

    expect(playedAsRows(engine.played)).toEqual(playedAsRows(expected));
    [1.5, 2.5].forEach((x) => {
      const covering = sequence.events.filter((e) => e.start <= x && x < e.start + e.length);

      expect(sounding(t(x))).toEqual(sorted(covering.map((e) => e.pitch)));
    });
  });

  it('plays a note both parts share once for each', () => {
    const { player, engine, tickThrough } = started();
    const sequence = loopWithArp({ ...ONE_SOUND, pitches: [69, 72, 77] });

    player.play(sequence, DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 10.2);

    const atZero = engine.played.filter((n) => Math.abs(n.time - t(0)) < 1e-9 && n.pitch === 72);

    expect(atZero.map((n) => n.channel).sort()).toEqual(['arp', 'chords']);
  });

  it('changing the arpeggio leaves the chord ringing', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const after = loopWithArp({ ...ONE_SOUND, arp: { ...EIGHTHS, rate: '1/4' } });
    const covering = (e: NoteEvent) => e.start <= 3 && 3 < e.start + e.length;

    player.play(loopWithArp(ONE_SOUND), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(2.1));
    at(t(2.1));
    player.setSequence(after, { swing: NO_SWING });
    tickThrough(t(2.1) + 0.025, t(6));

    expect(sounding(t(2.2))).toEqual(pitchesOf(C));
    expect(sounding(t(3.01))).toEqual(sorted(after.events.filter(covering).map((e) => e.pitch)));
    expect(engine.played.filter((n) => n.channel === 'chords')).toHaveLength(pitchesOf(C).length);
  });

  it('a part that changes its sound but not its notes is released and joins in the new sound', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const base = { ...ONE_SOUND, arp: SLOW_ARP } as const;
    const arpPitch = loopWithArp(base).events.find((e) => e.part === 'arp')?.pitch;

    player.play(loopWithArp(base), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ ...base, chordSound: THIRD_SOUND }), { swing: NO_SWING });

    expect(sounding(t(3.1) + 1e-6)).toEqual([arpPitch]);

    tickThrough(t(3.1) + 0.025, t(6));

    const joined = engine.played.filter((n) => n.sound === THIRD_SOUND.id);

    expect(joined.map((n) => n.channel)).toEqual(pitchesOf(C).map(() => 'chords'));
    expect(joined[0]?.time).toBeCloseTo(t(4), 9);
  });

  it('every part off, then one on, keeps the beat', () => {
    const { player, engine, at, tickThrough } = started();
    const silent = loopWithArp({ ...ONE_SOUND, arp: null, chordsOff: true });
    const arpOnly = loopWithArp({ ...ONE_SOUND, chordsOff: true });

    player.play(loopWithArp(ONE_SOUND), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(silent, { swing: NO_SWING });
    tickThrough(t(3.1) + 0.025, t(6.1));
    at(t(6.1));

    const before = engine.played.length;

    player.setSequence(arpOnly, { swing: NO_SWING });

    expect(player.isPlaying()).toBe(true);
    expect(player.currentStep()).toBe(6);

    tickThrough(t(6.1) + 0.025, t(12));

    const [first] = engine.played.slice(before);
    const steps = ((first?.time ?? 0) - t(0)) / STEP;

    expect(first?.channel).toBe('arp');
    expect(steps).toBeGreaterThanOrEqual(7);
    expect(steps).toBeCloseTo(Math.round(steps), 6);
  });
});
