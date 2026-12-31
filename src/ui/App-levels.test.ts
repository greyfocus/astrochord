import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { TEST_SOUND } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { DEFAULT_PARTS } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import {
  BAR,
  INTO_BAR,
  chip,
  memoryStore,
  openSound,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

interface Saved {
  readonly arp?: boolean;
  readonly levels?: { readonly chords: number; readonly arp: number };
}

/** C and G, both parts in one sound. */
function record({ arp = true, levels = { chords: 100, arp: 100 } }: Saved = {}) {
  return {
    version: SAVE_VERSION,
    tonic: 0,
    progression: [1, 5].map((degree) => ({ degree, borrowed: false, seventh: false })),
    parts: {
      chords: { ...DEFAULT_PARTS.chords, sound: TEST_SOUND.id },
      arp: { ...DEFAULT_PARTS.arp, on: arp, sound: TEST_SOUND.id },
      levels,
    },
  };
}

async function mount(store: KeyValueStore) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen };
}

async function playBar(saved: Saved) {
  const { s, screen } = await mount(memoryStore(record(saved)));

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, START_DELAY + BAR - INTO_BAR);

  return { s, screen };
}

/** What the wide page draws, lights and lists a moment into the loop. */
async function seen(chordsLevel: number, arpLevel: number) {
  await page.viewport(1280, 800);

  const { s, screen } = await playBar({ levels: { chords: chordsLevel, arp: arpLevel } });
  const all = (selector: string) => [...screen.container.querySelectorAll(selector)];
  const lit = () => all('[data-lit]').map((key) => key.outerHTML);

  s.at(s.engine.played[0]?.time ?? 0);
  await vi.waitFor(() => {
    expect(lit().length).toBeGreaterThan(0);
  });

  const snapshot = {
    lanes: all(':is(rect, path)[data-part]').map((rect) => rect.outerHTML),
    lit: lit(),
    notes: all('.notes li').map((li) => li.textContent.trim()),
  };

  await screen.unmount();

  return snapshot;
}

test('a silent part is still drawn, lit and listed', async () => {
  const full = await seen(100, 100);

  expect(full.lanes.length).toBeGreaterThan(0);
  expect(full.notes.length).toBeGreaterThan(0);
  expect(await seen(100, 0)).toEqual(full);
  // Notes to copy lists the chords, so only here is the listed part the silent one.
  expect(await seen(0, 100)).toEqual(full);
});

/** The notes the chord part hands over in the first bar. */
async function chordNotes(saved: Saved) {
  const { s, screen } = await playBar(saved);
  const notes = s.engine.played
    .filter((n) => n.channel === 'chords')
    .map((n) => [n.pitch, n.time, n.duration, n.sound]);

  await screen.unmount();

  return notes;
}

test('with one sound for both parts, a silent arpeggio leaves every chord note playing', async () => {
  const alone = await chordNotes({ arp: false });

  expect(alone.length).toBeGreaterThan(0);
  expect(await chordNotes({ levels: { chords: 100, arp: 0 } })).toEqual(alone);
});

test('a tapped chord is heard with the chord part silent', async () => {
  const { s, screen } = await mount(memoryStore(record({ levels: { chords: 0, arp: 100 } })));

  await tapChord(screen, 'C · I');
  await vi.waitFor(() => {
    expect(s.engine.played.some((n) => n.channel === 'preview')).toBe(true);
  });
  expect(s.engine.gainOf('preview')).toBe(1);
});

test('the levels are kept for the next visit', async () => {
  const store = memoryStore(record());
  const first = await mount(store);
  const slider = () => page.getByRole('slider', { name: 'Level' });

  await openSound(first.screen, 'arp');
  await slider().fill('40');
  await first.screen.unmount();

  const again = await mount(store);

  await openSound(again.screen, 'arp');
  await expect.element(slider()).toHaveValue('40');
});
