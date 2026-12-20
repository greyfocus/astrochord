import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { patternLabel } from './part-copy.js';
import RhythmFields from './RhythmFields.svelte';

function props(
  overrides: Partial<typeof DEFAULT_PARTS.arp> = {},
  steps = 8,
  hits: number = steps,
  onchange = vi.fn(),
) {
  return {
    settings: { ...DEFAULT_PARTS.arp, ...overrides },
    steps: stepCount(steps),
    hits,
    onchange,
  };
}

function options(select: HTMLSelectElement): string[] {
  return Array.from(select.options, (o) => o.text);
}

test('Hits lists All and each count out of the steps, and reports a choice', async () => {
  const onchange = vi.fn();
  const screen = await render(RhythmFields, props({ rate: '1/8' }, 8, 8, onchange));
  const hits = screen.getByRole('combobox', { name: 'Hits' });

  expect(options(hits.element() as HTMLSelectElement)).toEqual([
    'All',
    ...[1, 2, 3, 4, 5, 6, 7].map((k) => `${String(k)} of 8`),
  ]);
  await hits.selectOptions('3 of 8');
  expect(onchange).toHaveBeenLastCalledWith({ hits: 3 });
  await hits.selectOptions('All');
  expect(onchange).toHaveBeenLastCalledWith({ hits: 'all' });
});

test('Rotate shows only when fewer than all steps play, and reports a choice', async () => {
  const onchange = vi.fn();
  const screen = await render(RhythmFields, props({ hits: 'all' }, 8, 8, onchange));
  const rotate = () => screen.getByRole('combobox', { name: 'Rotate' });

  await expect.element(rotate()).not.toBeInTheDocument();
  await screen.rerender(props({ hits: 3 }, 8, 3, onchange));
  expect(options(rotate().element() as HTMLSelectElement)).toEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map(String),
  );
  await rotate().selectOptions('2');
  expect(onchange).toHaveBeenLastCalledWith({ rotate: 2 });
});

test('values too large for the steps are shown as they play', async () => {
  const screen = await render(RhythmFields, props({ rate: '1/4', hits: 5 }, 4, 4));

  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toHaveValue('All');
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).not.toBeInTheDocument();
  await screen.rerender(props({ rate: '1/4', hits: 2, rotate: 7 }, 4, 2));
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).toHaveValue('3');
});

const EXPLANATION =
  "Plays only some of the bar's steps, spread as evenly as possible. This is called a Euclidean rhythm, and it finds many traditional rhythms from Cuba, Brazil and West Africa.";

function pattern(screen: Awaited<ReturnType<typeof render>>) {
  return screen.getByRole('img');
}

test('the heading and explanation show, and with All there is no pattern', async () => {
  const screen = await render(RhythmFields, props({ hits: 'all' }));

  await expect.element(screen.getByRole('group', { name: 'Rhythm (Euclidean)' })).toBeVisible();
  await expect.element(screen.getByText(EXPLANATION, { exact: true })).toBeVisible();
  await expect.element(pattern(screen)).not.toBeInTheDocument();
  await expect
    .element(screen.getByText('Starts the pattern this many steps later.'))
    .not.toBeInTheDocument();
});

test('the pattern shows the steps that play and follows Rotate', async () => {
  const screen = await render(RhythmFields, props({ hits: 3 }, 8, 3));
  const cells = () =>
    Array.from(pattern(screen).element().children, (cell) => cell.textContent).join('');

  await expect.element(pattern(screen)).toHaveAccessibleName('Plays steps 1, 4 and 7 of 8');
  expect(cells()).toBe('●··●··●·');
  await screen.rerender(props({ hits: 3, rotate: 1 }, 8, 3));
  await expect.element(pattern(screen)).toHaveAccessibleName('Plays steps 2, 5 and 8 of 8');
  expect(cells()).toBe('·●··●··●');
});

test('the pattern label reads for one, two and more hits', () => {
  expect(patternLabel([0], 8)).toBe('Plays step 1 of 8');
  expect(patternLabel([0, 3], 8)).toBe('Plays steps 1 and 4 of 8');
  expect(patternLabel([0, 3, 6], 8)).toBe('Plays steps 1, 4 and 7 of 8');
});

test('the Rotate hint and the named rhythm hint show when fewer than all play', async () => {
  const screen = await render(RhythmFields, props({ hits: 4 }, 8, 4));

  await expect.element(screen.getByText('Starts the pattern this many steps later.')).toBeVisible();
  expect(screen.container.querySelectorAll('.hint')).toHaveLength(2);
  await screen.rerender(props({ hits: 3 }, 8, 3));
  await expect.element(screen.getByText(/^The tresillo/)).toBeVisible();
  await screen.rerender(props({ hits: 5 }, 8, 5));
  await expect.element(screen.getByText('The cinquillo, a Cuban rhythm.')).toBeVisible();
  await screen.rerender(props({ hits: 7, rate: '1/16' }, 12, 7));
  await expect.element(screen.getByText('The West African bell pattern.')).toBeVisible();
});
