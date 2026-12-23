import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { Part } from '$core/arrangement';
import type { Degree } from '$core/theory';
import { START_DELAY } from '$playback/player';
import { DEFAULT_PARTS } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import {
  BAR,
  INTO_BAR,
  chip,
  lane,
  memoryStore,
  openLane,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import { ALL_OFF_NOTE, LANE_HINT, TILE_HINT } from './stage-copy.js';
import { PART_CAPTIONS } from './views-copy.js';

afterEach(async () => {
  await page.viewport(414, 896);
});

const FOUR: readonly Degree[] = [1, 6, 4, 5];
const SIXTEEN: readonly Degree[] = [1, 2, 3, 5, 6, 7, 1, 2, 3, 5, 6, 7, 1, 2, 3, 4];

interface Saved {
  readonly on: Readonly<Record<Part, boolean>>;
  readonly degrees?: readonly Degree[];
  readonly tonic?: number;
  readonly seventh?: boolean;
}

function record({ on, degrees = FOUR, tonic = 0, seventh = false }: Saved) {
  return {
    version: SAVE_VERSION,
    tonic,
    chordKind: seventh ? 'seventh' : 'triad',
    progression: degrees.map((degree) => ({ degree, borrowed: false, seventh })),
    parts: {
      chords: { ...DEFAULT_PARTS.chords, on: on.chords },
      arp: { ...DEFAULT_PARTS.arp, on: on.arp },
    },
  };
}

const BOTH_ON = { chords: true, arp: true };
const ARP_ONLY = { chords: false, arp: true };
const NONE = { chords: false, arp: false };

async function mount(saved: Saved, size: readonly [number, number] = [414, 896]) {
  await page.viewport(...size);

  const s = setup();
  const store: KeyValueStore = memoryStore(record(saved));
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const partSwitch = (screen: Screen, part: Part) =>
  screen.getByRole('switch', { name: PART_CAPTIONS[part], exact: true });

/** Switches a part in its sheet or pane, then closes it. */
async function toggle(screen: Screen, part: Part, close = 'Close sheet'): Promise<void> {
  await openLane(screen, part);
  await partSwitch(screen, part).click();
  await chip(screen, close).click();
}

async function play(screen: Screen): Promise<void> {
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
}

const allOff = (screen: Screen) => screen.getByText(ALL_OFF_NOTE);
const playhead = (screen: Screen) =>
  Number(lane(screen, 'chords').element().querySelector('.playhead')?.getAttribute('x1'));

test('switching the chord part off while playing leaves the arpeggio sounding', async () => {
  const { s, screen } = await mount({ on: BOTH_ON });

  await play(screen);
  s.tickThrough(0, START_DELAY + 0.2);

  const before = s.engine.played.length;

  await toggle(screen, 'chords');
  s.tickThrough(START_DELAY + 0.2, START_DELAY + 2 * BAR);

  const after = s.engine.played.slice(before);

  expect(after.length).toBeGreaterThan(0);
  expect(after.every((n) => n.channel === 'arp')).toBe(true);
  expect(lane(screen, 'chords').element().querySelectorAll('rect')).toHaveLength(0);
  await expect.element(chip(screen, 'Stop')).toBeVisible();
});

test('with every part off the loop plays on and the stage says so', async () => {
  const { s, screen } = await mount({ on: { chords: true, arp: false } });

  await play(screen);
  s.tickThrough(0, START_DELAY + 0.2);
  await toggle(screen, 'chords');

  await expect.element(allOff(screen)).toBeVisible();
  expect(allOff(screen).element().closest('[role="status"]')).not.toBeNull();
  expect(screen.getByText(TILE_HINT, { exact: false }).elements()).toHaveLength(0);
  expect(screen.getByText(LANE_HINT, { exact: false }).elements()).toHaveLength(0);
  s.tickThrough(START_DELAY + 0.2, START_DELAY + INTO_BAR + BAR);
  await expect.poll(() => playhead(screen)).toBeGreaterThan(16);

  await chip(screen, 'Stop').click();
  await expect.element(chip(screen, 'Play')).toBeEnabled();
  await play(screen);
  await toggle(screen, 'arp');
  await expect.element(allOff(screen)).not.toBeInTheDocument();
});

test('a tapped chord is heard with every part off', async () => {
  const { s, screen } = await mount({ on: NONE });

  await tapChord(screen, 'C · I');

  await vi.waitFor(() => {
    expect(s.engine.played.map((n) => [n.channel, n.pitch])).toEqual([
      ['preview', expect.any(Number)],
      ['preview', expect.any(Number)],
      ['preview', expect.any(Number)],
    ]);
  });
});

test('with no chords the all-off line does not show', async () => {
  const { screen } = await mount({ on: NONE, degrees: [] });

  await expect.element(chip(screen, 'Play')).toBeDisabled();
  expect(allOff(screen).elements()).toHaveLength(0);
});

test('a loaded preset’s line goes before the all-off line', async () => {
  const { screen } = await mount({ on: NONE });

  await chip(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await chip(screen, 'Close sheet').click();

  await expect.element(screen.getByText(/^Loaded "Axis"\./)).toBeVisible();
  expect(allOff(screen).elements()).toHaveLength(0);
});

test.each([
  [ARP_ONLY, ['C · I: C4 E4 G4', 'G · V: G4 B4 D5']],
  [NONE, []],
])('wide: with %o Notes to copy lists the part that is on', async (on, lines) => {
  const { screen } = await mount({ on, degrees: [1, 5] }, [1280, 800]);
  const listed = [...screen.container.querySelectorAll('.notes li')];

  expect(listed.map((li) => li.textContent.trim())).toEqual(lines);
});

test.each([
  [1024, 600],
  [320, 640],
])('at %i by %i the all-off line fits its line', async (width, height) => {
  const saved = { on: NONE, degrees: SIXTEEN, tonic: 1, seventh: true };
  const { s, screen } = await mount(saved, [width, height]);
  const wide = width === 1024;
  const position = () => screen.container.querySelector('.message .position');

  await play(screen);
  s.tickThrough(0, START_DELAY + 15 * BAR + INTO_BAR);
  await expect.element(chip(screen, 'G♭maj7 · IVmaj7, chord 16')).toBeVisible();

  const text = allOff(screen).element();
  const line = text.closest('.message') as HTMLElement;

  expect(text.getBoundingClientRect().height).toBeLessThanOrEqual(line.clientHeight);
  expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
  expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
    line.getBoundingClientRect().right,
  );
  expect(position()).toBeNull();

  if (!wide) return;

  await toggle(screen, 'chords', 'Close pane');
  await expect.poll(() => position()?.textContent).toBe('Bar 16 of 16 · G♭maj7');
});

test('the chord part’s switch is kept for the next visit', async () => {
  const { screen, store } = await mount({ on: BOTH_ON });

  await toggle(screen, 'chords');
  await screen.unmount();

  const again = await renderApp({ connectAudio: setup().connectAudio, store });

  await openLane(again, 'chords');
  await expect.element(partSwitch(again, 'chords')).toHaveAttribute('aria-checked', 'false');
});
