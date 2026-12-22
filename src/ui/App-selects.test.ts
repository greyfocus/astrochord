import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { PATTERN_IDS, patternName } from '$core/rhythm';
import { STORAGE_KEY } from '$state/saved';
import { memoryStore, openLane, renderApp, setup, tapChord } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

test('wide: the Scale select follows a preset and its Undo after the user has used it', async () => {
  await page.viewport(1280, 800);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const scale = screen.getByRole('combobox', { name: 'Scale' });

  await tapChord(screen, 'C · I');
  await scale.selectOptions('Mixolydian');
  await screen.getByRole('button', { name: 'Presets', exact: true }).click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await expect.element(scale).toHaveDisplayValue('Major');
  await screen.getByRole('button', { name: /^Undo/ }).first().click();
  await expect.element(scale).toHaveDisplayValue('Mixolydian');
  await scale.selectOptions('Major');
  await expect.element(screen.getByRole('heading', { name: 'Chords in C major' })).toBeVisible();
});

test('the Rhythm select follows a roll after the user has used it', async () => {
  const store = memoryStore();
  const screen = await renderApp({ connectAudio: setup().connectAudio, store });
  const rhythm = screen.getByRole('combobox', { name: 'Rhythm' });
  const saved = () =>
    (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts: { chords: { pattern: string } } })
      .parts.chords.pattern;

  await tapChord(screen, 'C · I');
  await openLane(screen, 'chords');

  // Every option the user picks is one the browser then holds on to.
  for (const id of PATTERN_IDS) await rhythm.selectOptions(patternName(id));

  const picked = saved();

  // A roll may change the voicing alone, so roll until the pattern moves.
  do await screen.getByRole('button', { name: 'Roll voicing and pattern' }).click();
  while (saved() === picked);

  const now = PATTERN_IDS.find((id) => id === saved());

  await expect.element(rhythm).toHaveDisplayValue(patternName(now ?? 'block'));
});
