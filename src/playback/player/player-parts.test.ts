import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { DEFAULT_TEMPO, bpm, duration, seconds, step, stepCount } from '$core/time';
import { C, TEST_SOUND, TEST_SOUND_2, loopWithArp, pitchesOf, rig } from '$playback/fake-engine';

const STEP = 0.15625;
const FIRST_STEP_AT = 10.05;
const SHORT_ARP: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/16', gate: 'short' };
const EIGHTHS: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/8', gate: 'normal' };
const SLOW_ARP: ArpSettings = { ...DEFAULT_ARP, mode: 'down', rate: '1/4', gate: 'long' };
const THIRD_SOUND = { ...TEST_SOUND, id: soundId('test-3'), name: 'Third test sound' };

/** The time of a step of the loop, started at 10. */
function t(steps: number): number {
  return FIRST_STEP_AT + steps * STEP;
}

const arpPitchAt = (sq: Sequence, at: number) =>
  sq.events.find((e) => e.part === 'arp' && e.step === at)?.pitch ?? -1;

function started(sounds = [TEST_SOUND, TEST_SOUND_2, THIRD_SOUND]) {
  const parts = rig({ sounds });

  parts.at(10);

  return parts;
}

describe('Player with two parts', () => {
  it('hands over every arpeggio note, short, at its step', () => {
    const { player, engine, tickThrough } = started();

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO);
    tickThrough(10.025, 12.4);

    const arp = engine.played.filter((n) => n.sound === TEST_SOUND_2.id);

    expect(arp).toHaveLength(16);
    arp.forEach((note, index) => {
      expect(note.time).toBeCloseTo(t(index), 9);
      expect(note.duration).toBeCloseTo(0.0390625, 9);
    });
  });

  it('reports the position with its fraction, and null when stopped', () => {
    const { player, at, tickThrough } = started();

    player.play(loopWithArp({ degrees: [C], arp: null }), DEFAULT_TEMPO);
    expect(player.currentPosition()).toBeNull();
    tickThrough(10.025, 10.1);
    at(t(2.5));

    expect(player.currentPosition()).toBeCloseTo(2.5, 6);
    expect(player.currentStep()).toBe(2);

    player.stop();

    expect(player.currentPosition()).toBeNull();
  });
});

describe('Player.setSequence changes one part', () => {
  it('turning the arpeggio off leaves the chord sounding and cancels the arp', () => {
    const { player, engine, at, tickThrough, sounding } = started();

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ degrees: [C], arp: null }));
    tickThrough(t(3.1) + 0.025, t(8));

    const chord = engine.played.filter((n) => n.sound === TEST_SOUND.id);

    expect(chord).toHaveLength(pitchesOf(C).length);
    expect(sounding(t(3.2))).toEqual(pitchesOf(C));
    expect(sounding(t(8))).toEqual(pitchesOf(C));

    for (let s = 4; s < 16; s += 1) expect(sounding(t(s + 0.1))).toEqual(pitchesOf(C));
  });

  it('changing the arpeggio mode leaves the chord and restarts the arp at the next step', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const down = loopWithArp({ degrees: [C], arp: { ...SHORT_ARP, mode: 'down' } });

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(down);
    tickThrough(t(3.1) + 0.025, t(8));

    const chord = engine.played.filter((n) => n.sound === TEST_SOUND.id);
    const firstNew = down.events.find((e) => e.part === 'arp' && e.step === 4);
    const arpAtFour = engine.played.filter(
      (n) => n.sound === TEST_SOUND_2.id && Math.abs(n.time - t(4)) < 1e-9,
    );

    expect(chord).toHaveLength(pitchesOf(C).length);
    expect(sounding(t(3.2))).toEqual(pitchesOf(C));
    expect(arpAtFour.map((n) => n.pitch)).toEqual([firstNew?.pitch]);
  });

  it('swapping the chord sound releases the old one and the arp is untouched', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const arp = { degrees: [C], arp: SLOW_ARP } as const;
    const arpPitch = loopWithArp(arp).events.find((e) => e.part === 'arp')?.pitch;

    player.play(loopWithArp(arp), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ ...arp, chordSound: THIRD_SOUND }));
    tickThrough(t(3.1) + 0.025, t(6));

    const joined = engine.played.filter((n) => n.sound === THIRD_SOUND.id);

    expect(sounding(t(3.1) + 1e-6)).toEqual([arpPitch]);
    expect(joined).toHaveLength(pitchesOf(C).length);
    expect(joined[0]?.time).toBeCloseTo(t(4), 9);
    expect(joined[0]?.duration).toBeCloseTo(12 * STEP, 9);
    expect(
      engine.played.filter((n) => n.sound === TEST_SOUND_2.id && n.time > t(3.5)),
    ).toHaveLength(1);
  });
});

