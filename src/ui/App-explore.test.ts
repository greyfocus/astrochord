import { expect, test } from 'vitest';
import { PRESETS } from '$core/presets';
import { BACK_TO_START } from './explorer-copy';
import { presetLine } from './preset-copy';
import { chip, memoryStore, progression, renderApp, setup, tapChord } from './app-fixtures';

const BASE = {
  version: 1,
  tonic: 0,
  scale: 'major',
  meter: '4/4',
  tempo: 96,
  chordKind: 'triad',
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 4, borrowed: false, seventh: false },
  ],
};

async function app(record: unknown = BASE) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore(record) });

  return { s, screen };
}

const labels = (screen: Awaited<ReturnType<typeof app>>['screen']) =>
  [...progression(screen).elements()].map((item) => item.textContent.trim());

test('an empty progression has no tile to explore', async () => {
  const { screen } = await app({ ...BASE, progression: [] });

  expect(progression(screen).elements()).toHaveLength(0);
  expect(screen.getByRole('tab').elements()).toHaveLength(0);
});

test('Add inserts the suggestion after the open chord and opens it', async () => {
  const { screen } = await app();

  await chip(screen, 'F · IV, chord 2').click();
  await screen.getByRole('button', { name: 'Add C · I after F · IV' }).click();
  expect(labels(screen)).toEqual(['C · I', 'F · IV', 'C · I']);
  await expect.element(chip(screen, 'C · I, chord 3')).toHaveAttribute('aria-expanded', 'true');
  await expect
    .element(screen.getByRole('button', { name: /^Add .* after C · I$/ }).first())
    .toBeVisible();
});

test('Hear the pair stops the loop and the keyboard marks what plays', async () => {
  const { s, screen } = await app();

  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  await chip(screen, 'F · IV, chord 2').click();

  const before = s.engine.played.length;

  await screen.getByRole('button', { name: 'Hear the pair: F · IV then C · I' }).click();
  await expect.poll(() => s.engine.played.length).toBeGreaterThan(before);
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(s.player.isPlaying()).toBe(false);

  const marked = [...screen.container.querySelectorAll('[data-pair]')].map((k) =>
    Number(k.getAttribute('data-pitch')),
  );
  const played = s.engine.played.slice(before).map((n) => n.pitch);

  expect(new Set(marked)).toEqual(new Set(played));
});

test('the pair clears when another chord is explored', async () => {
  const { screen } = await app();

  await chip(screen, 'F · IV, chord 2').click();
  await screen.getByRole('button', { name: 'Hear the pair: F · IV then C · I' }).click();
  await expect.element(screen.getByText('F · IV to C · I')).toBeVisible();
  await chip(screen, 'C · I, chord 1').click();
  await expect.poll(() => screen.getByText('F · IV to C · I').elements()).toHaveLength(0);
});

test('Explain the progression follows the progression and a loaded preset', async () => {
  const { screen } = await app();
  const axis = PRESETS.find((p) => p.name === 'Axis');

  if (axis === undefined) throw new Error('no Axis preset');

  const explain = screen.getByRole('button', { name: 'Explain the progression' });

  expect(screen.getByText(BACK_TO_START).elements()).toHaveLength(0);
  await screen.getByText('Presets: start from a progression in a style').click();
  await screen.getByRole('button', { name: 'Axis: I–V–vi–IV', exact: true }).click();
  await explain.click();
  await expect.element(screen.getByText(BACK_TO_START)).toBeVisible();

  const line = presetLine(axis);

  await expect.element(screen.getByText(line)).toBeVisible();
  await screen.getByRole('button', { name: 'Close sheet' }).click();
  await tapChord(screen, 'Am · vi');
  await explain.click();
  await expect.element(screen.getByText(BACK_TO_START)).toBeVisible();
  expect(screen.getByText(line).elements()).toHaveLength(0);
});
