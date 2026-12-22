import { expect, test, vi } from 'vitest';
import { MAX_CHORDS } from '$state/progression';
import { Am, C, G, pitchesOf, rig as playbackRig } from '$playback/fake-engine';
import type { AudioRig } from './audio-link.svelte.js';
import {
  ledPitches,
  memoryStore,
  openKey,
  progression,
  renderApp,
  rigOf,
  setup,
  tapChord,
  triads,
} from './app-fixtures';

const FOUR = 4;

test('shows the name, the key and every chord', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Astrochord' })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'C major · 96 · 4/4 ▾' })).toBeVisible();
  await expect
    .element(
      screen.getByText(
        "Roman numerals count the chord's step in the key: I is home; capitals are major, small letters minor, ° diminished, ø half-diminished; ♭ or ♯ means a half step lower or higher than in the major scale.",
      ),
    )
    .toBeVisible();

  for (const label of [
    'C · I',
    'Dm · ii',
    'Em · iii',
    'F · IV',
    'G · V',
    'Am · vi',
    'Bdim · vii°',
  ]) {
    await expect.element(screen.getByRole('button', { name: label, exact: true })).toBeVisible();
  }

  await expect
    .element(screen.getByText('Tap a chord to hear it and add it to your progression.'))
    .toBeVisible();
  await expect.element(screen.getByText('Sound starts with your first tap.')).toBeVisible();
  await expect.element(screen.getByText('Tap a chord to start.')).toBeVisible();
  await openKey(screen);
  await expect
    .element(screen.getByText('BPM is beats per minute: how fast the music goes.'))
    .toBeVisible();
});

test('tapping a chord adds it, plays it and turns the sound on', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await expect.element(screen.getByText('Sound starts with your first tap.')).toBeVisible();
  await tapChord(screen, 'Am · vi');

  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  await expect.element(progression(screen)).toHaveTextContent('Am · vi');
  expect(s.engine.played.map((n) => n.pitch).sort((a, b) => a - b)).toEqual(pitchesOf(Am));
});

test('eight chords fill the progression', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  expect(MAX_CHORDS).toBe(8);

  for (let i = 0; i < MAX_CHORDS; i += 1) await tapChord(screen, 'C · I');

  await expect.element(screen.getByText('Eight chords is the most.')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'G · V', exact: true })).toBeDisabled();
});

test('Play is disabled until there is a chord, then toggles with Stop', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  expect(s.player.isPlaying()).toBe(true);
  await screen.getByRole('button', { name: 'Stop' }).click();
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(s.player.isPlaying()).toBe(false);
});

test('Remove deletes the right chip and Clear stops and empties', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await tapChord(screen, 'F · IV');
  await tapChord(screen, 'G · V');
  await screen.getByRole('button', { name: 'F · IV, chord 2', exact: true }).click();
  await screen.getByRole('button', { name: 'Remove F · IV, chord 2' }).click();
  await expect.element(progression(screen).nth(1)).toHaveTextContent('G · V');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  await screen.getByRole('button', { name: 'Clear' }).click();
  await expect.element(screen.getByText('Tap a chord to start.')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  expect(s.player.isPlaying()).toBe(false);
});

test('a failing connect still lets the progression grow', async () => {
  const connectAudio = vi.fn(() => Promise.reject(new Error('no audio')));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();

  await expect
    .element(screen.getByText("Sound couldn't start. You can still build a progression."))
    .toBeVisible();
  await expect.element(progression(screen)).toHaveTextContent('C · I');
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('every tap after the first wakes the rig once', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  expect(s.wake).not.toHaveBeenCalled();
  await tapChord(screen, 'F · IV');
  expect(s.wake).toHaveBeenCalledTimes(1);
  await screen.getByRole('button', { name: 'Play' }).click();
  expect(s.wake).toHaveBeenCalledTimes(2);
  expect(s.connectAudio).toHaveBeenCalledOnce();
});

test('while playing, a tapped chord previews after the sequence is swapped', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  await tapChord(screen, 'G · V');
  await vi.waitFor(() => {
    expect(s.sounding(0.06)).toEqual(expect.arrayContaining(ledPitches(triads(C, G), 1)));
  });
  expect(s.sounding(0.06)).toEqual(expect.arrayContaining([...pitchesOf(C)]));
});

