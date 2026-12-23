import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { BASS_PATTERNS, BASS_RHYTHMS } from '$core/bass';
import { DEFAULT_PARTS } from '$state/parts';
import type { BassPartSettings } from '$state/parts';
import {
  BASS_PATTERN_HINTS,
  BASS_PATTERN_LABELS,
  BASS_RHYTHM_HINTS,
  BASS_RHYTHM_LABELS,
  OUTSIDE_NOTES_HINT,
  ROLL_BASS_HINTS,
} from './bass-copy';
import BassPartBody from './BassPartBody.svelte';
import { expectInOrder } from './order-fixtures';

const steps = createRawSnippet(() => ({ render: () => '<p>The steps</p>' }));
const PATTERNS = ['Root', 'Root-5th', 'Octaves', 'Walking'];
const RHYTHMS = ['Held', 'On the beat', 'Eighths', 'Offbeat', 'Push'];

function props(overrides: Partial<BassPartSettings> = {}) {
  return {
    settings: { ...DEFAULT_PARTS.bass, on: true, ...overrides },
    onchange: vi.fn(),
    onroll: vi.fn(),
    steps,
    moreOpen: false,
    onmore: vi.fn(),
  };
}

type Screen = Awaited<ReturnType<typeof render>>;

const group = (screen: Screen, name: string) => screen.getByRole('group', { name, exact: true });
const button = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });
const outside = (screen: Screen) => screen.getByRole('switch', { name: 'Outside notes' });
const more = (screen: Screen) => screen.getByRole('button', { name: /^More/ });
const shown = (screen: Screen, text: string) => screen.getByText(text, { exact: true });

const namesIn = (screen: Screen, name: string) =>
  group(screen, name)
    .getByRole('button')
    .elements()
    .map((each) => each.textContent.trim());

test('Pattern and Rhythm name their choices and mark the chosen one', async () => {
  const screen = await render(BassPartBody, props());

  expect(namesIn(screen, 'Pattern')).toEqual(PATTERNS);
  expect(namesIn(screen, 'Rhythm')).toEqual(RHYTHMS);
  await expect.element(button(screen, 'Root')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(button(screen, 'On the beat')).toHaveAttribute('aria-pressed', 'true');
});

test('each pattern shows its own hint only', async () => {
  const screen = await render(BassPartBody, props());

  for (const pattern of BASS_PATTERNS) {
    await screen.rerender(props({ pattern }));
    await expect.element(button(screen, BASS_PATTERN_LABELS[pattern])).toBeVisible();

    for (const other of BASS_PATTERNS) {
      expect(shown(screen, BASS_PATTERN_HINTS[other]).elements()).toHaveLength(
        other === pattern ? 1 : 0,
      );
    }
  }
});

test('each rhythm shows its own hint only', async () => {
  const screen = await render(BassPartBody, props());

  for (const rhythm of BASS_RHYTHMS) {
    await screen.rerender(props({ rhythm }));
    await expect
      .element(button(screen, BASS_RHYTHM_LABELS[rhythm]))
      .toHaveAttribute('aria-pressed', 'true');

    for (const other of BASS_RHYTHMS) {
      expect(shown(screen, BASS_RHYTHM_HINTS[other]).elements()).toHaveLength(
        other === rhythm ? 1 : 0,
      );
    }
  }
});

test('calls back with each change', async () => {
  const given = props();
  const screen = await render(BassPartBody, given);

  await button(screen, 'Octaves').click();
  expect(given.onchange).toHaveBeenLastCalledWith({ pattern: 'octaves' });
  await button(screen, 'Push').click();
  expect(given.onchange).toHaveBeenLastCalledWith({ rhythm: 'push' });
});

test('Walking has Outside notes in the place of Rhythm, which keeps its choice', async () => {
  const given = props({ rhythm: 'offbeat' });
  const screen = await render(BassPartBody, given);

  await expect.element(outside(screen)).not.toBeInTheDocument();
  expect(shown(screen, OUTSIDE_NOTES_HINT).elements()).toHaveLength(0);

  await screen.rerender({ ...given, settings: { ...given.settings, pattern: 'walking' } });
  await expect.element(group(screen, 'Rhythm')).not.toBeInTheDocument();
  await expect.element(outside(screen)).toHaveAttribute('aria-checked', 'true');
  await expect.element(shown(screen, OUTSIDE_NOTES_HINT)).toBeVisible();
  await outside(screen).click();
  expect(given.onchange).toHaveBeenLastCalledWith({ outsideNotes: false });

  await screen.rerender(given);
  await expect.element(button(screen, 'Offbeat')).toHaveAttribute('aria-pressed', 'true');
});

test('the order is Pattern, Rhythm, steps, the roll and its hint', async () => {
  const screen = await render(BassPartBody, props());

  expectInOrder(
    group(screen, 'Pattern').element(),
    group(screen, 'Rhythm').element(),
    screen.getByText('The steps').element(),
    button(screen, 'Roll a new line').element(),
    shown(screen, ROLL_BASS_HINTS.root).element(),
  );
});

test('for Walking, Outside notes stands before the steps, and More comes last', async () => {
  const screen = await render(BassPartBody, props({ pattern: 'walking' }));

  expectInOrder(
    group(screen, 'Pattern').element(),
    outside(screen).element(),
    screen.getByText('The steps').element(),
    button(screen, 'Roll a new line').element(),
    shown(screen, ROLL_BASS_HINTS.walking).element(),
    more(screen).element(),
  );
});

test('the roll says what it does for the pattern, and rolls', async () => {
  const given = props();
  const screen = await render(BassPartBody, given);

  for (const pattern of BASS_PATTERNS) {
    await screen.rerender({ ...given, settings: { ...given.settings, pattern } });
    await expect.element(shown(screen, ROLL_BASS_HINTS[pattern])).toBeVisible();
  }

  await button(screen, 'Roll a new line').click();
  expect(given.onroll).toHaveBeenCalledTimes(1);
});

test('More is there for Walking only', async () => {
  const screen = await render(BassPartBody, props());

  for (const pattern of BASS_PATTERNS) {
    await screen.rerender(props({ pattern }));
    expect(more(screen).elements()).toHaveLength(pattern === 'walking' ? 1 : 0);
  }
});

test('More holds the Seed, and reports a typed one', async () => {
  const given = props({ pattern: 'walking' });
  const screen = await render(BassPartBody, given);
  const box = () => screen.getByRole('textbox', { name: 'Seed' });

  await expect.element(box()).not.toBeInTheDocument();
  expect(more(screen).element().textContent.trim()).toBe('More ▸');
  await more(screen).click();
  expect(given.onmore).toHaveBeenCalledTimes(1);
  await screen.rerender({ ...given, moreOpen: true });
  await expect.element(box()).toHaveValue('1');
  await box().fill('123');
  expect(given.onchange).toHaveBeenLastCalledWith({ seed: 123 });
});

test('More names a seed that is not the default', async () => {
  const screen = await render(BassPartBody, props({ pattern: 'walking', seed: 7 }));

  await expect.element(more(screen)).toHaveTextContent('More ▸ · seed 7');
});
