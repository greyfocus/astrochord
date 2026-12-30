import { describe, expect, it, vi } from 'vitest';
import { DRUM_KEYS } from '$core/drums';
import type { Drum } from '$core/drums';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import { soundId, velocity } from '$core/sound';
import type { SoundNote } from '$playback/player';
import { TEST_KIT, TEST_SOUND } from './doubles';
import { FakeSoundEngine } from './fake-engine';

function note(pitch: number, time: number, duration: number): SoundNote {
  return {
    channel: 'chords',
    sound: TEST_SOUND.id,
    pitch: midi(pitch),
    velocity: velocity(0.8),
    time: seconds(time),
    duration: seconds(duration),
    articulation: 'sustain',
    envelope: TEST_SOUND.envelope,
  };
}

const unloaded = () => new FakeSoundEngine([TEST_SOUND], { loaded: false });

describe('FakeSoundEngine catalogue and loading', () => {
  it('publishes its sounds and defaults to the first', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    expect(engine.sounds()).toEqual([TEST_SOUND]);
    expect(engine.defaultSound).toBe(TEST_SOUND.id);
  });

  it('starts loaded unless told otherwise', () => {
    expect(new FakeSoundEngine([TEST_SOUND]).isLoaded(TEST_SOUND.id)).toBe(true);
    expect(unloaded().isLoaded(TEST_SOUND.id)).toBe(false);
  });

  it('reports full progress and resolves on load', async () => {
    const engine = unloaded();
    const onProgress = vi.fn();

    await engine.load(TEST_SOUND.id, { onProgress });

    expect(onProgress).toHaveBeenCalledWith(1);
    expect(engine.isLoaded(TEST_SOUND.id)).toBe(true);
  });

  it('loads without options', async () => {
    const engine = unloaded();

    await engine.load(TEST_SOUND.id);

    expect(engine.isLoaded(TEST_SOUND.id)).toBe(true);
  });

  it('rejects with an AbortError when the signal is aborted', async () => {
    const engine = unloaded();
    const controller = new AbortController();

    controller.abort();

    const error: unknown = await engine
      .load(TEST_SOUND.id, { signal: controller.signal })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe('AbortError');
    expect(engine.isLoaded(TEST_SOUND.id)).toBe(false);
  });

  it('rejects an unknown sound', async () => {
    await expect(unloaded().load(soundId('nope'))).rejects.toThrow('nope');
  });

  it('forgets a sound on unload', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.unload(TEST_SOUND.id);

    expect(engine.isLoaded(TEST_SOUND.id)).toBe(false);
  });

  it('dispose unloads every sound', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.dispose();

    expect(engine.isLoaded(TEST_SOUND.id)).toBe(false);
  });

  it('needs at least one sound', () => {
    expect(() => new FakeSoundEngine([])).toThrow(RangeError);
  });
});

