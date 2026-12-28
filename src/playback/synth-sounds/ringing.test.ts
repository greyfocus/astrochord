import { describe, expect, it, vi } from 'vitest';

import { soundId, velocity } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundNote } from '$playback/player';

import { Ringing, samePitch } from './ringing';

function note(time: number, duration: number, release: number, attack = 0.01): SoundNote {
  return {
    channel: 'arp',
    sound: soundId('test'),
    pitch: midi(60),
    velocity: velocity(0.8),
    time: seconds(time),
    duration: seconds(duration),
    articulation: 'sustain',
    envelope: {
      attack: seconds(attack),
      decay: seconds(1),
      sustain: 0.5,
      release: seconds(release),
    },
  };
}

function ringing(given: SoundNote, soundRelease = 0.5) {
  const release = vi.fn();

  return { release, tail: new Ringing(given, { release }, seconds(soundRelease)) };
}

describe('samePitch', () => {
  it('asks for one channel, sound and pitch', () => {
    const one = note(0, 1, 1);

    expect(samePitch(one, note(3, 1, 1))).toBe(true);
    expect(samePitch(one, { ...one, channel: 'chords' })).toBe(false);
    expect(samePitch(one, { ...one, sound: soundId('other') })).toBe(false);
    expect(samePitch(one, { ...one, pitch: midi(61) })).toBe(false);
  });
});

describe('a note in its release', () => {
  it('is silent once its own release has passed', () => {
    expect(ringing(note(1, 2, 3)).tail.silentAt).toBe(6);
  });

  it('can be released sooner, and not later', () => {
    const { tail, release } = ringing(note(1, 2, 3));

    expect(tail.release(seconds(2))).toBe(true);
    expect(tail.release(seconds(2.5))).toBe(false);
    expect(release).toHaveBeenCalledExactlyOnceWith(2, undefined);
    expect(tail.silentAt).toBe(5);
  });
});

describe('a long tail taken over', () => {
  it.each([
    ['0.1 seconds at the least', 0.01, 0.1],
    ['the new note’s attack', 0.25, 0.25],
    ['0.4 seconds at the most', 2, 0.4],
  ])('fades over %s', (_, attack, fade) => {
    const { tail, release } = ringing(note(0, 1, 3));

    expect(tail.takenOverBy(note(1.5, 1, 3, attack))).toBe(true);
    expect(release).toHaveBeenCalledExactlyOnceWith(1.5, fade);
    expect(tail.silentAt).toBeCloseTo(1.5 + fade, 9);
  });

  it('fades from the new note’s start when it was still held', () => {
    const { tail, release } = ringing(note(0, 1, 3));

    expect(tail.takenOverBy(note(0.5, 1, 3))).toBe(true);
    expect(release).toHaveBeenCalledExactlyOnceWith(0.5, 0.1);
  });

  it('keeps its fade when it is released sooner, by an edit or by another note', () => {
    const { tail, release } = ringing(note(0, 1, 3));

    tail.takenOverBy(note(1.5, 1, 3));
    expect(tail.takenOverBy(note(1.4, 1, 3, 0.3))).toBe(true);
    expect(tail.takenOverBy(note(1.6, 1, 3))).toBe(false);
    expect(tail.release(seconds(0.5))).toBe(true);
    expect(release.mock.calls).toEqual([
      [1.5, 0.1],
      [1.4, 0.1],
      [0.5, 0.1],
    ]);
    expect(tail.silentAt).toBeCloseTo(0.6, 9);
  });

  it.each([
    ['its release is the sound’s own', note(0, 1, 0.5), note(1.1, 1, 0.5), 0.5],
    ['it is silent sooner anyway', note(0, 1, 0.6), note(1.55, 1, 3), 0.5],
    ['it is held, and the fade would last longer', note(0, 1, 0.3), note(0.9, 1, 3, 2), 0.1],
  ])('is left alone when %s', (_, given, later, own) => {
    const { tail, release } = ringing(given, own);
    const before = tail.silentAt;

    expect(tail.takenOverBy(later)).toBe(false);
    expect(release).not.toHaveBeenCalled();
    expect(tail.silentAt).toBe(before);
  });
});
