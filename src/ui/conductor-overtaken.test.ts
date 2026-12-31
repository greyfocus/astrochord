import { expect, test, vi } from 'vitest';
import { NO_SWING } from '$core/swing';
import { TEST_BASS, TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { playing, settle } from './app-fixtures';
import { chordOn, controls, deferLoadOf, stopped } from './conductor-fixtures';
import { failLoadOf, failLoadsOf, idea } from './conductor-idea-fixtures';
import { Reveal } from './reveal.svelte.js';

test.each(['tap', 'hearChord'] as const)(
  'a %s still waiting for its sound is not struck over the new loop',
  async (act) => {
    const { s, studio, conductor } = await playing();
    const preview = vi.spyOn(s.player, 'preview');

    s.engine.unload(TEST_SOUND_2.id);

    const finish = deferLoadOf(s, TEST_SOUND_2.id);

    studio.setChordPart({ sound: TEST_SOUND_2.id });
    conductor[act](chordOn(studio, 4));
    studio.applyIdea(idea());
    conductor.loopReplaced();
    await settle();
    finish();
    await settle();
    expect(preview).not.toHaveBeenCalled();
    expect(conductor.playing).toBe(true);
  },
);

test('a pair still waiting for its sound neither strikes nor stops the new loop', async () => {
  const { s, studio, link, conductor } = await playing();
  const { actions } = controls(link, studio, conductor, new Reveal());
  const preview = vi.spyOn(s.player, 'preview');

  // The chord part is off, so its sound was never needed.
  studio.setArp({ on: true });
  studio.setChordPart({ on: false });
  conductor.partsChanged();
  studio.select(1);
  s.engine.unload(TEST_SOUND.id);

  const finish = deferLoadOf(s, TEST_SOUND.id);

  actions.hearPair(chordOn(studio, 1));
  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  await settle();
  finish();
  await settle();
  expect(preview).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(true);
  expect(conductor.playing).toBe(true);
});

test('the new loop plays on when the sound of an overtaken tap fails', async () => {
  const { s, studio, conductor } = await playing();
  const fail = failLoadOf(s, TEST_SOUND_2.id);

  studio.setChordPart({ sound: TEST_SOUND_2.id });
  conductor.tap(chordOn(studio, 4));
  studio.applyIdea(idea());
  conductor.loopReplaced();
  await fail();
  expect(s.player.isPlaying()).toBe(true);
  expect(conductor.playing).toBe(true);
});

test('a Play waiting for a sound the new idea does not need starts the idea when it fails', async () => {
  const { s, studio, conductor } = stopped();
  const fail = failLoadOf(s, TEST_SOUND.id);
  const play = vi.spyOn(s.player, 'play');

  conductor.toggle();
  await settle();
  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  await fail();
  expect(play).toHaveBeenCalledExactlyOnceWith(studio.sequence, studio.settings.tempo, NO_SWING);
  expect(conductor.playing).toBe(true);
});

test('a Play gives up after one try when the failed sound is still needed', async () => {
  const { s, conductor } = stopped();
  const fail = failLoadOf(s, TEST_SOUND.id);
  const load = vi.spyOn(s.engine, 'load');
  const play = vi.spyOn(s.player, 'play');

  conductor.toggle();
  await fail();
  await fail();
  expect(load).toHaveBeenCalledExactlyOnceWith(TEST_SOUND.id);
  expect(play).not.toHaveBeenCalled();
});

test('an overtaken tap does not stop a loop that needs none of the sounds that failed', async () => {
  const { s, studio, conductor } = await playing();
  const fail = failLoadsOf(s, [TEST_SOUND_2.id, TEST_BASS.id]);

  studio.setChordPart({ sound: TEST_SOUND_2.id });
  conductor.tap(chordOn(studio, 4));
  studio.applyIdea(idea(TEST_BASS.id));
  conductor.loopReplaced();
  // Twice: the tap asks again once the idea has added a sound to what it waits for.
  await fail(TEST_SOUND_2.id);
  await fail(TEST_SOUND_2.id);
  studio.applyIdea(idea(TEST_SOUND.id));
  conductor.loopReplaced();
  await fail(TEST_BASS.id);
  expect(s.player.isPlaying()).toBe(true);
  expect(conductor.playing).toBe(true);
});
