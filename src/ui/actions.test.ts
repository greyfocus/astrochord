import { expect, test, vi } from 'vitest';
import type { Degree } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import { MAX_CHORDS } from '$state/progression';
import { holdsParts } from '$state/session';
import { TEST_SOUND } from '$playback/fake-engine';
import { playing, settle } from './app-fixtures';
import { BIG_SOUND, chordOn, controls, gatedView, stopped } from './conductor-fixtures';
import { Reveal } from './reveal.svelte.js';

test('closing the chord card also selects no chord', async () => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();
  const { actions } = controls(link, studio, conductor, reveal);

  studio.select(1);
  reveal.open({ kind: 'chord' }, null);
  actions.closeDetail();
  expect(reveal.detail).toBeNull();
  expect(studio.selected).toBeNull();
});

test('closing any other detail keeps the selected chord', async () => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();
  const { actions } = controls(link, studio, conductor, reveal);

  studio.select(1);
  reveal.open({ kind: 'key' }, null);
  actions.closeDetail();
  expect(reveal.detail).toBeNull();
  expect(studio.selected).toBe(1);
});

/** A view with the arpeggiator on its own choice of sound, not the default one. */
function choseArpSound() {
  return gatedView({ arp: { ...DEFAULT_PARTS.arp, on: true, sound: TEST_SOUND.id } });
}

test('a load that ends after Undo of Start again leaves the restored sound alone', async () => {
  const { s, studio, actions, chooser } = choseArpSound();

  studio.startAgain();
  chooser.choose('arp', BIG_SOUND);
  await settle();
  actions.undo();
  s.engine.gate.finish();
  await settle();

  expect(studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(chooser.loads.arp).toBeNull();
});

test('a load still running through any other Undo is applied', async () => {
  const { s, studio, actions, chooser } = choseArpSound();

  chooser.choose('arp', BIG_SOUND);
  await settle();
  actions.clear();
  actions.undo();
  s.engine.gate.finish();
  await settle();

  expect(studio.parts.arp.sound).toBe(BIG_SOUND.id);
});

test.each([
  ['Start again', false],
  ['its Undo', true],
])('%s forgets a bass sound that is still loading', async (_case, undone) => {
  const { s, studio, actions, chooser } = choseArpSound();

  if (undone) studio.startAgain();

  chooser.choose('bass', BIG_SOUND);
  await settle();

  if (undone) actions.undo();
  else actions.startAgain();

  s.engine.gate.finish();
  await settle();

  expect(studio.parts.bass.sound).toBeNull();
  expect(chooser.loads.bass).toBeNull();
});

test('a chosen sound goes to its part', () => {
  const { studio, actions } = stopped();

  actions.choosePartSound('arp', TEST_SOUND.id);
  expect(studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(studio.parts.chords.sound).toBeNull();
  actions.choosePartSound('chords', TEST_SOUND.id);
  expect(studio.parts.chords.sound).toBe(TEST_SOUND.id);
  actions.choosePartSound('bass', TEST_SOUND.id);
  expect(studio.parts.bass.sound).toBe(TEST_SOUND.id);
});

test('a load that ends after Start again lands on no part', async () => {
  const { s, studio, actions, chooser } = choseArpSound();

  chooser.choose('chords', BIG_SOUND);
  chooser.choose('arp', BIG_SOUND);
  await settle();
  actions.startAgain();

  for (const gate of s.engine.gates) gate.finish();

  await settle();
  expect(studio.parts).toEqual(DEFAULT_PARTS);
  expect(chooser.loads).toEqual({ chords: null, arp: null, bass: null });
  expect(studio.undoPoint !== null && holdsParts(studio.undoPoint)).toBe(true);
});

const FULL_TONICS: readonly Degree[] = Array.from({ length: MAX_CHORDS }, () => 1);

test('a chord button on a full progression previews while the loop plays on', async () => {
  const { s, studio, link, conductor } = await playing(FULL_TONICS);
  const { actions } = controls(link, studio, conductor, new Reveal());
  const replaced = vi.spyOn(s.player, 'setSequence');
  const heard = s.engine.played.length;

  actions.tap(chordOn(studio, 5));
  await settle();
  expect(s.engine.played.length).toBeGreaterThan(heard);
  expect(replaced).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(true);
  expect(studio.progression).toHaveLength(FULL_TONICS.length);
});
