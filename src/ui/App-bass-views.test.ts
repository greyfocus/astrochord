import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { START_DELAY } from '$playback/player';
import { displayName } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import {
  closeDetail,
  BAR,
  INTO_BAR,
  chip,
  openLane,
  tapChord,
  presetsUnstyled,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import {
  BASS_ON,
  C0,
  C1,
  LONG,
  OCTAVE,
  PHONE,
  SLACK,
  WIDE,
  WIDENED,
  bassLane,
  chordsLane,
  element,
  firstKey,
  inView,
  keyboard,
  mount,
  placeOf,
  scrollTo,
  scrollToEnd,
  starts,
} from './bass-views-fixtures';
import { studioOf } from './views-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

describe.each([
  ['a phone', PHONE],
  ['a narrow wide window', WIDE],
])('the keyboard on %s', (_, size) => {
  test('when it appears it starts at the chord part’s lowest note', async () => {
    const { screen } = await mount(size, { parts: { bass: BASS_ON } });

    await starts(screen, 'chords');
    expect(firstKey(screen)).toBeLessThanOrEqual(C1);
  });

  test('with a long row, the chord part’s lowest key is at the left edge', async () => {
    const { screen } = await mount(size, { ...LONG, parts: { ...LONG.parts, bass: BASS_ON } });

    await starts(screen, 'chords');

    const { fromLeft, white } = placeOf(screen, 'chords');

    expect(fromLeft).toBeLessThan(white);
    expect(keyboard(screen).scrollLeft).toBeGreaterThan(0);
  });

  test('switching a part on or off brings it back to the lowest note', async () => {
    const { screen } = await mount(size, LONG);

    scrollToEnd(screen);
    await bassLane(screen).click();
    await starts(screen, 'chords');
    expect([C0, C1]).toContain(firstKey(screen));

    scrollToEnd(screen);
    await bassLane(screen).click();
    await starts(screen, 'chords');
  });

  test('switching the bass on keeps it at the chord part’s lowest note', async () => {
    const { screen } = await mount(size, {});

    await bassLane(screen).click();
    await starts(screen, 'chords');
    expect([C0, C1]).toContain(firstKey(screen));
  });

  test('with the chord part off it starts at the bass’s lowest note', async () => {
    const parts = { ...WIDENED, bass: BASS_ON };
    const { screen } = await mount(size, { parts: { ...parts, chords: { on: false } } });

    await starts(screen, 'bass');
    scrollToEnd(screen);
    await chordsLane(screen).click();
    await starts(screen, 'chords');
    await chordsLane(screen).click();
    await starts(screen, 'bass');
  });

  test('after a scroll it stays, as a bar passes and chords are added', async () => {
    const parts = { ...WIDENED, bass: BASS_ON };
    const { s, screen } = await mount(size, { degrees: [1, 5], parts });

    await chip(screen, 'Play').click();
    await expect.element(chip(screen, 'Stop')).toBeVisible();
    scrollTo(screen, 3);

    const before = inView(screen);

    s.tickThrough(0, START_DELAY + BAR + INTO_BAR);
    await tapChord(screen, 'C · I');
    await expect.element(screen.getByText(/^Bar 2 of 3 ·/).first()).toBeInTheDocument();
    expect(inView(screen)).toBe(before);
  });

  test('after a scroll it keeps its keys when a lower octave comes', async () => {
    const { screen } = await mount(size, { parts: { ...WIDENED, bass: BASS_ON } });

    expect(firstKey(screen)).toBe(C1);
    scrollTo(screen, 3);

    const before = inView(screen);

    await tapChord(screen, 'F · IV');
    await expect.poll(() => firstKey(screen)).toBe(C1 - OCTAVE);
    expect(inView(screen)).toBe(before);
  });

  test('the first chord added to an empty page counts as appearing', async () => {
    // Spread puts the chord's root below C3, where the empty keyboard starts.
    const parts = { chords: { voicing: 'spread' }, ...WIDENED, bass: BASS_ON } as const;
    const { screen } = await mount(size, { degrees: [], parts });

    await tapChord(screen, 'C · I');
    await starts(screen, 'chords');
  });
});

/** Two chords, of which the second takes the keyboard an octave lower. */
const TWO = { degrees: [1, 4], parts: { ...WIDENED, bass: BASS_ON } } as const;

async function removeF(screen: Screen): Promise<void> {
  await chip(screen, 'F · IV, chord 2').click();
  await screen.getByRole('button', { name: 'Remove F · IV, chord 2' }).click();
}

test('wide: after a scroll it keeps its keys when the lowest octave goes', async () => {
  const { screen } = await mount(WIDE, TWO);

  scrollTo(screen, 10);

  const before = inView(screen);

  await removeF(screen);
  await expect.poll(() => firstKey(screen)).toBe(C1);
  expect(inView(screen)).toBe(before);
});

test('wide: scrolled to the end when the lowest octave goes, it stands at the new end', async () => {
  const { screen } = await mount(WIDE, TWO);

  scrollToEnd(screen);
  await removeF(screen);
  await expect.poll(() => firstKey(screen)).toBe(C1);

  const frame = keyboard(screen);

  expect(frame.scrollWidth - frame.clientWidth - frame.scrollLeft).toBeLessThanOrEqual(SLACK);
  expect(frame.scrollLeft).toBeGreaterThan(0);
});

test('wide: a change of a part’s setting is not taken for a switch', async () => {
  const { screen } = await mount(WIDE, { parts: { ...WIDENED, bass: BASS_ON } });

  await openLane(screen, 'bass');
  scrollTo(screen, 3);

  const before = inView(screen);

  await chip(screen, 'Octaves').click();
  await expect.element(chip(screen, 'Octaves')).toHaveAttribute('aria-pressed', 'true');
  expect(inView(screen)).toBe(before);
});

/** The lines of the first chord in Notes to copy. */
const notes = (screen: Screen) =>
  [...element(screen, 'section.notes li').children].map((line) => line.textContent.trim());

test('wide: Notes to copy has a Bass line while the bass is on', async () => {
  const { screen } = await mount(WIDE, { parts: { arp: { on: true }, bass: BASS_ON } });

  expect(notes(screen)).toEqual(['C · I: C3 E3 G3', 'Bass: C1']);
  await chordsLane(screen).click();
  // The arpeggio stays out while the bass is on.
  await expect.poll(() => notes(screen)).toEqual(['C · I', 'Bass: C1']);
  await bassLane(screen).click();
  await expect.poll(() => notes(screen)).toEqual(['C · I: C4 E4 G4']);
  await chordsLane(screen).click();
  await expect.poll(() => notes(screen)).toEqual(['C · I: C3 E3 G3']);
});

test('wide: Notes to copy lists a walk as the bass plays it', async () => {
  const walking = { ...DEFAULT_PARTS.bass, on: true, pattern: 'walking' } as const;
  const degrees = [1, 4] as const;
  const { screen } = await mount(WIDE, { degrees, parts: { bass: walking } });
  const { sequence } = studioOf(degrees, { bass: walking });
  const played = sequence.events.filter((e) => e.part === 'bass').sort((a, b) => a.start - b.start);
  const listed = [...element(screen, 'section.notes ol').querySelectorAll('li > div')]
    .map((line) => line.textContent.trim())
    .filter((line) => line.startsWith('Bass: '))
    .flatMap((line) => line.replace('Bass: ', '').split(' '));

  // A walk already rising without repeats would read the same listed either way.
  expect(played.some((e, i) => e.pitch <= (played[i - 1]?.pitch ?? 0))).toBe(true);
  expect(listed).toEqual(played.map((e) => displayName(e.name)));
});

/** One chord, which the preset Fifties takes an octave lower. */
const ONE = { degrees: [1], parts: { ...WIDENED, bass: BASS_ON } } as const;

/** Loads the preset and closes its sheet, so that Undo is beside the keyboard. */
async function loadFifties(screen: Screen): Promise<void> {
  await chip(screen, 'Presets').click();
  // The parts stay as they were.
  await presetsUnstyled(screen);
  await screen.getByRole('button', { name: /^Fifties/ }).click();
  await closeDetail(screen);
  await expect.poll(() => firstKey(screen)).toBe(C1 - OCTAVE);
  await starts(screen, 'chords');
}

const undo = (screen: Screen) => chip(screen, 'Undo').click();

test('a phone: after a scroll it keeps its keys when the lowest octave goes', async () => {
  const { screen } = await mount(PHONE, ONE);

  await loadFifties(screen);
  scrollTo(screen, 10);

  const before = inView(screen);

  await undo(screen);
  await expect.poll(() => firstKey(screen)).toBe(C1);
  expect(inView(screen)).toBe(before);
});

test('a phone: scrolled to the end when the lowest octave goes, it stands at the new end', async () => {
  const { screen } = await mount(PHONE, ONE);

  await loadFifties(screen);
  scrollToEnd(screen);
  await undo(screen);
  await expect.poll(() => firstKey(screen)).toBe(C1);

  const frame = keyboard(screen);

  expect(frame.scrollWidth - frame.clientWidth - frame.scrollLeft).toBeLessThanOrEqual(SLACK);
  expect(frame.scrollLeft).toBeGreaterThan(0);
});

test('a phone: closing a sheet counts as appearing, and leaves the page where it was', async () => {
  const PAGE_SCROLL = 60;
  const { screen } = await mount(PHONE, { ...LONG, parts: { ...LONG.parts, bass: BASS_ON } });

  await starts(screen, 'chords');
  scrollToEnd(screen);
  window.scrollTo(0, PAGE_SCROLL);
  expect(window.scrollY).toBe(PAGE_SCROLL);
  // By script, which does not scroll to it as a click here would.
  screen.container.querySelector<HTMLElement>('.tile')?.click();
  await closeDetail(screen);
  await starts(screen, 'chords');
  expect(window.scrollY).toBe(PAGE_SCROLL);
});
