import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { noteName, pitchClass } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import NoteList from './NoteList.svelte';
import { studioOf } from './views-fixtures';

const lines = (container: Element) => [...container.querySelectorAll('li')];

test('lists each chord with its notes, lowest first, voice-led', async () => {
  const studio = studioOf([1, 4, 5]);
  const screen = await render(NoteList, {
    sequence: studio.sequence,
    chords: studio.chords,
    meter: studio.settings.meter,
    current: null,
    part: 'chords',
  });

  expect(lines(screen.container).map((l) => l.textContent.trim())).toEqual([
    'C · I: C3 E3 G3',
    'F · IV: C3 F3 A3',
    'G · V: B2 D3 G3',
  ]);
  await expect.element(screen.getByText('Middle C is C3, as in Ableton Live.')).toBeVisible();
});

test('spells the notes of the key and marks the chord playing', async () => {
  const studio = studioOf([1], {}, { tonic: pitchClass(noteName('Bb')) });
  const screen = await render(NoteList, {
    sequence: studio.sequence,
    chords: studio.chords,
    meter: studio.settings.meter,
    current: 0,
    part: 'chords',
  });

  expect(lines(screen.container)[0]?.textContent.trim()).toBe('B♭ · I: B♭3 D4 F4');
  expect(lines(screen.container)[0]?.getAttribute('aria-current')).toBe('true');
});

test('lists the notes of its part alone', async () => {
  const studio = studioOf([1], { arp: { ...DEFAULT_PARTS.arp, on: true, octaves: 2 } });
  const screen = await render(NoteList, {
    sequence: studio.sequence,
    chords: studio.chords,
    meter: studio.settings.meter,
    current: null,
    part: 'arp',
  });

  expect(lines(screen.container)[0]?.textContent.trim()).toBe('C · I: C4 E4 G4 C5 E5 G5');
});

test('is headed "Notes to copy", or only named so when a row above already says it', async () => {
  const studio = studioOf([1]);
  const props = {
    sequence: studio.sequence,
    chords: studio.chords,
    meter: studio.settings.meter,
    current: null,
    part: 'chords' as const,
  };
  const screen = await render(NoteList, props);

  await expect.element(screen.getByRole('heading', { name: 'Notes to copy' })).toBeVisible();
  await screen.rerender({ ...props, titled: false });
  await expect.element(screen.getByRole('region', { name: 'Notes to copy' })).toBeVisible();
  expect(screen.getByRole('heading').elements()).toHaveLength(0);
});
