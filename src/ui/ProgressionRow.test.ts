import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import { expect, test, vi } from 'vitest';
import { palette } from '$core/harmony';
import type { Chord } from '$core/harmony';
import { noteName } from '$core/theory';
import ProgressionRow from './ProgressionRow.svelte';

const { diatonic, borrowed } = palette({ tonic: noteName('C'), scale: 'major' }, 'triad');

function at(chords: readonly Chord[], index: number): Chord {
  const found = chords[index];

  if (found === undefined) throw new RangeError(`No chord ${String(index)}`);

  return found;
}

const one = at(diatonic, 0);
const four = at(diatonic, 3);
const flatSix = at(borrowed, 2);
/** C, Am, F and G. */
const loop = [one, at(diatonic, 5), four, at(diatonic, 4)];

function props(
  overrides: Partial<ComponentProps<typeof ProgressionRow>> = {},
): ComponentProps<typeof ProgressionRow> {
  return {
    chords: loop,
    current: null,
    selected: null,
    full: false,
    inert: false,
    explaining: false,
    choosingPreset: false,
    onpreset: vi.fn(),
    onidea: vi.fn(),
    onopen: vi.fn(),
    onexplain: vi.fn(),
    onplus: vi.fn(),
    ...overrides,
  };
}

const tile = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
  screen.getByRole('button', { name, exact: true });

test('shows a named tile per chord with its function, and the + button', async () => {
  const onplus = vi.fn();
  const screen = await render(ProgressionRow, props({ onplus }));
  const items = screen.getByRole('listitem').elements();

  expect(items.map((item) => item.textContent.trim())).toEqual([
    'C · I',
    'Am · vi',
    'F · IV',
    'G · V',
  ]);
  await expect.element(tile(screen, 'C · I, chord 1')).toHaveAttribute('data-function', 'tonic');
  await expect.element(tile(screen, 'G · V, chord 4')).toHaveAttribute('data-function', 'dominant');
  await tile(screen, 'Add a chord').click();
  expect(onplus).toHaveBeenCalledOnce();
});

test('a full progression has no + button', async () => {
  const screen = await render(ProgressionRow, props({ full: true }));

  await expect.element(tile(screen, 'Add a chord')).not.toBeInTheDocument();
});

test('tapping a tile asks for its card, with the tile as the opener', async () => {
  const onopen = vi.fn();
  const screen = await render(ProgressionRow, props({ onopen }));

  await tile(screen, 'Am · vi, chord 2').click();
  expect(onopen).toHaveBeenCalledWith(1, tile(screen, 'Am · vi, chord 2').element());
});

test('the tile of the open card says it is expanded, the playing one that it is current', async () => {
  const screen = await render(ProgressionRow, props({ selected: 0, current: 1 }));

  await expect.element(tile(screen, 'C · I, chord 1')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(tile(screen, 'Am · vi, chord 2')).toHaveAttribute('aria-expanded', 'false');
  await expect.element(screen.getByRole('listitem').nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.element(screen.getByRole('listitem').nth(0)).not.toHaveAttribute('aria-current');
});

test('with no chords it offers a new idea and a preset, in place of the tiles', async () => {
  const onpreset = vi.fn();
  const onidea = vi.fn();
  const screen = await render(ProgressionRow, props({ chords: [], onpreset, onidea }));
  const preset = tile(screen, 'Try a preset');

  await expect.element(screen.getByRole('heading', { name: 'Your progression' })).toBeVisible();
  await expect.element(screen.getByText('Start here')).toBeVisible();
  await expect.element(tile(screen, 'Add a chord')).not.toBeInTheDocument();
  await expect.element(preset).toHaveAttribute('aria-expanded', 'false');
  await preset.click();
  expect(onpreset).toHaveBeenCalledWith(preset.element());
  await tile(screen, 'New idea').click();
  expect(onidea).toHaveBeenCalledOnce();
  await screen.rerender(props({ chords: [], choosingPreset: true }));
  await expect.element(preset).toHaveAttribute('aria-expanded', 'true');
});

test('the Explain button says whether its card is open', async () => {
  const onexplain = vi.fn();
  const screen = await render(ProgressionRow, props({ onexplain }));
  const button = tile(screen, 'Explain the progression');

  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  expect(onexplain).toHaveBeenCalledWith(button.element());
  await screen.rerender(props({ explaining: true }));
  await expect.element(button).toHaveAttribute('aria-expanded', 'true');
});

const FUNCTION_COLOUR = 'rgb(1, 2, 3)';

function withFunctionColour(): void {
  document.documentElement.style.setProperty('--function', FUNCTION_COLOUR);
  document.documentElement.style.setProperty('--function-border', '4px');
  document.documentElement.style.setProperty('--control-border', '1px solid rgb(58, 65, 96)');
}

test('a tile has a thick left border in the --function colour, also when current or open', async () => {
  withFunctionColour();

  const screen = await render(ProgressionRow, props({ current: 0, selected: 0 }));
  const style = getComputedStyle(tile(screen, 'C · I, chord 1').element());

  expect(style.borderLeftColor).toBe(FUNCTION_COLOUR);
  expect(style.borderLeftWidth).toBe('4px');
});

test('a borrowed tile has a dashed border', async () => {
  withFunctionColour();

  const screen = await render(ProgressionRow, props({ chords: [one, flatSix] }));
  const borrowedTile = tile(screen, 'A♭ · ♭VI, chord 2');

  await expect.element(borrowedTile).toHaveAttribute('data-borrowed');
  await expect.element(borrowedTile).toHaveAttribute('data-function', 'subdominant');
  await expect.element(tile(screen, 'C · I, chord 1')).not.toHaveAttribute('data-borrowed');
  expect(getComputedStyle(borrowedTile.element()).borderTopStyle).toBe('dashed');
});
