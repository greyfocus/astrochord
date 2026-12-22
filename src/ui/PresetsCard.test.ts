import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { PRESETS } from '$core/presets';
import type { PresetStyle } from '$core/presets';
import { noteName, pitchClass } from '$core/theory';
import PresetsCard from './PresetsCard.svelte';

const C = pitchClass(noteName('C'));

function props(style: PresetStyle = 'pop') {
  return {
    tonic: C,
    scale: 'major' as const,
    style,
    current: null,
    onstyle: vi.fn(),
    onload: vi.fn(),
  };
}

test('starts with the hint and offers six styles, the given one chosen', async () => {
  const given = props('jazz');
  const screen = await render(PresetsCard, given);

  await expect
    .element(
      screen.getByText(
        'Loading a preset replaces your progression and sets its scale. The home note stays.',
      ),
    )
    .toBeVisible();

  for (const label of ['Pop', 'Rock', 'Jazz', 'Soul/R&B', 'Lo-fi', 'EDM'])
    await expect.element(screen.getByRole('button', { name: label, exact: true })).toBeVisible();

  await expect
    .element(screen.getByRole('button', { name: 'Jazz', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Rock', exact: true }).click();
  expect(given.onstyle).toHaveBeenCalledWith('rock');
});

test('a row is one button: name, chords in the current key and note', async () => {
  const given = props();
  const screen = await render(PresetsCard, given);
  const axis = PRESETS.find((preset) => preset.id === 'axis');
  const row = screen.getByRole('button', { name: /^Axis/ });
  const lines = [...row.element().querySelectorAll('span')].map((span) => span.textContent);

  expect(lines).toEqual(['Axis', 'C · G · Am · F', axis?.note]);
  await row.click();
  expect(given.onload).toHaveBeenCalledWith(axis);
});

test('a preset in another scale says which', async () => {
  const screen = await render(PresetsCard, props('rock'));

  await expect.element(screen.getByText('Cm · A♭ · B♭ · Cm · Natural minor')).toBeVisible();
});

test('a preset in the current scale does not', async () => {
  const screen = await render(PresetsCard, { ...props('rock'), scale: 'minor' as const });

  await expect.element(screen.getByText('Cm · A♭ · B♭ · Cm', { exact: true })).toBeVisible();
});

test('a Dorian preset in C major shows its scale tag', async () => {
  const screen = await render(PresetsCard, props('lofi'));

  await expect.element(screen.getByText('Cm7 · Dm7 · Dorian')).toBeVisible();
});

test('the row the progression now is shows as pressed, and only that one', async () => {
  const current = PRESETS.find((preset) => preset.id === 'axis') ?? null;
  const screen = await render(PresetsCard, { ...props(), current });

  await expect
    .element(screen.getByRole('button', { name: /^Axis/ }))
    .toHaveAttribute('aria-pressed', 'true');

  const pressed = screen.container.querySelectorAll('li [aria-pressed="true"]');

  expect(pressed).toHaveLength(1);
});