describe('Player.setSequence changes again within one step', () => {
  it('keeps the swapped chord through two more changes before the next step', () => {
    const { player, engine, at, tickThrough, sounding } = started();
    const base = { degrees: [C], arp: SHORT_ARP } as const;
    const swapped = { ...base, chordSound: THIRD_SOUND } as const;

    player.play(loopWithArp(base), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp(swapped));
    at(t(3.2));
    player.setSequence(loopWithArp({ ...swapped, arp: null }));
    at(t(3.3));
    player.setSequence(loopWithArp(swapped));
    tickThrough(t(3.3) + 0.025, t(9));

    const joined = engine.played.filter((n) => n.sound === THIRD_SOUND.id && n.time === t(4));

    expect(sounding(t(4.5))).toEqual(pitchesOf(C));
    expect(sounding(t(8))).toEqual([...pitchesOf(C), arpPitchAt(loopWithArp(swapped), 8)]);
    // Handed over once per change (three); each is cancelled by the next.
    expect(joined).toHaveLength(pitchesOf(C).length * 3);
  });

  it('keeps the chord when the tempo changes and the arp goes off in the same step', () => {
    const { player, at, tickThrough, sounding } = started();
    const base = { degrees: [C], arp: SHORT_ARP } as const;

    player.play(loopWithArp(base), DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setTempo(bpm(120));
    at(t(3.2));
    player.setSequence(loopWithArp({ ...base, arp: null }));
    tickThrough(t(3.2) + 0.025, t(6));

    expect(sounding(t(4.05))).toEqual(pitchesOf(C));
  });
});

describe('Player with one sound for both parts', () => {
  const oneSound = {
    degrees: [C],
    arp: EIGHTHS,
    chordSound: TEST_SOUND,
    arpSound: TEST_SOUND,
  } as const;

  function playedAsRows(notes: readonly { time: number; pitch: number; duration: number }[]) {
    return notes
      .map((n) => `${n.time.toFixed(6)} ${String(n.pitch)} ${n.duration.toFixed(6)}`)
      .sort();
  }

  it('plays exactly the notes of the sequence, the damper rule applied', () => {
    const { player, engine, tickThrough, sounding } = started();
    const sequence = loopWithArp({ ...oneSound, pitches: [60, 67, 76] });

    player.play(sequence, DEFAULT_TEMPO);
    tickThrough(10.025, 12.4);

    const expected = sequence.events.map((e) => ({
      time: t(e.step),
      pitch: e.pitch,
      duration: e.length * STEP,
    }));

    expect(sequence.events.find((e) => e.part === 'chords' && e.pitch === 76)?.length).toBe(2);
    expect(playedAsRows(engine.played)).toEqual(playedAsRows(expected));
    [1.5, 2.5].forEach((x) => {
      const covering = sequence.events.filter((e) => e.step <= x && x < e.step + e.length);

      expect(sounding(t(x))).toEqual(covering.map((e) => e.pitch).sort((a, b) => a - b));
    });
  });

  it('plays a note both parts share once, as the sequence says', () => {
    const { player, engine, tickThrough } = started();
    const sequence = loopWithArp({ ...oneSound, pitches: [69, 72, 77] });
    const shared = (e: { step: number; pitch: number }) => e.step === 0 && e.pitch === 77;

    player.play(sequence, DEFAULT_TEMPO);
    tickThrough(10.025, 10.2);

    const atZero = engine.played.filter((n) => Math.abs(n.time - t(0)) < 1e-9 && n.pitch === 77);

    expect(sequence.events.filter(shared)).toHaveLength(1);
    expect(atZero).toHaveLength(1);
  });

  it('changing the arpeggio releases the chord too, and it rejoins at the next step', () => {
    const { player, at, tickThrough, sounding } = started();
    const after = loopWithArp({ ...oneSound, arp: { ...EIGHTHS, rate: '1/4' } });
    const covering = (e: NoteEvent) => e.step <= 3 && 3 < e.step + e.length;

    player.play(loopWithArp(oneSound), DEFAULT_TEMPO);
    tickThrough(10.025, t(2.1));
    at(t(2.1));
    player.setSequence(after);
    tickThrough(t(2.1) + 0.025, t(6));

    expect(sounding(t(2.2))).toEqual([]);
    expect(sounding(t(3.01))).toEqual(
      after.events
        .filter(covering)
        .map((e) => e.pitch)
        .sort((a, b) => a - b),
    );
  });
});

describe('Player.setSequence with one sound and a change that sounds the same', () => {
  const same = {
    degrees: [C],
    arp: EIGHTHS,
    chordSound: TEST_SOUND,
    arpSound: TEST_SOUND,
  } as const;

  function rows(change: (sequence: Sequence) => Sequence) {
    const { player, engine, at, tickThrough, sounding } = started();
    const first = loopWithArp(same);

    player.play(first, DEFAULT_TEMPO);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(change(first));
    tickThrough(t(3.1) + 0.025, t(8));

    return { played: engine.played.length, sounding: sounding(t(3.2)), later: sounding(t(4.05)) };
  }

  it('ignores a respelled note and a note moved to the other part', () => {
    const reference = rows((sequence) => sequence);
    const changed = rows((sequence) => ({
      ...sequence,
      events: sequence.events.map((e) => ({
        ...e,
        name: e.pitch % 12 === 0 ? pitchName(noteName('B#'), e.pitch) : e.name,
        part: e.part === 'chords' ? 'arp' : 'chords',
      })),
    }));

    expect(changed).toEqual(reference);
  });

  it('keeps the chord ringing when the arp mode changes where it is silent', () => {
    const down = loopWithArp({ ...same, arp: { ...EIGHTHS, mode: 'down' } });
    const reference = rows((sequence) => sequence);
    const changed = rows(() => down);

    expect(changed.sounding).toEqual(pitchesOf(C));
    expect(changed.played).toBe(reference.played);
    expect(changed.later).toEqual([...pitchesOf(C), arpPitchAt(down, 4)].sort((a, b) => a - b));
  });
});

describe('Player.setTempo with a long note', () => {
  it('joins the rest of a note covering the next step at the new tempo', () => {
    const { player, engine, at, tickThrough } = started([TEST_SOUND]);
    const event: NoteEvent = {
      step: step(2),
      length: duration(1.5),
      pitch: midi(60),
      name: pitchName(noteName('C'), midi(60)),
      velocity: velocity(0.8),
      articulation: 'sustain',
      sound: TEST_SOUND.id,
      part: 'chords',
    };

    player.play({ events: [event], length: stepCount(16) }, DEFAULT_TEMPO);
    tickThrough(10.025, t(2.6));
    at(t(2.6));
    player.setTempo(bpm(120));

    const joined = engine.played.find((n) => Math.abs(n.time - t(3)) < 1e-9);

    expect(joined?.duration).toBeCloseTo(0.5 * seconds(0.125), 9);
  });
});