describe('FakeSoundEngine playing', () => {
  it('throws when the sound is not loaded', () => {
    expect(() => {
      unloaded().play(note(60, 0, 1));
    }).toThrow('not loaded');
  });

  it('records every note and lists the pitches sounding, sorted', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(64, 0, 2));
    engine.play(note(60, 0, 2));

    expect(engine.played).toHaveLength(2);
    expect(engine.soundingAt(seconds(1))).toEqual([60, 64]);
    expect(engine.soundingAt(seconds(2))).toEqual([]);
    expect(engine.soundingAt(seconds(0))).toEqual([60, 64]);
  });

  it('cuts a repeated pitch at the new start', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(60, 0, 4));
    engine.play(note(60, 2, 4));

    expect(engine.soundingAt(seconds(1.9))).toEqual([60]);
    expect(engine.soundingAt(seconds(3))).toEqual([60]);
    expect(engine.soundingAt(seconds(5))).toEqual([60]);
    expect(engine.soundingAt(seconds(6))).toEqual([]);
  });

  it('cuts a note that is played before a later one on the same pitch', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(60, 4, 4));
    engine.play(note(60, 2, 4));

    expect(engine.soundingAt(seconds(3))).toEqual([60]);
    expect(engine.soundingAt(seconds(5))).toEqual([60]);
    expect(engine.soundingAt(seconds(8))).toEqual([]);
  });

  it('cancelFrom silences future notes', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(60, 0, 4));
    engine.play(note(64, 3, 4));
    engine.cancelFrom(seconds(3));

    expect(engine.soundingAt(seconds(3.5))).toEqual([60]);
    expect(engine.played).toHaveLength(2);
  });

  it('releaseAll ends the sounding notes at that time', () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(60, 0, 4));
    engine.play(note(64, 3, 4));
    engine.releaseAll(seconds(2));

    expect(engine.soundingAt(seconds(1.9))).toEqual([60]);
    expect(engine.soundingAt(seconds(2.001))).toEqual([]);
    expect(engine.soundingAt(seconds(3.5))).toEqual([64]);
  });

  it("releaseAll with a channel ends only that channel's notes", () => {
    const engine = new FakeSoundEngine([TEST_SOUND]);

    engine.play(note(60, 0, 4));
    engine.play({ ...note(64, 0, 4), channel: 'arp' });
    engine.releaseAll(seconds(2), 'arp');

    expect(engine.soundingAt(seconds(1.9))).toEqual([60, 64]);
    expect(engine.soundingAt(seconds(2.5))).toEqual([60]);
  });

  it('setGain is kept per channel, before any sound is loaded', () => {
    const engine = unloaded();

    expect(engine.gainOf('arp')).toBe(1);

    engine.setGain('arp', 0.25);

    expect(engine.gainOf('arp')).toBe(0.25);
    expect(engine.gainOf('chords')).toBe(1);
  });

  it('setGain with a time changes the gain from then, in place of what was to come', () => {
    const engine = unloaded();
    const gains = () => [1.9, 2, 4].map((time) => engine.gainAt('arp', seconds(time)));

    engine.setGain('arp', 0.5);
    engine.setGain('arp', 0.25, seconds(3));
    engine.setGain('arp', 0.1, seconds(2));

    expect(gains()).toEqual([0.5, 0.1, 0.1]);
    expect(engine.gainOf('arp')).toBe(0.1);
    expect(engine.gainAt('chords', seconds(4))).toBe(1);

    engine.setGain('arp', 0.75, seconds(3));

    expect(gains()).toEqual([0.5, 0.1, 0.75]);

    engine.setGain('arp', 1);

    expect(gains()).toEqual([1, 1, 1]);
  });
});

describe('FakeSoundEngine playing a kit', () => {
  const engine = () => new FakeSoundEngine([TEST_SOUND, TEST_KIT]);
  const hit = (drum: Drum, time: number): SoundNote => ({
    ...note(DRUM_KEYS[drum], time, 0.25),
    channel: 'drums',
    sound: TEST_KIT.id,
  });
  const ends = (fake: FakeSoundEngine) => fake.struck.map((n) => n.end);

  it('lets a hit ring for a second past its note, all but the open hat', () => {
    const fake = engine();

    fake.play(hit('ride', 0));
    fake.play(hit('open', 0));

    expect(ends(fake)).toEqual([1, 0.25]);
  });

  it('cuts nothing for another hit on the key', () => {
    const fake = engine();

    fake.play(hit('kick', 0));
    fake.play(hit('kick', 0.5));

    expect(ends(fake)).toEqual([1, 1.5]);
  });

  it('releaseAll ends a hit whose note has ended, of its channel only', () => {
    const fake = engine();

    fake.play(hit('kick', 0));
    fake.releaseAll(seconds(0.5), 'chords');

    expect(ends(fake)).toEqual([1]);

    fake.releaseAll(seconds(0.5), 'drums');
    fake.releaseAll(seconds(0.75));

    expect(ends(fake)).toEqual([0.5]);
  });

  it('leaves a hit not begun to cancelFrom', () => {
    const fake = engine();

    fake.play(hit('kick', 0.5));
    fake.releaseAll(seconds(0.5));

    expect(ends(fake)).toEqual([1.5]);

    fake.cancelFrom(seconds(0.5));

    expect(fake.struck).toEqual([]);
  });
});
