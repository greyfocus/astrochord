import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { NoteEvent } from '$core/arrangement';
import { soundId } from '$core/sound';
import { DEFAULT_TEMPO } from '$core/time';
import { C, TEST_SOUND, TEST_SOUND_2, loopWithArp, pitchesOf, rig } from '$playback/fake-engine';

const STEP = 0.15625;
const FIRST_STEP_AT = 10.05;
const EIGHTHS: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/8', gate: 'normal' };
const SLOW_ARP: ArpSettings = { ...DEFAULT_ARP, mode: 'down', rate: '1/4', gate: 'long' };
const THIRD_SOUND = { ...TEST_SOUND, id: soundId('test-3'), name: 'Third test sound' };
const ONE_SOUND = {
  degrees: [C],
  arp: EIGHTHS,
  chordSound: TEST_SOUND,
  arpSound: TEST_SOUND,
} as const;

/** The time of a step of the loop, started at 10. */
function t(steps: number): number {
  return FIRST_STEP_AT + steps * STEP;
}

function started() {
  const parts = rig({ sounds: [TEST_SOUND, TEST_SOUND_2, THIRD_SOUND] });

  parts.at(10);

  return parts;
}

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

    player.play(sequence, DEFAULT_TEMPO);
    tickThrough(10.025, 12.4);

    const expected = sequence.events.map((e) => ({
      time: t(e.step),
      pitch: e.pitch,
      duration: e.length * STEP,
    }));

    expect(playedAsRows(engine.played)).toEqual(playedAsRows(expected));
    [1.5, 2.5].forEach((x) => {
      const covering = sequence.events.filter((e) => e.step <= x && x < e.step + e.length);

      expect(sounding(t(x))).toEqual(sorted(covering.map((e) => e.pitch)));
    });
  });

  it('plays a note both parts share once for each', () => {
    const { player, engine, tickThrough } = started();
    const sequence = loopWithArp({ ...ONE_SOUND, pitches: [69, 72, 77] });

    player.play(sequence, DEFAULT_TEMPO);
    tickThrough(10.025, 10.2);

    const atZero = engine.played.filter((n) => Math.abs(n.time - t(0)) < 1e-9 && n.pitch === 72);

    expect(atZero.map((n) => n.channel).sort()).toEqual(['arp', 'chords']);
  });

  it('changing the arpeggio leaves the chord ringing', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const after = loopWithArp({ ...ONE_SOUND, arp: { ...EIGHTHS, rate: '1/4' } });
    const covering = (e: NoteEvent) => e.step <= 3 && 3 < e.step + e.length;

    player.play(loopWithArp(ONE_SOUND), DEFAULT_TEMPO);
    tickThrough(10.025, t(2.1));
    at(t(2.1));
    player.setSequence(after);
    tickThrough(t(2.1) + 0.025, t(6));

    expect(sounding(t(2.2))).toEqual(pitchesOf(C));
    expect(sounding(t(3.01))).toEqual(sorted(after.events.filter(covering).map((e) => e.pitch)));
    expect(engine.played.filter((n) => n.channel === 'chords')).toHaveLength(pitchesOf(C).length);
  });

  it('a part that changes its sound but not its notes is released and joins in the new sound', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const base = { ...ONE_SOUND, arp: SLOW_ARP } as const;
    const arpPitch = loopWithArp(base).events.find((e) => e.part === 'arp')?.pitch;

    player.play(loopWithArp(base), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ ...base, chordSound: THIRD_SOUND }));

    expect(sounding(t(3.1) + 1e-6)).toEqual([arpPitch]);

    tickThrough(t(3.1) + 0.025, t(6));

    const joined = engine.played.filter((n) => n.sound === THIRD_SOUND.id);

    expect(joined.map((n) => n.channel)).toEqual(pitchesOf(C).map(() => 'chords'));
    expect(joined[0]?.time).toBeCloseTo(t(4), 9);
  });
});
