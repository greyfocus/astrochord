import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { explainProgression, resolveChord } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import { PRESETS } from '$core/presets';
import { noteName } from '$core/theory';
import ProgressionCard from './ProgressionCard.svelte';
import { BACK_TO_START } from './explorer-copy';

const key = { tonic: noteName('C'), scale: 'major' } as const;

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

const ref = (degree: ChordRef['degree']): ChordRef => ({ degree, borrowed: false, seventh: false });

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
