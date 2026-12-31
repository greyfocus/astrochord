import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { velocity } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { midi, noteName, pitchName } from '$core/theory';
import { DEFAULT_TEMPO, bpm, duration, position, seconds, stepCount } from '$core/time';
import {
  C,
  EIGHTHS,
  SLOW_ARP,
  STEP,
  TEST_SOUND,
  TEST_SOUND_2,
  THIRD_SOUND,
  loopWithArp,
  pitchesOf,
  started,
  t,
} from '$playback/fake-engine';

const SHORT_ARP: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/16', gate: 'short' };

const arpPitchAt = (sq: Sequence, at: number) =>
  sq.events.find((e) => e.part === 'arp' && e.start === at)?.pitch ?? -1;

describe('Player with two parts', () => {
  it('hands over every arpeggio note, short, at its step', () => {
    const { player, engine, tickThrough } = started();

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO, NO_SWING);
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

    player.play(loopWithArp({ degrees: [C], arp: null }), DEFAULT_TEMPO, NO_SWING);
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

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ degrees: [C], arp: null }), { swing: NO_SWING });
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

    player.play(loopWithArp({ degrees: [C], arp: SHORT_ARP }), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(down, { swing: NO_SWING });
    tickThrough(t(3.1) + 0.025, t(8));

    const chord = engine.played.filter((n) => n.sound === TEST_SOUND.id);
    const firstNew = down.events.find((e) => e.part === 'arp' && e.start === 4);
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

    player.play(loopWithArp(arp), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp({ ...arp, chordSound: THIRD_SOUND }), { swing: NO_SWING });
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

    player.play(loopWithArp(base), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(loopWithArp(swapped), { swing: NO_SWING });
    at(t(3.2));
    player.setSequence(loopWithArp({ ...swapped, arp: null }), { swing: NO_SWING });
    at(t(3.3));
    player.setSequence(loopWithArp(swapped), { swing: NO_SWING });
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

    player.play(loopWithArp(base), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setTempo(bpm(120));
    at(t(3.2));
    player.setSequence(loopWithArp({ ...base, arp: null }), { swing: NO_SWING });
    tickThrough(t(3.2) + 0.025, t(6));

    expect(sounding(t(4.05))).toEqual(pitchesOf(C));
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

    player.play(first, DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(3.1));
    at(t(3.1));
    player.setSequence(change(first), { swing: NO_SWING });
    tickThrough(t(3.1) + 0.025, t(8));

    return { played: engine.played.length, sounding: sounding(t(3.2)), later: sounding(t(4.05)) };
  }

  it('ignores a respelled note', () => {
    const reference = rows((sequence) => sequence);
    const changed = rows((sequence) => ({
      ...sequence,
      events: sequence.events.map((e) => ({
        ...e,
        name: e.pitch % 12 === 0 ? pitchName(noteName('B#'), e.pitch) : e.name,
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
      start: position(2),
      length: duration(1.5),
      pitch: midi(60),
      name: pitchName(noteName('C'), midi(60)),
      velocity: velocity(0.8),
      articulation: 'sustain',
      sound: TEST_SOUND.id,
      part: 'chords',
    };

    player.play({ events: [event], length: stepCount(16) }, DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, t(2.6));
    at(t(2.6));
    player.setTempo(bpm(120));

    const joined = engine.played.find((n) => Math.abs(n.time - t(3)) < 1e-9);

    expect(joined?.duration).toBeCloseTo(0.5 * seconds(0.125), 9);
  });
});
