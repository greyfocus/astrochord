import { expect, test } from 'vitest';
import { DEFAULT_PARTS } from '$state/parts';
import { TEST_SOUND } from '$playback/fake-engine';
import { playing, settle } from './app-fixtures';
import { BIG_SOUND, controls, gatedView, stopped } from './conductor-fixtures';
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

test('a chosen sound goes to its part', () => {
  const { studio, actions } = stopped();

  actions.choosePartSound('arp', TEST_SOUND.id);
  expect(studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(studio.parts.chords.sound).toBeNull();
  actions.choosePartSound('chords', TEST_SOUND.id);
  expect(studio.parts.chords.sound).toBe(TEST_SOUND.id);
});
