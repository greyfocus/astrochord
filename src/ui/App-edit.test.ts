import { expect, test, vi } from 'vitest';
import { noteName, scaleChords } from '$core/theory';
import { START_DELAY } from '$playback/player';
import { G, C, Am, pitchesOf } from '$playback/fake-engine';
import {
  BAR,
  IN_BAR_2,
  chip,
  chordPitches,
  ledPitches,
  memoryStore,
  progression,
  renderApp,
  setup,
  tapChord,
  triads,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const IN_BAR_3 = START_DELAY + 2 * BAR + 0.05;

/** Plays C, G, Am and ticks into the bar of the chord at `sounding`. */
async function playThree(screen: Screen, s: ReturnType<typeof setup>, sounding: 1 | 2) {
  await tapChord(screen, 'C · I');
  await tapChord(screen, 'G · V');
  await tapChord(screen, 'Am · vi');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, sounding === 1 ? IN_BAR_2 : IN_BAR_3);
  await expect.element(progression(screen).nth(sounding)).toHaveAttribute('aria-current', 'true');
}

test('removing a chord before the sounding one keeps it sounding and highlighted', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await playThree(screen, s, 2);
  await chip(screen, 'C · I, chord 1').click();
  await screen.getByRole('button', { name: 'Remove C · I, chord 1' }).click();
  s.tickThrough(IN_BAR_3, IN_BAR_3 + 0.2);
  expect(s.sounding(IN_BAR_3 + 0.2)).toEqual(expect.arrayContaining(ledPitches(triads(G, Am), 1)));
  await expect.element(progression(screen)).toHaveLength(2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.element(chip(screen, 'Am · vi, chord 2')).toBeVisible();
});

test('moving the sounding chord to the front keeps it sounding and moves the highlight', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await playThree(screen, s, 2);
  await chip(screen, 'Am · vi, chord 3').click();
  await screen.getByRole('button', { name: 'Move Am · vi earlier' }).click();
  s.tickThrough(IN_BAR_3, IN_BAR_3 + 0.2);
  expect(s.sounding(IN_BAR_3 + 0.2)).toEqual(
    expect.arrayContaining(ledPitches(triads(C, Am, G), 1)),
  );
  expect(s.sounding(IN_BAR_3 + 0.2)).not.toEqual(expect.arrayContaining([...pitchesOf(C)]));
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.element(chip(screen, 'Am · vi, chord 2')).toHaveAttribute('aria-expanded', 'true');
});

test('moving the sounding chord to the end keeps it sounding and moves the highlight', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await playThree(screen, s, 1);
  await chip(screen, 'G · V, chord 2').click();
  await screen.getByRole('button', { name: 'Move G · V later' }).click();
  s.tickThrough(IN_BAR_2, IN_BAR_2 + 0.2);
  expect(s.sounding(IN_BAR_2 + 0.2)).toEqual(
    expect.arrayContaining(ledPitches(triads(C, Am, G), 2)),
  );
  expect(s.sounding(IN_BAR_2 + 0.2)).not.toEqual(expect.arrayContaining([...pitchesOf(Am)]));
  await expect.element(progression(screen).nth(2)).toHaveAttribute('aria-current', 'true');
  await expect.element(chip(screen, 'G · V, chord 3')).toHaveAttribute('aria-expanded', 'true');
});

test('while playing, a tapped chord joins the loop in the next bar', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, 0.2);
  await tapChord(screen, 'G · V');
  await expect.element(progression(screen)).toHaveLength(2);
  s.tickThrough(0.2, IN_BAR_2 + 0.05);
  expect(s.sounding(IN_BAR_2)).toEqual(expect.arrayContaining(ledPitches(triads(C, G), 1)));
  expect(s.sounding(IN_BAR_2)).not.toEqual(expect.arrayContaining([...pitchesOf(C)]));
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
});

test('removing the sounding chord while playing lets the next take its place', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await playThree(screen, s, 1);
  await chip(screen, 'G · V, chord 2').click();
  await screen.getByRole('button', { name: 'Remove G · V, chord 2' }).click();
  s.tickThrough(IN_BAR_2, IN_BAR_2 + 0.2);
  expect(s.sounding(IN_BAR_2 + 0.2)).toEqual(expect.arrayContaining(ledPitches(triads(C, Am), 1)));
  await expect.element(progression(screen)).toHaveLength(2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
  await expect.element(chip(screen, 'Am · vi, chord 2')).toBeVisible();
});

test('a borrowed chord joins the progression with the dashed style', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'Borrowed');
  await tapChord(screen, 'Fm · iv');
  await expect.element(chip(screen, 'Fm · iv, chord 1')).toHaveAttribute('data-borrowed');
  await expect.element(chip(screen, 'Fm · iv, chord 1')).toHaveAttribute('data-function');
});

test('a seventh chord adds four notes', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await screen.getByRole('button', { name: 'Sevenths', exact: true }).click();
  await tapChord(screen, 'G7 · V7');
  await expect.element(chip(screen, 'G7 · V7, chord 1')).toBeVisible();

  const seventh = scaleChords(noteName('C'), 'major', 'seventh').find((c) => c.degree === G);

  if (seventh === undefined) throw new RangeError('No G7 in C major');

  const voiced = chordPitches(seventh);

  await vi.waitFor(() => {
    expect(s.engine.played.map((n) => n.pitch).sort((a, b) => a - b)).toEqual(voiced);
  });
});

test('switching to sevenths while playing changes the palette, not the loop', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await tapChord(screen, 'G · V');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, 0.2);

  const before = s.engine.played.length;

  await screen.getByRole('button', { name: 'Sevenths', exact: true }).click();
  await expect.element(screen.getByRole('button', { name: 'G7 · V7', exact: true })).toBeVisible();
  expect(s.engine.played).toHaveLength(before);
  await expect.element(chip(screen, 'C · I, chord 1')).toBeVisible();
  await expect.element(chip(screen, 'G · V, chord 2')).toBeVisible();
});
