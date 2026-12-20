import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import { expect, test, vi } from 'vitest';
import { palette } from '$core/harmony';
import type { Chord } from '$core/harmony';
import { noteName } from '$core/theory';
import ProgressionStrip from './ProgressionStrip.svelte';

const { diatonic, borrowed } = palette({ tonic: noteName('C'), scale: 'major' }, 'triad');

function at(chords: readonly Chord[], index: number): Chord {
  const found = chords[index];

  if (found === undefined) throw new RangeError(`No chord ${String(index)}`);

  return found;
}

const one = at(diatonic, 0);
const four = at(diatonic, 3);
const flatSix = at(borrowed, 2);

function props(
  overrides: Partial<ComponentProps<typeof ProgressionStrip>> = {},
): ComponentProps<typeof ProgressionStrip> {
  return {
    chords: [one, four],
    current: null,
    selected: null,
    full: false,
    onselect: vi.fn(),
    onremove: vi.fn(),
    onmove: vi.fn(),
    onclear: vi.fn(),
    ...overrides,
  };
}

test('shows the empty text and no Clear without chords', async () => {
  const screen = await render(ProgressionStrip, props({ chords: [] }));

  await expect.element(screen.getByRole('heading', { name: 'Your progression' })).toBeVisible();
  await expect.element(screen.getByText('Tap a chord to start.')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
});

test('shows a named chip per chord and marks the current one', async () => {
  const screen = await render(ProgressionStrip, props({ current: 1 }));

  await expect
    .element(screen.getByRole('button', { name: 'C · I, chord 1', exact: true }))
    .toBeVisible();
  await expect
    .element(screen.getByRole('button', { name: 'F · IV, chord 2', exact: true }))
    .toBeVisible();
  await expect.element(screen.getByRole('listitem').nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.element(screen.getByRole('listitem').nth(0)).not.toHaveAttribute('aria-current');
  await expect
    .element(
      screen.getByText(
        'Tap a chord in your progression to move or remove it, or to explore where it can go next.',
      ),
    )
    .toBeVisible();
});

test('marks a borrowed chip and every chip with its function', async () => {
  const screen = await render(ProgressionStrip, props({ chords: [one, flatSix] }));
  const chip = (name: string) => screen.getByRole('button', { name, exact: true });

  await expect.element(chip('A♭ · ♭VI, chord 2')).toHaveAttribute('data-borrowed');
  await expect.element(chip('A♭ · ♭VI, chord 2')).toHaveAttribute('data-function', 'subdominant');
  await expect.element(chip('C · I, chord 1')).not.toHaveAttribute('data-borrowed');
  await expect.element(chip('C · I, chord 1')).toHaveAttribute('data-function', 'tonic');
});

test('tapping a chip asks to select it and shows selection', async () => {
  const onselect = vi.fn();
  const screen = await render(ProgressionStrip, props({ onselect, selected: 0 }));

  await screen.getByRole('button', { name: 'F · IV, chord 2', exact: true }).click();

  expect(onselect).toHaveBeenCalledWith(1);
  await expect
    .element(screen.getByRole('button', { name: 'C · I, chord 1', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: 'F · IV, chord 2', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
});

test('without a selection there are no actions', async () => {
  const screen = await render(ProgressionStrip, props());

  await expect.element(screen.getByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: /^Move/ })).not.toBeInTheDocument();
});

test('a selection offers move earlier, move later and remove', async () => {
  const onremove = vi.fn();
  const onmove = vi.fn();
  const onclear = vi.fn();
  const screen = await render(
    ProgressionStrip,
    props({ selected: 0, chords: [one, four, flatSix], onremove, onmove, onclear }),
  );

  await expect.element(screen.getByRole('button', { name: 'Move C · I earlier' })).toBeDisabled();
  await screen.getByRole('button', { name: 'Move C · I later' }).click();
  await screen.getByRole('button', { name: 'Remove C · I, chord 1' }).click();
  await screen.getByRole('button', { name: 'Clear' }).click();

  expect(onmove).toHaveBeenCalledWith(0, 1);
  expect(onremove).toHaveBeenCalledWith(0);
  expect(onclear).toHaveBeenCalledOnce();
});

test('the last chord cannot move later, and moving earlier reports the indexes', async () => {
  const onmove = vi.fn();
  const screen = await render(ProgressionStrip, props({ selected: 1, onmove }));

  await expect.element(screen.getByRole('button', { name: 'Move F · IV later' })).toBeDisabled();
  await screen.getByRole('button', { name: 'Move F · IV earlier' }).click();

  expect(onmove).toHaveBeenCalledWith(1, 0);
});

test('says when the progression is full', async () => {
  const screen = await render(ProgressionStrip, props({ full: true }));

  await expect.element(screen.getByText('Eight chords is the most.')).toBeVisible();
});

const FUNCTION_COLOUR = 'rgb(1, 2, 3)';

function withFunctionColour(): void {
  document.documentElement.style.setProperty('--function', FUNCTION_COLOUR);
  document.documentElement.style.setProperty('--function-border', '4px');
  document.documentElement.style.setProperty('--control-border', '1px solid rgb(58, 65, 96)');
}

test('a chip has a thick left border in the --function colour, also when current or selected', async () => {
  withFunctionColour();

  const screen = await render(ProgressionStrip, props({ current: 0, selected: 0 }));
  const chip = screen.getByRole('button', { name: 'C · I, chord 1', exact: true }).element();

  expect(getComputedStyle(chip).borderLeftColor).toBe(FUNCTION_COLOUR);
  expect(getComputedStyle(chip).borderLeftWidth).toBe('4px');
});

test('a borrowed chip has a dashed border', async () => {
  withFunctionColour();

  const screen = await render(ProgressionStrip, props({ chords: [one, flatSix] }));
  const chip = screen.getByRole('button', { name: 'A♭ · ♭VI, chord 2', exact: true }).element();

  expect(getComputedStyle(chip).borderTopStyle).toBe('dashed');
});

test('tapping the selected chip again deselects it', async () => {
  const onselect = vi.fn();
  const screen = await render(ProgressionStrip, props({ onselect, selected: 1 }));

  await screen.getByRole('button', { name: 'F · IV, chord 2', exact: true }).click();

  expect(onselect).toHaveBeenCalledWith(null);
});
