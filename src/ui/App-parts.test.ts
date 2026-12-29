import { expect, test, vi } from 'vitest';
import { DEFAULT_TEMPO, secondsPerStep } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { SAVE_VERSION, STORAGE_KEY } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import {
  BAR,
  IN_BAR_2,
  ledPitches,
  chip,
  lane,
  memoryStore,
  closeButton,
  closeDetail,
  openLane,
  openSound,
  progression,
  renderApp,
  setup,
  tapChord,
  triads,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const STEP = secondsPerStep(DEFAULT_TEMPO);
const EPSILON = 1e-6;

/** The first step boundary at or after `time`. */
function nextStepAfter(time: number): number {
  return START_DELAY + Math.ceil((time - START_DELAY) / STEP) * STEP;
}

const C = 1;
const G = 5;
const BASE = {
  version: SAVE_VERSION,
  tonic: 0,
  scale: 'major',
  meter: '4/4',
  tempo: 96,
  chordKind: 'triad',
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 5, borrowed: false, seventh: false },
  ],
};

/** The `parts` field of the saved record, as written. */
function savedParts(store: KeyValueStore): { chords?: { sound?: string } } | undefined {
  const record = JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts?: object };

  return record.parts;
}

const openChordPart = (screen: Screen) => openLane(screen, 'chords');
const openArp = (screen: Screen) => openLane(screen, 'arp');
const arpSwitch = (screen: Screen) => screen.getByRole('switch', { name: 'Arpeggiator' });

async function playing(store = memoryStore(BASE)) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  return { s, screen, store };
}

test('both lanes start closed and are at least as tall as a touch target', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  for (const part of ['chords', 'arp'] as const) {
    const button = lane(screen, part);

    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    expect(button.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  }

  expect(closeButton(screen).elements()).toHaveLength(0);
});

test('turning the arpeggiator on while playing sounds it from the next step, in its own sound', async () => {
  const { s, screen } = await playing();

  s.tickThrough(0, START_DELAY + 0.2);
  await openArp(screen);
  await arpSwitch(screen).click();
  await expect.element(arpSwitch(screen)).toHaveAttribute('aria-checked', 'true');
  await vi.waitFor(() => {
    s.tickThrough(START_DELAY + 0.2, START_DELAY + BAR);
    expect(s.engine.played.some((n) => n.sound === TEST_SOUND_2.id)).toBe(true);
  });
  const nextStep = nextStepAfter(START_DELAY + 0.2);

  expect(
    s.engine.played
      .filter((n) => n.sound === TEST_SOUND_2.id)
      .every((n) => n.time >= nextStep - EPSILON),
  ).toBe(true);
  expect(s.engine.played.filter((n) => n.sound === TEST_SOUND.id).length).toBeGreaterThan(0);
});

test('choosing Spread adds the bass note to what the engine receives', async () => {
  const { s, screen } = await playing();

  await openChordPart(screen);
  await screen.getByRole('button', { name: 'Spread', exact: true }).click();
  await expect.element(chip(screen, 'Spread')).toHaveAttribute('aria-pressed', 'true');
  await vi.waitFor(() => {
    s.tickThrough(0, 0.5);
    expect(s.sounding(0.4)).toHaveLength(4);
  });
  expect(s.sounding(0.4)[0]).toBeLessThan(ledPitches(triads(C), 0)[0] ?? 0);
});

