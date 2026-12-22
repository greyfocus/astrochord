import { expect, test } from 'vitest';
import { SAVE_VERSION, STORAGE_KEY } from '$state/saved';
import { chooseIn, memoryStore, openKey, progression, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';

const keyButton = (screen: Screen, label: string) => screen.getByRole('button', { name: label });

const RECORD = {
  version: SAVE_VERSION,
  tonic: 10,
  scale: 'minor',
  meter: '3/4',
  tempo: 120,
  chordKind: 'triad',
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 5, borrowed: false, seventh: false },
  ],
};

test('opens with the saved key, tempo, meter and chords', async () => {
  const store = memoryStore(RECORD);
  const screen = await renderApp({ connectAudio: setup().connectAudio, store });

  await expect.element(keyButton(screen, 'B♭ natural minor · 120 · 3/4 ▾')).toBeVisible();
  await expect.element(progression(screen)).toHaveLength(2);
  await expect.element(progression(screen).nth(0)).toHaveTextContent('B♭m · i');
});

test('changing the tempo writes the store', async () => {
  const store = memoryStore(RECORD);
  const screen = await renderApp({ connectAudio: setup().connectAudio, store });

  await openKey(screen);

  const slider = screen.getByRole('slider', { name: 'Tempo' }).element() as HTMLInputElement;

  slider.value = '100';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  slider.dispatchEvent(new Event('change', { bubbles: true }));
  await expect.element(keyButton(screen, 'B♭ natural minor · 100 · 3/4 ▾')).toBeVisible();
  expect(JSON.parse(store.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({ tempo: 100 });
});

test('changing key, scale and meter updates the header', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: null });

  await openKey(screen);
  await chooseIn(screen, 'Key', 'E♭');
  await chooseIn(screen, 'Scale', 'Lydian');
  await chooseIn(screen, 'Time signature', '6/8');
  await expect.element(keyButton(screen, 'E♭ lydian · 96 · 6/8 ▾')).toBeVisible();
});

test('works without a store', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: null });

  await expect.element(keyButton(screen, 'C major · 96 · 4/4 ▾')).toBeVisible();
});
