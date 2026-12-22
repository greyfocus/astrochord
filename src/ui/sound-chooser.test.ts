import { expect, test, vi } from 'vitest';
import type { Part } from '$core/arrangement';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { BAR, settle } from './app-fixtures';
import { BIG_SOUND, HUGE_SOUND, gatedSetup, gatedView } from './conductor-fixtures';

const LATER = START_DELAY + BAR;

/** A view whose first download for `part` has been asked of the engine. */
async function downloading(part: Part = 'arp') {
  const given = gatedView();

  given.chooser.choose(part, BIG_SOUND);
  await settle();

  return given;
}

/** The sounds of the notes handed to the engine from `from` on. */
function soundsFrom(given: ReturnType<typeof gatedView>, from: number): Set<string> {
  return new Set(given.s.engine.played.filter((n) => n.time >= from).map((n) => n.sound));
}

test('a sound with nothing to download is applied at once, without starting audio', () => {
  const { s, studio, chooser } = gatedView();

  chooser.choose('arp', TEST_SOUND);

  expect(studio.arpSound.id).toBe(TEST_SOUND.id);
  expect(chooser.loads.arp).toBeNull();
  expect(s.connectAudio).not.toHaveBeenCalled();
});

test('before audio starts only a sound with nothing to download counts as loaded', () => {
  const { chooser } = gatedView();

  expect(chooser.isLoaded(TEST_SOUND)).toBe(true);
  expect(chooser.isLoaded(BIG_SOUND)).toBe(false);
});

test('a download keeps the old sound, shows how far it is and applies on success', async () => {
  const { s, studio, chooser } = await downloading();

  expect(s.connectAudio).toHaveBeenCalledTimes(1);
  expect(chooser.loads.arp).toEqual({ sound: BIG_SOUND.id, status: 'loading', fraction: 0 });
  s.engine.gate.progress(0.4);
  expect(chooser.loads.arp).toEqual({ sound: BIG_SOUND.id, status: 'loading', fraction: 0.4 });
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
  s.engine.gate.finish();
  await settle();

  expect(studio.arpSound.id).toBe(BIG_SOUND.id);
  expect(chooser.loads.arp).toBeNull();
  expect(chooser.isLoaded(BIG_SOUND)).toBe(true);
});

test('a loaded sound is applied at once, with no second download', async () => {
  const { s, studio, chooser } = await downloading();

  s.engine.gate.finish();
  await settle();
  chooser.choose('chords', BIG_SOUND);

  expect(studio.chordSound.id).toBe(BIG_SOUND.id);
  expect(s.engine.gates).toHaveLength(1);
});

test('the old sound plays until the new one is ready, then the new one', async () => {
  const given = gatedView();
  const { s, studio, conductor, chooser } = given;

  conductor.toggle();
  await vi.waitFor(() => {
    expect(s.player.isPlaying()).toBe(true);
  });
  chooser.choose('arp', BIG_SOUND);
  await settle();
  s.tickTo(LATER);

  expect(soundsFrom(given, 0)).toEqual(new Set([TEST_SOUND.id, TEST_SOUND_2.id]));
  expect(studio.sequence.events.some((e) => e.sound === BIG_SOUND.id)).toBe(false);
  s.engine.gate.finish();
  await settle();
  s.tickTo(LATER + BAR);

  // The notes handed over before the load ended are behind the lookahead.
  expect(soundsFrom(given, LATER + BAR / 2)).toEqual(new Set([TEST_SOUND.id, BIG_SOUND.id]));
});

test('Cancel aborts the download and keeps the old sound, even if it still ends', async () => {
  const { s, studio, chooser } = await downloading();

  chooser.cancel('arp');

  expect(s.engine.gate.signal?.aborted).toBe(true);
  expect(chooser.loads.arp).toBeNull();
  s.engine.gate.finish();
  await settle();
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
});