test('reloading with the same store keeps the parts', async () => {
  const store = memoryStore(BASE);
  const first = await renderApp({ connectAudio: setup().connectAudio, store });

  await openChordPart(first);
  await chip(first, 'Open').click();
  await first.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Pulse');
  await closeDetail(first);
  await openArp(first);
  await arpSwitch(first).click();
  await first.getByRole('combobox', { name: 'More orders' }).selectOptions('Pedal');
  await chip(first, '3').click();
  expect(savedParts(store)).toMatchObject({
    chords: { voicing: 'open', pattern: 'pulse' },
    arp: { on: true, mode: 'pedal', octaves: 3 },
  });
  await first.unmount();

  const second = await renderApp({ connectAudio: setup().connectAudio, store });

  await openChordPart(second);
  await expect.element(chip(second, 'Open')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(second.getByRole('combobox', { name: 'Rhythm' }))
    .toHaveDisplayValue('Pulse');
  await closeDetail(second);
  await openArp(second);
  await expect
    .element(second.getByRole('combobox', { name: 'More orders' }))
    .toHaveDisplayValue('Pedal');
  await expect.element(chip(second, '3')).toHaveAttribute('aria-pressed', 'true');
});

test('a saved harpsichord shows the notice, and the chord part plays the fallback', async () => {
  const record = {
    ...BASE,
    parts: { chords: { sound: 'harpsichord' } },
  };
  const s = setup();
  const store = memoryStore(record);
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  await expect
    .poll(() => lane(screen, 'chords').element().textContent)
    .toContain('Test sound is playing instead.');
  expect(screen.container.querySelector('[role="status"] .notice')).toBeNull();
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, 0.3);
  expect(s.engine.played.length).toBeGreaterThan(0);
  expect(s.engine.played.every((n) => n.sound === TEST_SOUND.id)).toBe(true);
  expect(s.sounding(0.25)).toEqual(ledPitches(triads(C, G), 0));

  await openChordPart(screen);
  // In the lane alone, which is in sight over the panel.
  expect(screen.getByText('Test sound is playing instead.').elements()).toHaveLength(1);
  await chip(screen, 'Close').click();
  await expect.element(screen.getByText(/is playing instead/)).not.toBeInTheDocument();
  expect(savedParts(store)?.chords?.sound).toBe(TEST_SOUND.id);
});

test('a tap plays the first chord of an empty progression in the chord part', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await vi.waitFor(() => {
    expect(s.engine.played.map((n) => n.pitch).sort((a, b) => a - b)).toEqual([60, 64, 67]);
  });
});

test('turning the arpeggiator off while playing stops its notes and releases its channel', async () => {
  const { s, screen } = await playing();

  s.tickThrough(0, START_DELAY + 0.2);
  await openArp(screen);
  await arpSwitch(screen).click();
  await vi.waitFor(() => {
    s.tickThrough(START_DELAY + 0.2, START_DELAY + BAR);
    expect(s.engine.played.some((n) => n.sound === TEST_SOUND_2.id)).toBe(true);
  });

  const release = vi.spyOn(s.engine, 'releaseAll');
  const offAt = START_DELAY + BAR;

  s.at(offAt);
  await arpSwitch(screen).click();
  await vi.waitFor(() => {
    expect(release).toHaveBeenCalledWith(expect.anything(), 'arp');
  });

  const already = s.engine.played.length;

  s.tickThrough(offAt, offAt + BAR);
  expect(s.engine.played.length).toBeGreaterThan(already);
  expect(s.engine.played.slice(already).some((n) => n.sound === TEST_SOUND_2.id)).toBe(false);
});

test('changing the chord sound while playing moves the chords to it and releases what sounds', async () => {
  const { s, screen } = await playing();

  s.tickThrough(0, START_DELAY + 0.2);

  const release = vi.spyOn(s.engine, 'releaseAll');

  await openSound(screen, 'chords');
  await screen.getByRole('button', { name: 'Sound: Test sound' }).click();
  await screen.getByRole('button', { name: /^Second test sound/ }).click();
  await vi.waitFor(() => {
    expect(release).toHaveBeenCalledWith(expect.anything(), 'chords');
  });
  s.tickThrough(START_DELAY + 0.2, START_DELAY + BAR);

  const later = s.engine.played.filter((n) => n.time >= nextStepAfter(START_DELAY + 0.2));

  expect(later.length).toBeGreaterThan(0);
  expect(later.every((n) => n.sound === TEST_SOUND_2.id)).toBe(true);
});

test('changing the arpeggiator rate while playing keeps the beat on the same chord', async () => {
  const { s, screen } = await playing();

  s.tickThrough(0, IN_BAR_2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
  await openArp(screen);
  await arpSwitch(screen).click();
  await screen.getByRole('combobox', { name: 'Rate' }).selectOptions('1/16');
  s.tickThrough(IN_BAR_2, IN_BAR_2 + 0.2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
});
