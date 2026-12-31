import { expect, test, vi } from 'vitest';
import type { PositionMap } from '$core/arrangement';
import { seededRandom } from '$core/random';
import { NO_SWING } from '$core/swing';
import { TEST_SOUND, TEST_SOUND_2, rig as playbackRig } from '$playback/fake-engine';
import { followRemoval } from '$state/progression';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE, memoryStore, renderApp, rigOf, settle, tapChord } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import type { AudioRig } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Studio } from './studio.svelte.js';

const SETTLE_MS = 50;
const PAUSED = 'Sound is paused. Tap a chord or Play to wake it.';

test('after the audio is dropped as dead, playing ends and Play plays on a new rig', async () => {
  const first = playbackRig();
  const second = playbackRig();
  const firstRig = rigOf(first);
  const rigs: AudioRig[] = [firstRig, rigOf(second)];
  const connectAudio = vi.fn(() =>
    Promise.resolve(rigs[connectAudio.mock.calls.length - 1] ?? firstRig),
  );
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  firstRig.wake = vi.fn(() => Promise.resolve(false));
  await tapChord(screen, 'F · IV');
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect.element(screen.getByText(PAUSED)).toBeVisible();
  expect(first.player.isPlaying()).toBe(false);

  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  expect(connectAudio).toHaveBeenCalledTimes(2);
  expect(second.player.isPlaying()).toBe(true);
});

test('work still loading for a rig that was dropped as dead does not start its player', async () => {
  const first = playbackRig({ loaded: false });
  const firstRig = rigOf(first);
  const release: (() => void)[] = [];
  const realLoad = first.engine.load.bind(first.engine);

  first.engine.load = (sound, options) =>
    new Promise<void>((resolve) => {
      release.push(() => {
        void realLoad(sound, options).then(resolve);
      });
    });

  const connectAudio = vi.fn(() => Promise.resolve(firstRig));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  firstRig.wake = vi.fn(() => Promise.resolve(false));
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByText(PAUSED)).toBeVisible();

  release.forEach((load) => {
    load();
  });
  await vi.waitFor(() => {
    expect(first.engine.isLoaded(TEST_SOUND.id)).toBe(true);
  });
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

  expect(first.player.isPlaying()).toBe(false);
  expect(first.engine.played).toHaveLength(0);
});

test('a swap still loading when its rig is dropped leaves no stale follow map for the next rig', async () => {
  const first = playbackRig();
  const second = playbackRig();
  const firstRig = rigOf(first);
  const secondRig = rigOf(second);
  const rigs: AudioRig[] = [firstRig, secondRig];
  const connect = vi.fn(() => Promise.resolve(rigs[connect.mock.calls.length - 1] ?? firstRig));
  const studio = new Studio(
    {
      ...DEFAULT_STATE,
      progression: [
        { degree: 1, borrowed: false, seventh: false },
        { degree: 5, borrowed: false, seventh: false },
      ],
    },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
  const link = new AudioLink(connect);
  const conductor = new Conductor(link, studio);

  conductor.toggle();
  await vi.waitFor(() => {
    expect(first.player.isPlaying()).toBe(true);
  });

  const release: (() => void)[] = [];
  const realLoad = first.engine.load.bind(first.engine);

  first.engine.load = (sound, options) =>
    new Promise<void>((resolve) => {
      release.push(() => {
        void realLoad(sound, options).then(resolve);
      });
    });
  first.engine.unload(TEST_SOUND_2.id);
  studio.setArp({ on: true });
  conductor.partsChanged();
  conductor.arrangementChanged(followRemoval(0, '4/4'));

  firstRig.wake = vi.fn(() => Promise.resolve(false));
  await link.get();
  await settle();
  expect(link.rig).toBeNull();
  release.forEach((load) => {
    load();
  });
  await settle();

  conductor.toggle();
  await vi.waitFor(() => {
    expect(second.player.isPlaying()).toBe(true);
  });

  const setSequence = vi.spyOn(second.player, 'setSequence');
  const follow: PositionMap = (step) => step;

  conductor.arrangementChanged(follow);
  expect(setSequence).toHaveBeenCalledWith(studio.sequence, {
    follow,
    off: new Set(),
    swing: NO_SWING,
  });
});
