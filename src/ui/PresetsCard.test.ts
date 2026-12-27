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
    styled: false,
    onstyled: vi.fn(),
    onidea: vi.fn(),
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

const STYLE_HINT = 'Also sets the tempo, time signature, rhythms and sounds to suit the style.';

test('the switch says what else a preset sets, only while it is on', async () => {
  const off = props();
  const screen = await render(PresetsCard, off);
  const toggle = screen.getByRole('switch', { name: 'Play it in its style' });

  await expect.element(toggle).toHaveAttribute('aria-checked', 'false');
  await expect.element(screen.getByText(STYLE_HINT)).not.toBeInTheDocument();
  await toggle.click();
  expect(off.onstyled).toHaveBeenCalledOnce();
  await screen.rerender({ styled: true });
  await expect.element(toggle).toHaveAttribute('aria-checked', 'true');
  await expect.element(screen.getByText(STYLE_HINT)).toBeVisible();
});

test('hint, switch, its hint, the styles, the style button and the presets, in order', async () => {
  const screen = await render(PresetsCard, { ...props(), styled: true });
  const order = [
    screen.getByText(/^Loading a preset/),
    screen.getByRole('switch'),
    screen.getByText(STYLE_HINT),
    screen.getByRole('group', { name: 'Style' }),
    screen.getByRole('button', { name: 'New Pop idea' }),
    screen.getByRole('list'),
  ].map((each) => each.element());

  order.slice(1).forEach((element, index) => {
    expect(order[index]?.compareDocumentPosition(element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

test.each([
  ['pop', 'New Pop idea'],
  ['rock', 'New Rock idea'],
  ['jazz', 'New Jazz idea'],
  ['soul', 'New Soul/R&B idea'],
  ['lofi', 'New Lo-fi idea'],
  ['edm', 'New EDM idea'],
] as const)('for %s the button reads %s', async (style, label) => {
  const given = props(style);
  const screen = await render(PresetsCard, given);

  await screen.getByRole('button', { name: label }).click();
  expect(given.onidea).toHaveBeenCalledOnce();
});
