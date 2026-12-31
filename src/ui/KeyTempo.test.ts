import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { noteName, pitchClass } from '$core/theory';
import { FASTEST_TEMPO, SLOWEST_TEMPO, bpm } from '$core/time';
import { DEFAULT_STATE } from '$state/saved';
import type { Settings } from '$state/settings';
import KeyTempo from './KeyTempo.svelte';

const C = pitchClass(noteName('C'));
const F = pitchClass(noteName('F'));
const B_FLAT = 10;
const G = pitchClass(noteName('G'));

function props(change: Partial<Settings> = {}, wide = false) {
  return {
    settings: { ...DEFAULT_STATE.settings, ...change },
    wide,
    ontonic: vi.fn(),
    onscale: vi.fn(),
    onmeter: vi.fn(),
    ontempo: vi.fn(),
    onswing: vi.fn(),
  };
}

type Screen = Awaited<ReturnType<typeof render>>;

const group = (screen: Screen, name: string) => screen.getByRole('group', { name, exact: true });

const names = (screen: Screen, name: string) =>
  [...group(screen, name).element().querySelectorAll('button')].map((b) => b.textContent.trim());

test('compact: twelve key buttons spelled for the scale', async () => {
  const screen = await render(KeyTempo, props({ tonic: F }));

  expect(names(screen, 'Key')).toEqual([
    'C',
    'D♭',
    'D',
    'E♭',
    'E',
    'F',
    'F♯',
    'G',
    'A♭',
    'A',
    'B♭',
    'B',
  ]);
  await expect
    .element(group(screen, 'Key').getByRole('button', { name: 'F', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'A♯', exact: true }).elements()).toHaveLength(0);
  await expect
    .element(screen.getByText('Key: the home note the chords are built on.'))
    .toBeVisible();
});

test('compact: six scale buttons, each with its hint', async () => {
  const screen = await render(KeyTempo, props({ scale: 'dorian' }));

  expect(names(screen, 'Scale')).toEqual([
    'Major',
    'Natural minor',
    'Dorian',
    'Mixolydian',
    'Lydian',
    'Phrygian',
  ]);
  await expect
    .element(group(screen, 'Scale').getByRole('button', { name: 'Dorian' }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(group(screen, 'Scale').getByRole('button', { name: 'Dorian' }))
    .toHaveAccessibleDescription('Dorian: minor, with a brighter sixth note.');

  for (const hint of [
    'Major: bright and settled.',
    'Natural minor: darker and more serious.',
    'Dorian: minor, with a brighter sixth note.',
    'Mixolydian: major, with a relaxed, bluesy seventh.',
    'Lydian: major, with a dreamy raised fourth.',
    'Phrygian: minor, with a dark, tense second.',
  ]) {
    await expect.element(screen.getByText(hint)).toBeVisible();
  }
});

test('compact: choosing calls back at once', async () => {
  const given = props();
  const screen = await render(KeyTempo, given);

  await screen.getByRole('button', { name: 'B♭', exact: true }).click();
  expect(given.ontonic).toHaveBeenCalledWith(B_FLAT);
  await screen.getByRole('button', { name: 'Lydian' }).click();
  expect(given.onscale).toHaveBeenCalledWith('lydian');
  await screen.getByRole('button', { name: '6/8' }).click();
  expect(given.onmeter).toHaveBeenCalledWith('6/8');
  await screen.getByRole('button', { name: 'Faster' }).click();
  expect(given.ontempo).toHaveBeenLastCalledWith(97);
  await screen.getByRole('button', { name: 'Slower' }).click();
  expect(given.ontempo).toHaveBeenLastCalledWith(95);
  await screen.getByRole('button', { name: '58%' }).click();
  expect(given.onswing).toHaveBeenCalledWith(58);
});

test('the tempo buttons stop at the slowest and fastest tempo', async () => {
  const screen = await render(KeyTempo, props({ tempo: bpm(SLOWEST_TEMPO) }));
  const slower = screen.getByRole('button', { name: 'Slower' });
  const faster = screen.getByRole('button', { name: 'Faster' });

  await expect.element(slower).toBeDisabled();
  await expect.element(faster).toBeEnabled();
  await screen.rerender(props({ tempo: bpm(FASTEST_TEMPO) }));
  await expect.element(faster).toBeDisabled();
  await expect.element(slower).toBeEnabled();
});

test('inline: key and scale selects, a tempo slider with − and +, meter and swing selects', async () => {
  const given = props({ tonic: C }, true);
  const screen = await render(KeyTempo, given);

  await screen.getByRole('combobox', { name: 'Key', exact: true }).selectOptions('B♭');
  expect(given.ontonic).toHaveBeenCalledWith(B_FLAT);
  await screen.getByRole('combobox', { name: 'Scale', exact: true }).selectOptions('Dorian');
  expect(given.onscale).toHaveBeenCalledWith('dorian');
  await expect.element(screen.getByRole('slider', { name: 'Tempo' })).toBeVisible();
  await expect.element(screen.getByText('96 BPM')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Slower' })).toHaveTextContent('−');
  await expect.element(screen.getByRole('button', { name: 'Faster' })).toHaveTextContent('+');
  await screen.getByRole('combobox', { name: 'Time signature' }).selectOptions('3/4');
  expect(given.onmeter).toHaveBeenCalledWith('3/4');
  await screen.getByRole('combobox', { name: 'Swing' }).selectOptions('66%');
  expect(given.onswing).toHaveBeenCalledWith(66);
});

test('inline: no hints, which the top bar has no room for', async () => {
  const screen = await render(KeyTempo, props({}, true));

  expect(screen.container.querySelectorAll('.hint')).toHaveLength(0);
});

test('inline: the keys are spelled for the scale', async () => {
  const screen = await render(KeyTempo, props({ scale: 'minor' }, true));
  const select = screen
    .getByRole('combobox', { name: 'Key', exact: true })
    .element() as HTMLSelectElement;

  expect(Array.from(select.options, (o) => o.text).join(', ')).toBe(
    'C, C♯, D, E♭, E, F, F♯, G, G♯, A, B♭, B',
  );
});

test('inline: keeps the current choice when nothing is selected', async () => {
  const given = props({}, true);
  const screen = await render(KeyTempo, given);

  for (const name of ['Key', 'Scale']) {
    const select = screen
      .getByRole('combobox', { name, exact: true })
      .element() as HTMLSelectElement;

    select.selectedIndex = -1;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  expect(given.ontonic).toHaveBeenCalledWith(C);
  expect(given.onscale).toHaveBeenCalledWith('major');
});

test.each([false, true])('follows a key and scale set from outside (wide: %s)', async (wide) => {
  const screen = await render(KeyTempo, props({}, wide));

  await screen.rerender(props({ tonic: G, scale: 'lydian' }, wide));

  if (wide) {
    await expect
      .element(screen.getByRole('combobox', { name: 'Key', exact: true }))
      .toHaveDisplayValue('G');
    await expect
      .element(screen.getByRole('combobox', { name: 'Scale', exact: true }))
      .toHaveDisplayValue('Lydian');
  } else {
    for (const name of ['G', 'Lydian']) {
      await expect
        .element(screen.getByRole('button', { name, exact: true }))
        .toHaveAttribute('aria-pressed', 'true');
    }

    await expect
      .element(screen.getByText('Lydian: major, with a dreamy raised fourth.'))
      .toBeVisible();
  }
});
