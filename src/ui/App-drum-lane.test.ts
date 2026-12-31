// The drums' lane and sound panel, before they have panels of their own for notes.
import { expect, test } from 'vitest';

import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE, SAVE_VERSION } from '$state/saved';

import { lane, memoryStore, renderApp, setup } from './app-fixtures';
import { drumMarks } from './drum-marks-fixtures';
import { ALL_OFF_NOTE } from './stage-copy.js';

const ONE = { degree: 1, borrowed: false, seventh: false } as const;

async function open(parts = DEFAULT_PARTS) {
  const store = memoryStore({
    version: SAVE_VERSION,
    progression: [ONE],
    parts,
    keyboardOpen: true,
  });

  return await renderApp({ connectAudio: setup().connectAudio, store });
}

const DRUMS_ALONE = {
  ...DEFAULT_PARTS,
  chords: { ...DEFAULT_STATE.parts.chords, on: false },
  drums: { ...DEFAULT_PARTS.drums, on: true },
};

test('the drums are the fourth lane, off at first', async () => {
  const screen = await open();

  await expect.element(lane(screen, 'drums')).toHaveTextContent('Drums ▸ Off · tap to add drums');
  await expect
    .element(screen.getByRole('switch', { name: 'Drums lane' }))
    .toHaveAttribute('aria-checked', 'false');
  expect(drumMarks(lane(screen, 'drums').element())).toHaveLength(0);
});

test('switching them on draws their hits, and their button names the kit', async () => {
  const screen = await open();

  await screen.getByRole('switch', { name: 'Drums lane' }).click();

  await expect.poll(() => drumMarks(lane(screen, 'drums').element()).length).toBeGreaterThan(0);
  await expect
    .element(screen.getByRole('button', { name: 'Drum sound: Test kit', exact: true }))
    .toBeInTheDocument();
});

test('their sound has Level and the kits, and no Shape', async () => {
  const screen = await open();

  await screen.getByRole('button', { name: /^Drum sound:/ }).click();

  await expect.element(screen.getByRole('slider', { name: 'Level' })).toBeInTheDocument();
  await screen.getByRole('button', { name: /^Sound/ }).click();
  await expect.element(screen.getByRole('button', { name: /^Test kit/ })).toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: /^Test sound/ })).not.toBeInTheDocument();
  await expect.element(screen.getByText('Shape', { exact: true })).not.toBeInTheDocument();
});

test('their notes hold the switch and the purpose alone', async () => {
  const screen = await open();

  await lane(screen, 'drums').click();

  await expect
    .element(screen.getByText('Play a beat. Kick, snare and hats under the loop.'))
    .toBeInTheDocument();
  await screen.getByRole('switch', { name: 'Drums', exact: true }).click();
  await expect
    .element(screen.getByRole('switch', { name: 'Drums lane' }))
    .toHaveAttribute('aria-checked', 'true');
  await expect.element(screen.getByText('Notes to copy')).not.toBeInTheDocument();
});

test('alone, they are not taken for every part off, and light no keys', async () => {
  const screen = await open(DRUMS_ALONE);

  await expect.element(screen.getByRole('button', { name: /^Drum sound:/ })).toBeInTheDocument();
  await expect.element(screen.getByText(ALL_OFF_NOTE)).not.toBeInTheDocument();
  expect(screen.container.querySelectorAll('[data-outline], [data-lit]')).toHaveLength(0);
});
