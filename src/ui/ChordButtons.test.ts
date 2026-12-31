import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import type { Degree } from '$core/theory';
import { MAX_CHORDS } from '$state/progression';
import ChordButtons from './ChordButtons.svelte';
import { controls, stopped, sorted } from './conductor-fixtures';
import { settle } from './app-fixtures';
import { Reveal } from './reveal.svelte.js';

const FULL: readonly Degree[] = Array.from({ length: MAX_CHORDS }, () => 1);

async function mount(degrees: readonly Degree[] = [1, 5], wide = false) {
  const rig = stopped(degrees);
  const reveal = new Reveal();
  const { actions } = controls(rig.link, rig.studio, rig.conductor, reveal);
  const screen = await render(ChordButtons, {
    studio: rig.studio,
    actions,
    reveal,
    wide,
  });
  const button = (name: string) => screen.getByRole('button', { name, exact: true });

  return { ...rig, reveal, screen, button };
}

const UNDO = 'Undo: bring back what was replaced or cleared';

test('the heading names the key, with a legend that explains each function', async () => {
  const { screen, button } = await mount();
  const hint = screen.getByText('Tonic: home, stable and resolved.');

  await expect.element(screen.getByRole('heading', { name: 'Chords in C major' })).toBeVisible();

  for (const name of ['Tonic', 'Subdominant', 'Dominant'])
    await expect.element(button(name)).toHaveAttribute('aria-expanded', 'false');

  await expect.element(hint).not.toBeInTheDocument();
  await button('Tonic').click();
  await expect.element(button('Tonic')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(hint).toBeVisible();
  await button('Dominant').click();
  await expect.element(hint).not.toBeInTheDocument();
  await expect
    .element(screen.getByText('Dominant: tension that wants to resolve home.'))
    .toBeVisible();
  await button('Dominant').click();
  expect(screen.getByText(/^Dominant:/).elements()).toHaveLength(0);
});

test('About these chords shows the five hints', async () => {
  const { screen, button } = await mount();
  const hints = [
    'Triads are three-note chords; seventh chords add a fourth note for a richer, jazzier sound.',
    /^Roman numerals count the chord's step in the key/,
    'New idea: chords with a tempo, rhythms and sounds to match.',
    'Roll chords: four chords that lead into each other and back home, at random. ' +
      'The rest stays as it is.',
    'Clear all: an empty loop with only the chords on, as on your first visit. ' +
      'Your saved loops stay.',
  ];

  for (const hint of hints) expect(screen.getByText(hint).elements()).toHaveLength(0);

  await button('About these chords').click();
  await expect.element(button('About these chords')).toHaveAttribute('aria-expanded', 'true');

  for (const hint of hints) await expect.element(screen.getByText(hint)).toBeVisible();
});

test('compact: the borrowed chords wait behind a row, with their hint', async () => {
  const { screen, button } = await mount();
  const hint = screen.getByText(
    'Borrowed: taken from the parallel minor key, the minor key on the same home note, for a change of colour.',
  );

  await expect.element(button('Borrowed')).toHaveAttribute('aria-expanded', 'false');
  await expect.element(hint).not.toBeInTheDocument();
  await button('Borrowed').click();
  await expect.element(button('Fm · iv')).toHaveAttribute('data-borrowed');
  await expect.element(hint).toBeVisible();
});

test('wide: the borrowed chords show under the parallel key', async () => {
  const { screen, button } = await mount([1, 5], true);

  await expect
    .element(screen.getByRole('heading', { name: 'Borrowed from C minor' }))
    .toBeVisible();
  await expect.element(button('Fm · iv')).toBeVisible();
  await expect.element(screen.getByText(/^Borrowed: taken from/)).toBeVisible();
});

test('a tap adds the chord', async () => {
  const { studio, screen, button } = await mount();

  await expect.element(screen.getByText('Tap to hear it and add it to the end.')).toBeVisible();
  await button('F · IV').click();
  expect(studio.chords).toHaveLength(3);
});

test('a full progression plays the chord as How it is built voices it, and adds nothing', async () => {
  const { s, studio, screen, button } = await mount(FULL);
  const am = studio.palette.diatonic.find((chord) => chord.ref.degree === 6);

  if (am === undefined) throw new Error('no chord');

  await expect.element(screen.getByText('Full: remove a chord to add more.')).toBeVisible();
  await button('Am · vi').click();
  await settle();
  expect(studio.chords).toHaveLength(FULL.length);
  expect(sorted(s.engine.played)).toEqual(sorted(studio.tapVoicing(am)));
});

test('compact: New idea, Presets, Roll chords, Clear all and Undo above the chord buttons', async () => {
  const { studio, reveal, button } = await mount();
  const focused = vi.spyOn(reveal, 'focusProgression');

  await expect.element(button(UNDO)).toBeDisabled();

  const chord = button('C · I').element();

  expect(button('New idea').element().compareDocumentPosition(chord)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  await button('Presets').click();
  expect(reveal.detail).toEqual({ kind: 'presets' });
  await expect.element(button('Presets')).toHaveAttribute('aria-expanded', 'true');
  await button('Roll chords').click();
  expect(studio.chords).toHaveLength(4);
  await button(UNDO).click();
  expect(studio.chords).toHaveLength(2);
  await expect.element(button(UNDO)).toBeDisabled();
  expect(focused).toHaveBeenCalledOnce();
});

test('wide: Undo is in the top bar, not here', async () => {
  const { screen, button } = await mount([1, 5], true);

  await expect.element(button('Presets')).toBeVisible();
  await expect.element(button('Roll chords')).toBeVisible();
  expect(screen.getByRole('button', { name: UNDO }).elements()).toHaveLength(0);
});