test('taps before the rig resolves add chords but preview only the last', async () => {
  const s = setup();
  let open: (rig: AudioRig) => void = () => undefined;
  const rig = rigOf(s, s.wake);
  const connectAudio = vi.fn(() => new Promise<AudioRig>((resolve) => (open = resolve)));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await tapChord(screen, 'F · IV');
  await tapChord(screen, 'G · V');
  await expect.element(progression(screen)).toHaveLength(3);
  expect(s.engine.played).toHaveLength(0);
  await expect.element(screen.getByText('Starting sound…')).toBeVisible();
  open(rig);
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  await vi.waitFor(() => {
    expect(s.engine.played.map((n) => n.pitch).sort((a, b) => a - b)).toEqual(
      ledPitches(triads(C, FOUR, G), 2),
    );
  });
});

test('removing the last chord while playing puts the button back on Play', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  await screen.getByRole('button', { name: 'C · I, chord 1', exact: true }).click();
  await screen.getByRole('button', { name: 'Remove C · I, chord 1' }).click();
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(s.player.isPlaying()).toBe(false);
});

test('Play stays on Play when loading the sound fails', async () => {
  const fake = playbackRig();
  const rig = rigOf(fake);
  const screen = await renderApp({
    connectAudio: () => Promise.resolve(rig),
    store: memoryStore(),
  });

  await tapChord(screen, 'C · I');
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  const load = vi.spyOn(fake.engine, 'load').mockRejectedValue(new Error('offline'));

  const play = vi.spyOn(fake.player, 'play');

  await screen.getByRole('button', { name: 'Play' }).click();
  await vi.waitFor(() => {
    expect(load).toHaveBeenCalled();
  });
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(play).not.toHaveBeenCalled();
  expect(fake.player.isPlaying()).toBe(false);
});

test('a Play pressed before audio connects does not start after Clear', async () => {
  const s = setup();
  let open: (rig: AudioRig) => void = () => undefined;
  const connectAudio = vi.fn(() => new Promise<AudioRig>((resolve) => (open = resolve)));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await screen.getByRole('button', { name: 'Clear' }).click();
  await tapChord(screen, 'G · V');
  open(rigOf(s, s.wake));
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  await vi.waitFor(() => {
    expect(s.engine.played.length).toBeGreaterThan(0);
  });
  expect(s.player.isPlaying()).toBe(false);
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('a Play pressed before audio connects does not start after the last chord is removed', async () => {
  const s = setup();
  let open: (rig: AudioRig) => void = () => undefined;
  const connectAudio = vi.fn(() => new Promise<AudioRig>((resolve) => (open = resolve)));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await screen.getByRole('button', { name: 'C · I, chord 1', exact: true }).click();
  await screen.getByRole('button', { name: 'Remove C · I, chord 1' }).click();
  await tapChord(screen, 'G · V');
  open(rigOf(s, s.wake));
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  await vi.waitFor(() => {
    expect(s.engine.played.length).toBeGreaterThan(0);
  });
  expect(s.player.isPlaying()).toBe(false);
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('the page says when the context is paused, and wakes on a tap', async () => {
  const s = setup();
  let running = true;
  let notify: (running: boolean) => void = () => undefined;
  const rig: AudioRig = {
    ...rigOf(s, s.wake),
    running: () => running,
    onRunningChange: (listener) => {
      notify = listener;
    },
  };
  const screen = await renderApp({
    connectAudio: () => Promise.resolve(rig),
    store: memoryStore(),
  });

  await tapChord(screen, 'C · I');
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  running = false;
  notify(false);
  await expect
    .element(screen.getByText('Sound is paused. Tap a chord or Play to wake it.'))
    .toBeVisible();
  running = true;
  notify(true);
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
});
