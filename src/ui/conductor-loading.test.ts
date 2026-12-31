import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { NO_SWING } from '$core/swing';
import { TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { followMove, followRemoval } from '$state/progression';
import { DEFAULT_STATE } from '$state/saved';
import {
  BAR,
  TEST_CATALOGUE,
  deferLoads,
  finishLoads,
  playing,
  settle,
  setup,
} from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Studio } from './studio.svelte.js';

const FOURTH = 4;

test('a part change while playing swaps the loop where it stands, with the new sound loaded first', async () => {
  const { s, studio, conductor } = await playing();
  const load = vi.spyOn(s.engine, 'load');
  const setSequence = vi.spyOn(s.player, 'setSequence');
  const play = vi.spyOn(s.player, 'play');

  s.tickThrough(0, 0.2);
  conductor.poll();

  const before = conductor.position;

  expect(before).not.toBeNull();
  expect(before).toEqual(s.player.currentPosition());
  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  await vi.waitFor(() => {
    expect(setSequence).toHaveBeenCalledWith(studio.sequence, {
      off: new Set(),
      swing: NO_SWING,
    });
  });
  expect(load).toHaveBeenCalledWith(TEST_SOUND_2.id);
  expect(load.mock.invocationCallOrder[0]).toBeLessThan(
    setSequence.mock.invocationCallOrder[0] ?? 0,
  );
  expect(play).not.toHaveBeenCalled();
  conductor.poll();
  expect(conductor.position).toBe(before);
  expect(conductor.playing).toBe(true);
  conductor.toggle();
  expect(conductor.position).toBeNull();
});

test('a part change while stopped leaves the player alone', () => {
  const s = setup();
  const studio = new Studio(DEFAULT_STATE, vi.fn(), TEST_CATALOGUE, seededRandom(1));
  const conductor = new Conductor(new AudioLink(s.connectAudio), studio);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  conductor.partsChanged();
  studio.setChordPart({ voicing: 'open' });
  conductor.partsChanged();
  expect(setSequence).not.toHaveBeenCalled();
});

test('a progression edit while a new arpeggiator sound loads keeps the loop playing', async () => {
  const { s, studio, conductor } = await playing();
  const finish = deferLoads(s);
  const load = vi.spyOn(s.engine, 'load');

  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  studio.remove(1);
  conductor.arrangementChanged();
  expect(load.mock.calls.filter(([id]) => id === TEST_SOUND_2.id)).toHaveLength(2);
  expect(s.player.isPlaying()).toBe(true);

  while (finish.length > 0) {
    finish.shift()?.();
    await settle();
  }

  expect(s.player.isPlaying()).toBe(true);
  expect(conductor.playing).toBe(true);
  expect(s.engine.isLoaded(TEST_SOUND_2.id)).toBe(true);
});

test('a removal queued behind a slow sound load moves the playhead exactly once', async () => {
  const { s, studio, conductor } = await playing();

  studio.add({ degree: FOURTH, borrowed: false, seventh: false });
  conductor.arrangementChanged();
  s.tickThrough(0, START_DELAY + 2 * BAR + 0.1);
  conductor.poll();
  expect(conductor.currentBar).toBe(2);

  const finish = deferLoads(s);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  studio.remove(0);
  conductor.arrangementChanged(followRemoval(0, '4/4'));
  expect(setSequence).not.toHaveBeenCalled();

  while (finish.length > 0) {
    finish.shift()?.();
    await settle();
  }

  expect(setSequence).toHaveBeenCalledTimes(1);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
  expect(conductor.playing).toBe(true);
});

test('a failed load inside a swap stops the player, and later edits do not play on', async () => {
  const { s, studio, conductor } = await playing();
  const setSequence = vi.spyOn(s.player, 'setSequence');

  vi.spyOn(s.engine, 'load').mockRejectedValue(new Error('offline'));
  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  await settle();
  expect(setSequence).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
  expect(conductor.position).toBeNull();
  studio.remove(1);
  conductor.arrangementChanged();
  await settle();
  expect(setSequence).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(false);
});

test('a part change whose load resolves without loading stops instead of handing over the loop', async () => {
  const { s, studio, conductor } = await playing();
  const setSequence = vi.spyOn(s.player, 'setSequence');

  vi.spyOn(s.engine, 'load').mockResolvedValue(undefined);
  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  await settle();
  expect(setSequence).not.toHaveBeenCalled();
  expect(conductor.playing).toBe(false);
});

test('two follow maps queued behind a slow load are composed in order', async () => {
  const { s, studio, conductor } = await playing();

  studio.add({ degree: FOURTH, borrowed: false, seventh: false });
  conductor.arrangementChanged();
  s.tickThrough(0, START_DELAY + 2 * BAR + 0.1);
  conductor.poll();
  expect(conductor.currentBar).toBe(2);

  const finish = deferLoads(s);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  conductor.arrangementChanged(followMove(2, 1, '4/4'));
  studio.remove(0);
  conductor.arrangementChanged(followRemoval(0, '4/4'));

  while (finish.length > 0) {
    finish.shift()?.();
    await settle();
  }

  expect(setSequence).toHaveBeenCalledTimes(1);
  conductor.poll();
  expect(conductor.currentBar).toBe(0);
});

test('a swap that is ready takes over the queued follow map, and the old load does not apply it again', async () => {
  const { s, studio, conductor } = await playing();

  studio.add({ degree: FOURTH, borrowed: false, seventh: false });
  conductor.arrangementChanged();
  s.tickThrough(0, START_DELAY + 2 * BAR + 0.1);
  conductor.poll();

  const finish = deferLoads(s);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  studio.remove(0);
  conductor.arrangementChanged(followRemoval(0, '4/4'));
  expect(setSequence).not.toHaveBeenCalled();
  studio.setArp({ on: false });
  conductor.partsChanged();
  expect(setSequence).toHaveBeenCalledTimes(1);

  while (finish.length > 0) {
    finish.shift()?.();
    await settle();
  }

  expect(setSequence).toHaveBeenCalledTimes(1);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
});

test('the parts switched off are read when the swap is made, not when it was asked for', async () => {
  const { s, studio, conductor } = await playing();

  studio.setDrums({ on: true });
  conductor.partsChanged();
  await settle();

  const finish = deferLoads(s);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  s.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  studio.setDrums({ on: false });
  await finishLoads(finish);

  expect(setSequence.mock.lastCall?.[1].off).toEqual(new Set(['drums']));
});

test('a failed load in a tap while playing stops the player', async () => {
  const { s, studio, conductor } = await playing();
  const chord = studio.palette.diatonic.find((c) => c.ref.degree === FOURTH);
  const preview = vi.spyOn(s.player, 'preview');

  if (chord === undefined) throw new Error('no chord');

  vi.spyOn(s.engine, 'load').mockRejectedValue(new Error('offline'));
  conductor.tap(chord);
  await settle();
  expect(preview).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
  expect(conductor.position).toBeNull();
});
