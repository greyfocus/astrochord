import { expect, test, vi } from 'vitest';
import { noteName, scaleChords } from '$core/theory';
import { C, G, pitchesOf } from '$playback/fake-engine';
import {
  IN_BAR_2,
  chip,
  chooseIn,
  chordPitches,
  memoryStore,
  openKey,
  progression,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const play = (screen: Screen) => screen.getByRole('button', { name: 'Play' }).click();

async function mount(chords: readonly string[]) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  for (const label of chords) await tapChord(screen, label);

  await play(screen);
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  return { s, screen };
}

test('moving a chord past the sounding one keeps it sounding, highlight on chip 1', async () => {
  const { s, screen } = await mount(['C · I', 'G · V', 'Am · vi']);

  s.tickThrough(0, IN_BAR_2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
  await chip(screen, 'C · I, chord 1').click();
  await screen.getByRole('button', { name: 'Move C · I later' }).click();
  s.tickThrough(IN_BAR_2, IN_BAR_2 + 0.2);
  expect(s.sounding(IN_BAR_2 + 0.2)).toEqual(expect.arrayContaining([...pitchesOf(G)]));
  expect(s.sounding(IN_BAR_2 + 0.2)).not.toEqual(expect.arrayContaining([...pitchesOf(C)]));
  await expect.element(progression(screen).nth(0)).toHaveAttribute('aria-current', 'true');
  await expect.element(chip(screen, 'G · V, chord 1')).toBeVisible();
});

test('a scale change that turns a borrowed chord into its own keeps playing', async () => {
  const { s, screen } = await mount(['Borrowed', 'Fm · iv']);

  s.tickThrough(0, 0.2);
  await openKey(screen);
  await chooseIn(screen, 'Scale', 'Dorian');
  await expect.element(chip(screen, 'F · IV, chord 1')).toBeVisible();
  expect(chip(screen, 'F · IV, chord 1').element().hasAttribute('data-borrowed')).toBe(false);
  s.tickThrough(0.2, 0.6);

  const dorianFour = scaleChords(noteName('C'), 'dorian', 'triad')[3];

  if (dorianFour === undefined) throw new Error('no chord');

  expect(s.sounding(0.5)).toEqual(chordPitches(dorianFour));
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
});

test('pressing the meter already chosen leaves the loop alone', async () => {
  const { s, screen } = await mount(['C · I']);
  const setSequence = vi.spyOn(s.player, 'setSequence');

  await openKey(screen);
  await chip(screen, '4/4').click();
  expect(setSequence).not.toHaveBeenCalled();
  await chip(screen, '3/4').click();
  expect(setSequence).toHaveBeenCalledTimes(1);
});

test('the chip under the playhead is marked while playing', async () => {
  const { s, screen } = await mount(['C · I', 'F · IV']);

  s.at(0.2);
  await expect.element(progression(screen).nth(0)).toHaveAttribute('aria-current', 'true');
  s.at(IN_BAR_2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
});

test('Stop removes the highlight', async () => {
  const { s, screen } = await mount(['C · I']);

  s.at(0.2);
  await expect.element(progression(screen)).toHaveAttribute('aria-current', 'true');
  await screen.getByRole('button', { name: 'Stop' }).click();
  await expect.element(progression(screen)).not.toHaveAttribute('aria-current');
});
