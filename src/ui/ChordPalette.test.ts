import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import { expect, test, vi } from 'vitest';
import { palette } from '$core/harmony';
import type { Key } from '$core/harmony';
import type { ChordKind } from '$core/theory';
import { noteName } from '$core/theory';
import ChordPalette from './ChordPalette.svelte';

function props(
  overrides: { key?: Partial<Key>; kind?: ChordKind } & Partial<
    ComponentProps<typeof ChordPalette>
  > = {},
): ComponentProps<typeof ChordPalette> {
  const { key, kind = 'triad', ...rest } = overrides;
  const full: Key = { tonic: noteName('C'), scale: 'major', ...key };
  const { diatonic, borrowed } = palette(full, kind);

  return {
    diatonic,
    borrowed,
    scale: full.scale,
    chordKind: kind,
    disabled: false,
    onpick: vi.fn(),
    onkind: vi.fn(),
    ...rest,
  };
}

const KEY: Key = { tonic: noteName('C'), scale: 'major' };
const button = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
  screen.getByRole('button', { name, exact: true });

test('shows the diatonic row, the hints and the instruction', async () => {
  const screen = await render(ChordPalette, props());

  for (const label of [
    'C · I',
    'Dm · ii',
    'Em · iii',
    'F · IV',
    'G · V',
    'Am · vi',
    'Bdim · vii°',
  ]) {
    await expect.element(button(screen, label)).toBeVisible();
  }

  await expect
    .element(
      screen.getByText(
        "Roman numerals count the chord's step in the key: I is home; capitals are major, small letters minor, ° diminished, ø half-diminished; ♭ or ♯ means a half step lower or higher than in the major scale.",
      ),
    )
    .toBeVisible();
  await expect
    .element(screen.getByText('Tap a chord to hear it and add it to your progression.'))
    .toBeVisible();
});

test('shows the borrowed row with its heading and hint', async () => {
  const screen = await render(ChordPalette, props());

  await expect.element(screen.getByRole('heading', { name: 'Borrowed chords' })).toBeVisible();

  for (const label of ['E♭ · ♭III', 'Fm · iv', 'A♭ · ♭VI', 'B♭ · ♭VII']) {
    await expect.element(button(screen, label)).toHaveAttribute('data-borrowed');
  }

  await expect.element(button(screen, 'C · I')).not.toHaveAttribute('data-borrowed');
  await expect
    .element(
      screen.getByText(
        'Borrowed: taken from the parallel minor key, the minor key on the same home note, for a change of colour.',
      ),
    )
    .toBeVisible();
});

test('names the parallel major for a minor-tonic scale', async () => {
  const screen = await render(ChordPalette, props({ key: { scale: 'dorian' } }));

  await expect
    .element(screen.getByText(/parallel major key, the major key on the same home note/))
    .toBeVisible();
});

test('relabels the rows as sevenths and marks the kind pressed', async () => {
  const screen = await render(ChordPalette, props({ kind: 'seventh' }));

  await expect.element(button(screen, 'Cmaj7 · Imaj7')).toBeVisible();
  await expect.element(button(screen, 'Bm7♭5 · viiø7')).toBeVisible();
  await expect.element(button(screen, 'Sevenths')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(button(screen, 'Triads')).toHaveAttribute('aria-pressed', 'false');
  await expect.element(screen.getByRole('group', { name: 'Chords' })).toBeVisible();
  await expect
    .element(
      screen.getByText(
        'Triads are three-note chords; seventh chords add a fourth note for a richer, jazzier sound.',
      ),
    )
    .toBeVisible();
});

test('reports the chosen kind', async () => {
  const onkind = vi.fn();
  const screen = await render(ChordPalette, props({ onkind }));

  await button(screen, 'Sevenths').click();

  expect(onkind).toHaveBeenCalledWith('seventh');
});

test('marks each button with its harmonic function', async () => {
  const screen = await render(ChordPalette, props());

  await expect.element(button(screen, 'C · I')).toHaveAttribute('data-function', 'tonic');
  await expect.element(button(screen, 'Dm · ii')).toHaveAttribute('data-function', 'subdominant');
  await expect.element(button(screen, 'G · V')).toHaveAttribute('data-function', 'dominant');
  await expect.element(button(screen, 'A♭ · ♭VI')).toHaveAttribute('data-function', 'subdominant');
});

test('calls back with the tapped chord, borrowed or not', async () => {
  const onpick = vi.fn();
  const { diatonic, borrowed } = palette(KEY, 'triad');
  const screen = await render(ChordPalette, props({ onpick }));

  await button(screen, 'Am · vi').click();
  await button(screen, 'Fm · iv').click();

  expect(onpick).toHaveBeenNthCalledWith(1, diatonic[5]);
  expect(onpick).toHaveBeenNthCalledWith(2, borrowed[1]);
});

test('disables every chord button but not the kind toggle', async () => {
  const screen = await render(ChordPalette, props({ disabled: true }));

  await expect.element(button(screen, 'C · I')).toBeDisabled();
  await expect.element(button(screen, 'Fm · iv')).toBeDisabled();
  await expect.element(button(screen, 'Sevenths')).toBeEnabled();
});

const FUNCTION_COLOUR = 'rgb(1, 2, 3)';

function withFunctionColour(): void {
  document.documentElement.style.setProperty('--function', FUNCTION_COLOUR);
  document.documentElement.style.setProperty('--function-border', '4px');
  document.documentElement.style.setProperty('--control-border', '1px solid rgb(58, 65, 96)');
}

test('a palette button has a thick left border in the --function colour', async () => {
  withFunctionColour();

  const screen = await render(ChordPalette, props());
  const one = button(screen, 'C · I').element();

  expect(getComputedStyle(one).borderLeftColor).toBe(FUNCTION_COLOUR);
  expect(getComputedStyle(one).borderLeftWidth).toBe('4px');
  expect(getComputedStyle(one).borderTopStyle).toBe('solid');
});

test('a borrowed palette button has a dashed border', async () => {
  withFunctionColour();

  const screen = await render(ChordPalette, props());
  const flatSix = button(screen, 'A♭ · ♭VI').element();

  expect(getComputedStyle(flatSix).borderTopStyle).toBe('dashed');
  expect(getComputedStyle(flatSix).borderLeftColor).toBe(FUNCTION_COLOUR);
});
