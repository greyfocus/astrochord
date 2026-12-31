import { expect, test, vi } from 'vitest';
import { PARTS } from '$core/arrangement';
import type { Degree } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import { MAX_CHORDS } from '$state/progression';
import { holdsParts } from '$state/session';
import { TEST_SOUND } from '$playback/fake-engine';
import type { Actions } from './actions.js';
import { IN_BAR_2, minorRiff, playing, settle } from './app-fixtures';
import { BIG_SOUND, chordOn, controls, gatedView, stopped, mixOf } from './conductor-fixtures';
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
  expect(chooser.loads).toEqual({ chords: null, arp: null, bass: null, drums: null });
  expect(studio.undoPoint !== null && holdsParts(studio.undoPoint)).toBe(true);
});

test('with the switch off a preset leaves a running download to be applied', async () => {
  const { s, studio, link, conductor } = choseArpSound();
  const reveal = new Reveal();

  reveal.presetStyled = false;

  const { actions, chooser } = controls(link, studio, conductor, reveal);

  chooser.choose('arp', BIG_SOUND);
  await settle();
  actions.loadPreset(minorRiff());
  s.engine.gate.finish();
  await settle();

  expect(studio.parts.arp.sound).toBe(BIG_SOUND.id);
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

test('a new idea forgets a download of each part, and one that ends afterwards changes nothing', async () => {
  const { s, studio, actions, chooser } = choseArpSound();

  for (const part of PARTS) chooser.choose(part, BIG_SOUND);

  await settle();
  actions.newIdea();

  const { parts } = studio;

  expect(chooser.loads).toEqual({ chords: null, arp: null, bass: null, drums: null });

  for (const gate of s.engine.gates) gate.finish();

  await settle();
  expect(studio.parts).toBe(parts);
});

test('a new idea closes an open chord card', async () => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();
  const { actions } = controls(link, studio, conductor, reveal);

  studio.select(1);
  reveal.open({ kind: 'chord' }, null);
  actions.newIdea();
  expect(reveal.detail).toBeNull();
  expect(studio.selected).toBeNull();
});

test('a new idea leaves a part’s notes open', async () => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();
  const { actions } = controls(link, studio, conductor, reveal);

  reveal.open({ kind: 'part', part: 'bass', side: 'notes' }, null);
  actions.newIdea();
  expect(reveal.detail).toEqual({ kind: 'part', part: 'bass', side: 'notes' });
});

/** C G playing, stopped in bar 2, with the conductor's two ways of changing the loop watched. */
async function watched() {
  const { s, studio, link, conductor } = await playing();
  const { actions } = controls(link, studio, conductor, new Reveal());

  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);

  const anew = vi.spyOn(conductor, 'loopReplaced');
  const inPlace = vi.spyOn(conductor, 'arrangementChanged');

  return { s, studio, actions, anew, inPlace };
}

test('a new idea, and its Undo, start the loop again from its first bar at its tempo', async () => {
  const { s, studio, actions, anew, inPlace } = await watched();
  const { tempo, swing } = studio.settings;
  const replace = vi.spyOn(s.player, 'replace');

  actions.newIdea();
  expect(anew).toHaveBeenCalledOnce();
  expect(studio.settings.tempo).not.toBe(tempo);
  await vi.waitFor(() => {
    const { sequence, settings } = studio;

    expect(replace).toHaveBeenLastCalledWith(sequence, settings.tempo, swing, mixOf(studio));
  });

  actions.undo();
  expect(anew).toHaveBeenCalledTimes(2);
  await vi.waitFor(() => {
    expect(replace).toHaveBeenLastCalledWith(studio.sequence, tempo, swing, mixOf(studio));
  });
  expect(replace).toHaveBeenCalledTimes(2);
  expect(inPlace).not.toHaveBeenCalled();
});

const WHOLE_LOOPS: readonly [string, (actions: Actions) => void][] = [
  [
    'a style’s new idea',
    (actions) => {
      actions.newStyleIdea('jazz');
    },
  ],
  [
    'a preset in its style',
    (actions) => {
      actions.loadPreset(minorRiff());
    },
  ],
];

test.each(WHOLE_LOOPS)('%s and its Undo start the loop again', async (_, change) => {
  const { actions, anew, inPlace } = await watched();

  change(actions);
  actions.undo();
  expect(anew).toHaveBeenCalledTimes(2);
  expect(inPlace).not.toHaveBeenCalled();
});

test.each(WHOLE_LOOPS)('%s forgets a download of each part', async (_, change) => {
  const { s, studio, actions, chooser } = choseArpSound();

  for (const part of PARTS) chooser.choose(part, BIG_SOUND);

  await settle();
  change(actions);

  const { parts } = studio;

  expect(chooser.loads).toEqual({ chords: null, arp: null, bass: null, drums: null });

  for (const gate of s.engine.gates) gate.finish();

  await settle();
  expect(studio.parts).toBe(parts);
});

test.each([
  [
    'Roll chords',
    (actions: Actions) => {
      actions.rollProgression();
    },
  ],
  [
    'Clear',
    (actions: Actions) => {
      actions.clear();
    },
  ],
])('%s and its Undo change the loop where it stands', async (_, change) => {
  const { actions, anew, inPlace } = await watched();

  change(actions);
  actions.undo();
  expect(inPlace).toHaveBeenCalledTimes(2);
  expect(anew).not.toHaveBeenCalled();
});

test.each([
  [
    'a preset with its style off',
    (actions: Actions) => {
      actions.loadPreset(minorRiff());
    },
  ],
  [
    'Roll chords',
    (actions: Actions) => {
      actions.rollProgression();
    },
  ],
])('%s leaves the drums alone', async (_what, change) => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();

  reveal.presetStyled = false;

  const { actions } = controls(link, studio, conductor, reveal);

  studio.setDrums({ beat: 'funk', bent: [{ drum: 'kick', hits: 5, rotate: 0 }] });

  const { drums } = studio.parts;

  change(actions);
  expect(studio.parts.drums).toBe(drums);
});
