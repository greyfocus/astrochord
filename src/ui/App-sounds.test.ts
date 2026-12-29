import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { seededRandom } from '$core/random';
import { DEFAULT_PARTS } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';
import App from './App.svelte';
import { BAR, memoryStore, openSound, tapChord } from './app-fixtures';
import { counting } from './keeper-fixtures';
import { BIG_SOUND, DOWNLOAD_CATALOGUE, gatedSetup } from './conductor-fixtures';

/** The page with sounds to download, on the chord part's sound with its list of sounds open. */
async function soundList(saved?: unknown) {
  const s = gatedSetup();
  const screen = await render(App, {
    catalogue: DOWNLOAD_CATALOGUE,
    random: seededRandom(1),
    keeper: counting(),
    connectAudio: s.connectAudio,
    store: memoryStore(saved),
  });
  const asked = (count: number) =>
    vi.waitFor(() => {
      expect(s.engine.gates).toHaveLength(count);
    });

  if (saved === undefined) await tapChord(screen, 'C · I');

  await openSound(screen, 'chords');
  await screen.getByRole('button', { name: /^Sound:/ }).click();

  return { s, screen, asked, big: screen.getByRole('button', { name: /^Big sound/ }) };
}

test('a sound to download is applied when its load ends, and the loop moves to it', async () => {
  const { s, screen, asked, big } = await soundList();

  await screen.getByRole('button', { name: 'Play', exact: true }).click();
  await vi.waitFor(() => {
    expect(s.player.isPlaying()).toBe(true);
  });
  await big.click();
  await asked(1);
  s.engine.gate.progress(0.4);
  await expect.element(screen.getByText('Loading · 40%')).toBeVisible();
  s.engine.gate.finish();
  await expect.element(screen.getByRole('button', { name: 'Sound: Big sound' })).toBeVisible();
  s.tickTo(BAR * 2);
  expect(s.engine.played.some((n) => n.sound === BIG_SOUND.id)).toBe(true);
});

test('a download can be cancelled, and tried again after it fails', async () => {
  const { s, screen, asked, big } = await soundList();

  await big.click();
  await asked(1);
  await screen.getByRole('button', { name: 'Cancel' }).click();
  expect(s.engine.gate.signal?.aborted).toBe(true);
  await expect.element(big).toHaveFocus();
  await big.click();
  await asked(2);
  s.engine.gate.fail();
  await screen.getByRole('button', { name: 'Try again' }).click();
  await asked(3);
  s.engine.gate.finish();
  await expect.element(screen.getByRole('button', { name: 'Sound: Big sound' })).toBeVisible();
  await expect.element(big).not.toMatchTextContent('MB');
});

test('a size goes once Play has loaded the sound, with the list open', async () => {
  const chords = { ...DEFAULT_PARTS.chords, sound: BIG_SOUND.id };
  const progression = [{ degree: 1, borrowed: false, seventh: false }];
  const saved = { version: SAVE_VERSION, progression, parts: { ...DEFAULT_PARTS, chords } };
  const { s, screen, asked, big } = await soundList(saved);

  await expect.element(big).toMatchTextContent('4.2 MB');
  await screen.getByRole('button', { name: 'Play', exact: true }).click();
  await asked(1);
  await expect.element(big).toMatchTextContent('4.2 MB');
  s.engine.gate.finish();
  await expect.element(big).not.toMatchTextContent('MB');
});

test('a download can be cancelled while the arpeggiator is off', async () => {
  const { s, screen, asked } = await soundList();

  // The open list takes its own Escape first.
  await userEvent.keyboard('{Escape}{Escape}');
  await openSound(screen, 'arp');
  await screen.getByRole('button', { name: 'Sound: Second test sound' }).click();
  await screen.getByRole('button', { name: /^Big sound/ }).click();
  await asked(1);
  await screen.getByRole('button', { name: 'Cancel' }).click();
  expect(s.engine.gate.signal?.aborted).toBe(true);
});