test('a failed download says so, keeps the old sound, and Try again loads again', async () => {
  const { s, studio, chooser } = await downloading();

  s.engine.gate.fail();
  await settle();

  expect(chooser.loads.arp).toMatchObject({ sound: BIG_SOUND.id, status: 'failed' });
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
  chooser.retry('arp');
  expect(chooser.loads.arp).toMatchObject({ status: 'loading', fraction: 0 });
  await settle();
  expect(s.engine.gates).toHaveLength(2);
  s.engine.gate.finish();
  await settle();
  expect(studio.arpSound.id).toBe(BIG_SOUND.id);
});

test('audio that cannot start fails the download, and Try again then succeeds', async () => {
  const given = gatedSetup();
  const connect = vi.fn(given.connectAudio).mockRejectedValueOnce(new Error('no audio'));
  const { studio, chooser } = gatedView({}, connect);

  chooser.choose('arp', BIG_SOUND);
  await settle();

  expect(chooser.loads.arp).toMatchObject({ status: 'failed' });
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
  chooser.retry('arp');
  await settle();
  given.engine.gate.finish();
  await settle();

  expect(studio.arpSound.id).toBe(BIG_SOUND.id);
  expect(connect).toHaveBeenCalledTimes(2);
});

test('progress reported after a failure does not bring the load back', async () => {
  const { s, chooser } = await downloading();

  s.engine.gate.fail();
  await settle();
  s.engine.gate.progress(0.6);

  expect(chooser.loads.arp).toEqual({ sound: BIG_SOUND.id, status: 'failed', fraction: 0 });
  expect(s.engine.gate.signal?.aborted).toBe(true);
});

test('a download cancelled before audio is ready never reaches the engine', async () => {
  const { s, chooser } = gatedView();

  chooser.choose('arp', BIG_SOUND);
  chooser.cancel('arp');
  await settle();

  expect(s.engine.gates).toHaveLength(0);
});

test('choosing a second download cancels the first, which then applies nothing', async () => {
  const { s, studio, chooser } = await downloading();
  const first = s.engine.gate;

  chooser.choose('arp', HUGE_SOUND);
  await settle();

  expect(first.signal?.aborted).toBe(true);
  first.progress(0.9);
  expect(chooser.loads.arp).toEqual({ sound: HUGE_SOUND.id, status: 'loading', fraction: 0 });
  first.finish();
  await settle();
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
  s.engine.gate.finish();
  await settle();
  expect(studio.arpSound.id).toBe(HUGE_SOUND.id);
});

test('choosing the part’s own sound while another loads cancels that load', async () => {
  const { s, studio, chooser } = await downloading();

  chooser.choose('arp', TEST_SOUND_2);
  s.engine.gate.finish();
  await settle();

  expect(s.engine.gate.signal?.aborted).toBe(true);
  expect(chooser.loads.arp).toBeNull();
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
});

test('choosing the sound already loading does not start it again', async () => {
  const { s, chooser } = await downloading();

  s.engine.gate.progress(0.4);
  chooser.choose('arp', BIG_SOUND);
  await settle();

  expect(s.engine.gates).toHaveLength(1);
  expect(chooser.loads.arp?.fraction).toBe(0.4);
});

test('each part loads on its own', async () => {
  const { s, studio, chooser } = await downloading('arp');

  chooser.choose('chords', HUGE_SOUND);
  await settle();
  chooser.cancel('arp');
  s.engine.gate.finish();
  await settle();

  expect(studio.chordSound.id).toBe(HUGE_SOUND.id);
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
});

test('a forgotten download applies nothing when it ends', async () => {
  const { s, studio, chooser } = await downloading();

  chooser.forget('arp');

  expect(chooser.loads.arp).toBeNull();
  s.engine.gate.finish();
  await settle();
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
});

test('a download that ends on audio since dropped as dead is a failure', async () => {
  const { s, studio, link, chooser } = await downloading();

  link.rig = null;
  s.engine.gate.finish();
  await settle();

  expect(chooser.loads.arp).toMatchObject({ status: 'failed' });
  expect(studio.arpSound.id).toBe(TEST_SOUND_2.id);
});
