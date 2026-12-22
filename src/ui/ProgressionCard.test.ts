import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { explainProgression, resolveChord } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import { PRESETS } from '$core/presets';
import { noteName } from '$core/theory';
import ProgressionCard from './ProgressionCard.svelte';
import { BACK_TO_START } from './explorer-copy';

const key = { tonic: noteName('C'), scale: 'major' } as const;

const text = (locator: { element(): Element }) =>
  locator.element().textContent.replace(/\s+/g, ' ');

function props(refs: readonly ChordRef[], preset = PRESETS[0] ?? null) {
  const chords = refs.map((ref) => resolveChord(key, ref));

  return {
    key,
    chords,
    explanation: explainProgression(key, chords),
    preset: refs.length > 0 ? preset : null,
    onclear: vi.fn(),
  };
}

const ref = (degree: ChordRef['degree'], seventh = false): ChordRef => ({
  degree,
  borrowed: false,
  seventh,
});

test('with no chords it says what it is for and has no Clear', async () => {
  const screen = await render(ProgressionCard, props([]));

  await expect.element(screen.getByText('Add chords to see why they work together.')).toBeVisible();
  expect(screen.getByRole('button').elements()).toHaveLength(0);
});

test('with chords it explains them one by one and offers Clear', async () => {
  const given = props([ref(1), ref(6), ref(4), ref(5)], null);
  const screen = await render(ProgressionCard, given);

  expect(screen.getByRole('listitem').elements()).toHaveLength(4);
  await expect.element(screen.getByText(BACK_TO_START)).toBeVisible();
  await screen.getByRole('button', { name: 'Clear' }).click();
  expect(given.onclear).toHaveBeenCalledOnce();
});

test('a preset heads the explanation', async () => {
  const axis = PRESETS.find((p) => p.name === 'Axis');

  if (axis === undefined) throw new Error('no Axis preset');

  const screen = await render(ProgressionCard, props(axis.chords, axis));

  await expect.element(screen.getByText(`Pop · Axis: ${axis.note}`)).toBeVisible();
});

test('explains C, Am, F, G chord by chord, with the way back after the list', async () => {
  const screen = await render(ProgressionCard, props([ref(1), ref(6), ref(4), ref(5)], null));
  const second = screen.getByRole('listitem').nth(1);

  expect(text(second)).toContain('Am · vi');
  expect(text(second)).toContain('Tonic: home, stable and resolved.');
  expect(second.element().querySelector('.group')?.textContent).toBe('Smooth');
  expect(second.element().querySelector('.hint')?.textContent).toBe(
    'Little movement: C and E stay; G moves to A.',
  );

  const fourth = screen.getByRole('listitem').nth(3);

  expect(text(fourth)).toContain('The root moves a step, from F to G.');
  expect(text(fourth)).not.toContain('Strong');
  expect(text(fourth)).not.toContain('Smooth');
  expect(text(fourth)).not.toContain('Twist');

  const back = [...screen.container.querySelectorAll('p')].find(
    (p) => p.textContent === BACK_TO_START,
  );

  expect(back?.closest('li')).toBeNull();
  expect(back?.nextElementSibling?.textContent).toBe('Strong');
  expect(back?.nextElementSibling?.nextElementSibling?.textContent).toContain(
    'Perfect cadence: the strongest way home.',
  );
});

test('no preset line without a preset', async () => {
  const screen = await render(ProgressionCard, props([ref(1), ref(4)], null));

  expect(screen.getByText(/^Pop · /).elements()).toHaveLength(0);
});

test('one chord has one item and no way back', async () => {
  const screen = await render(ProgressionCard, props([ref(1)], null));

  expect(screen.getByRole('listitem').elements()).toHaveLength(1);
  expect(screen.getByText(BACK_TO_START).elements()).toHaveLength(0);
});

test('names the notes that stay and arrive with sevenths', async () => {
  const screen = await render(ProgressionCard, props([ref(1), ref(6, true)], null));

  expect(text(screen.getByRole('listitem').nth(1))).toContain('C, E and G stay; A is added.');
  expect(text(screen.getByText(/A drops out\./))).toContain('C, E and G stay; A drops out.');
});
