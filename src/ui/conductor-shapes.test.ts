/** A part's shape on its way to the player (ADR 0032). */
import { expect, test, vi } from 'vitest';

import { envelopeOf, level } from '$core/sound';
import type { Envelope, Shape, SoundInfo } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { bpm, seconds } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import type { StruckNote } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';

import { IN_BAR_2, playing, rigOf, settle, setup } from './app-fixtures';
import { chordOn, controls, stopped } from './conductor-fixtures';
import { AFTER_STEP, idea, waitingForSound } from './conductor-idea-fixtures';
import { Reveal, stillHolds } from './reveal.svelte.js';

const CUSTOM: Envelope = {
  attack: seconds(0.02),
  decay: seconds(0.5),
  sustain: 0.4,
  release: seconds(2),
};
const ARP_ON = { ...DEFAULT_PARTS.arp, on: true };

/** The envelopes of a channel's notes, each once. */
const envelopes = (notes: readonly StruckNote[], channel: StruckNote['channel']) => [
  ...new Set(notes.filter((n) => n.channel === channel).map((n) => JSON.stringify(n.envelope))),
];

const only = (shape: Shape, sound: SoundInfo) => [
  JSON.stringify(envelopeOf(shape, sound.envelope)),
];

test('shapes set before the first Play hold from the first note', async () => {
  const { s, conductor, actions } = stopped([1, 5], { arp: ARP_ON });

  actions.changeShape('chords', 'long-tail');
  actions.changeShape('arp', CUSTOM);
  conductor.toggle();
  await settle();
  s.tickThrough(0, 0.5);

  expect(envelopes(s.engine.struck, 'chords')).toEqual(only('long-tail', TEST_SOUND));
  expect(envelopes(s.engine.struck, 'arp')).toEqual(only(CUSTOM, TEST_SOUND_2));
});

test('a shape set while audio was gone holds from the first note of its new player', async () => {
  const { s, link, conductor, actions } = stopped([1, 5]);
  const fresh = setup();

  conductor.toggle();
  await settle();
  conductor.toggle();
  s.connectAudio.mockResolvedValue(rigOf(fresh));
  s.wake.mockResolvedValue(false);
  await link.get();
  actions.changeShape('chords', 'short');
  conductor.toggle();
  await settle();
  fresh.tickThrough(0, 0.5);

  expect(link.rig?.player).toBe(fresh.player);
  expect(envelopes(fresh.engine.struck, 'chords')).toEqual(only('short', TEST_SOUND));
});

test('a shape changed while playing reaches the player once and arranges nothing again', async () => {
  const { s, studio, link, conductor } = await playing();
  const { actions } = controls(link, studio, conductor, new Reveal());
  const setShapes = vi.spyOn(s.player, 'setShapes');
  const setSequence = vi.spyOn(s.player, 'setSequence');
  const { sequence } = studio;

  actions.changeShape('chords', 'soft');
  actions.changeShape('chords', 'soft');

  expect(setShapes).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_PARTS.shapes, chords: 'soft' });
  expect(setSequence).not.toHaveBeenCalled();
  expect(studio.sequence).toBe(sequence);
});

test.each([true, false])(
  'a tapped chord, an inserted one, one heard alone and a pair have the chord part’s shape, with it on: %s',
  async (on) => {
    const { s, studio, conductor, actions } = stopped([1, 5], {
      chords: { ...DEFAULT_PARTS.chords, on },
    });
    const preview = vi.spyOn(s.player, 'preview');

    actions.changeShape('chords', CUSTOM);
    conductor.tap(chordOn(studio, 4));
    await settle();
    conductor.insert(chordOn(studio, 6).ref);
    await settle();
    conductor.hearChord(chordOn(studio, 4));
    await settle();
    conductor.hearPair(chordOn(studio, 4));
    await settle();

    expect(preview.mock.calls.map(([, , shape]) => shape)).toEqual([
      CUSTOM,
      CUSTOM,
      CUSTOM,
      CUSTOM,
    ]);
  },
);

test('a preview keeps the shape it was asked for with while its sound loads', async () => {
  const { s, studio, conductor, actions } = stopped([1, 5]);
  const preview = vi.spyOn(s.player, 'preview');

  conductor.tap(chordOn(studio, 4));
  actions.changeShape('chords', 'soft');
  await settle();

  expect(preview).toHaveBeenCalledOnce();
  expect(preview.mock.calls[0]?.[2]).toBe('natural');
});

test('an idea waiting for its sound leaves the old loop its shapes, and brings its own', async () => {
  const { s, studio, link, conductor, replace, arrive } = await waitingForSound();
  const { actions } = controls(link, studio, conductor, new Reveal());

  actions.changeShape('chords', 'long-tail');

  const setShapes = vi.spyOn(s.player, 'setShapes');

  studio.applyIdea(idea(TEST_SOUND_2.id, bpm(75)));
  conductor.loopReplaced();
  await settle();
  // Changed again while the idea waits: it goes with the idea.
  actions.changeShape('bass', 'short');
  await settle();
  expect(setShapes).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();

  await arrive();
  expect(replace).toHaveBeenCalledExactlyOnceWith(studio.sequence, 75, NO_SWING, {
    levels: studio.parts.levels,
    shapes: { ...DEFAULT_PARTS.shapes, bass: 'short' },
  });
  s.tickThrough(IN_BAR_2, IN_BAR_2 + AFTER_STEP);

  const struck = s.engine.struck.filter((n) => n.sound === TEST_SOUND_2.id);

  expect(envelopes(struck, 'chords')).toEqual(only('natural', TEST_SOUND_2));
});

test('the Undo of an idea brings the old shapes with the old loop', async () => {
  const { s, studio, link, conductor } = await playing();
  const { actions } = controls(link, studio, conductor, new Reveal());

  actions.changeShape('chords', CUSTOM);
  studio.applyIdea(idea());
  conductor.loopReplaced();

  const replace = vi.spyOn(s.player, 'replace');

  actions.undo();

  expect(replace).toHaveBeenCalledExactlyOnceWith(
    studio.sequence,
    studio.settings.tempo,
    NO_SWING,
    {
      levels: studio.parts.levels,
      shapes: { ...DEFAULT_PARTS.shapes, chords: CUSTOM },
    },
  );
});

test('the line after an idea goes when a shape changes, and stays when a level does', async () => {
  const { studio, link, conductor } = await playing();
  const reveal = new Reveal();
  const { actions } = controls(link, studio, conductor, reveal);
  const holds = () => reveal.loaded !== null && stillHolds(reveal.loaded, studio);

  actions.newIdea();
  expect(holds()).toBe(true);
  actions.changeLevel('chords', level(50));
  expect(holds()).toBe(true);
  actions.changeShape('chords', 'soft');
  expect(holds()).toBe(false);
});
