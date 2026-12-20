import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { expect, test, vi } from 'vitest';
import SeedField from './SeedField.svelte';
import { SEED_ERROR, SEED_HINT } from './part-copy';

async function setup(seed = 1) {
  const onchange = vi.fn();
  const screen = await render(SeedField, { seed, onchange });
  const box = screen.getByRole('textbox', { name: 'Seed' });

  return { screen, onchange, box };
}

test('shows the seed with its hint, for a numeric keyboard', async () => {
  const { screen, box } = await setup(5);

  await expect.element(box).toHaveValue('5');
  await expect.element(box).toHaveAttribute('inputmode', 'numeric');
  await expect.element(screen.getByText(SEED_HINT)).toBeVisible();
  await expect.element(box).not.toHaveAttribute('aria-invalid');
});

test('typing a number reports the last valid seed', async () => {
  const { screen, onchange, box } = await setup();

  await box.fill('');
  await box.fill('42');
  expect(onchange).toHaveBeenLastCalledWith(42);
  await expect.element(screen.getByText(SEED_ERROR)).not.toBeInTheDocument();
  await expect.element(box).not.toHaveAttribute('aria-invalid');
});

test('leading zeros count and stay as typed', async () => {
  const { screen, onchange, box } = await setup();

  await box.fill('007');
  expect(onchange).toHaveBeenLastCalledWith(7);
  await screen.rerender({ seed: 7, onchange });
  await expect.element(box).toHaveValue('007');
});

test.each(['4294967296', '99999999999999999999', '-1', '1.5', '1e3', ' 7', ''])(
  'rejects %j and keeps the seed',
  async (text) => {
    const { screen, onchange, box } = await setup(3);

    await box.fill(text);
    await expect.element(screen.getByText(SEED_ERROR)).toBeVisible();
    await expect.element(box).toHaveAttribute('aria-invalid', 'true');

    const errorId = screen.getByText(SEED_ERROR).element().id;

    expect(box.element().getAttribute('aria-describedby')).toContain(errorId);
    expect(onchange).not.toHaveBeenCalled();
  },
);

test('a new seed replaces invalid text and clears the error', async () => {
  const { screen, onchange, box } = await setup(3);

  await box.fill('x');
  await expect.element(screen.getByText(SEED_ERROR)).toBeVisible();
  await screen.rerender({ seed: 8, onchange });
  await expect.element(box).toHaveValue('8');
  await expect.element(screen.getByText(SEED_ERROR)).not.toBeInTheDocument();
  await expect.element(box).not.toHaveAttribute('aria-invalid');
});

test('typing key by key keeps focus and the caret', async () => {
  const onchange = vi.fn();
  const screen = await render(SeedField, { seed: 1, onchange });
  const box = screen.getByRole('textbox', { name: 'Seed' });

  onchange.mockImplementation((seed: number) => {
    void screen.rerender({ seed, onchange });
  });
  await box.fill('');
  onchange.mockClear();
  await userEvent.click(box);
  await userEvent.keyboard('42');
  expect(onchange.mock.calls).toEqual([[4], [42]]);
  await expect.element(box).toHaveValue('42');

  const input = box.element() as HTMLInputElement;

  expect(document.activeElement).toBe(input);
  expect(input.selectionStart).toBe(2);
});
