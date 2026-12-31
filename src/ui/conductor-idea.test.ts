import { expect, test, vi } from 'vitest';
import { FULL_SWING, NO_SWING } from '$core/swing';
import { bpm, DEFAULT_TEMPO } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { followMeter } from '$state/progression';
import {
  BAR,
  IN_BAR_2,
  deferLoads,
  finishLoads,
  ledPitches,
  playing,
  settle,
} from './app-fixtures';
import { sorted, stopped, mixOf } from './conductor-fixtures';
import { AFTER_STEP, failLoadOf, idea, waitingForSound } from './conductor-idea-fixtures';

const EPSILON = 1e-9;

test('a new idea while playing is handed over in one call and starts from its first bar', async () => {
  const { s, studio, conductor } = await playing();
  const replace = vi.spyOn(s.player, 'replace');
  const setSequence = vi.spyOn(s.player, 'setSequence');
  const setTempo = vi.spyOn(s.player, 'setTempo');

  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);
  studio.applyIdea(idea());
  conductor.loopReplaced();
  expect(replace).toHaveBeenCalledExactlyOnceWith(
    studio.sequence,
    studio.settings.tempo,
    NO_SWING,
    mixOf(studio),
  );
  expect(setSequence).not.toHaveBeenCalled();
  expect(setTempo).not.toHaveBeenCalled();
  s.tickThrough(IN_BAR_2, IN_BAR_2 + AFTER_STEP);
  conductor.poll();
  expect(conductor.currentBar).toBe(0);
  expect(conductor.playing).toBe(true);
});

test('a new idea while stopped starts nothing', async () => {
  const { s, studio, conductor, link } = stopped();
  const replace = vi.spyOn(s.player, 'replace');

  await link.get();
  studio.applyIdea(idea());
  conductor.loopReplaced();
  await settle();
  expect(replace).not.toHaveBeenCalled();
  expect(s.engine.played).toEqual([]);
  expect(conductor.playing).toBe(false);
});

test('the old loop goes on at its own tempo, with no position, until the sound arrives', async () => {
  const { s, studio, conductor, replace, arrive } = await waitingForSound();
  const first = ledPitches(studio.chords, 0);
  const second = ledPitches(studio.chords, 1);
  const nextBar = START_DELAY + 2 * BAR;

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  studio.setTempo(bpm(75));
  conductor.tempoChanged();
  s.tickThrough(IN_BAR_2, IN_BAR_2 + AFTER_STEP);
  expect(replace).not.toHaveBeenCalled();
  expect(s.sounding(IN_BAR_2 + AFTER_STEP)).toEqual(second);
  conductor.poll();
  expect(conductor.position).toBeNull();
  expect(conductor.currentBar).toBeNull();
  expect(conductor.playing).toBe(true);
  s.tickThrough(IN_BAR_2 + AFTER_STEP, nextBar + AFTER_STEP);

  const struck = s.engine.played.filter((n) => Math.abs(n.time - nextBar) < EPSILON);

  expect(sorted(struck)).toEqual(first);

  await arrive();
  expect(replace).toHaveBeenCalledExactlyOnceWith(
    studio.sequence,
    studio.settings.tempo,
    NO_SWING,
    mixOf(studio),
  );
  s.tickThrough(nextBar + AFTER_STEP, nextBar + 2 * AFTER_STEP);
  conductor.poll();
  expect(conductor.currentBar).toBe(0);
});

test('a tempo, meter, part and swing edit while an idea waits are handed over with it, once', async () => {
  const { s, studio, conductor, replace, arrive } = await waitingForSound();
  const setSequence = vi.spyOn(s.player, 'setSequence');
  const setTempo = vi.spyOn(s.player, 'setTempo');

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  studio.setTempo(bpm(75));
  conductor.tempoChanged();
  studio.setMeter('3/4');
  conductor.arrangementChanged(followMeter('4/4', '3/4'));
  studio.setChordPart({ voicing: 'open' });
  conductor.partsChanged();
  studio.setSwing(FULL_SWING);
  conductor.arrangementChanged();
  expect(setTempo).not.toHaveBeenCalled();

  await arrive();
  expect(replace).toHaveBeenCalledExactlyOnceWith(studio.sequence, 75, FULL_SWING, mixOf(studio));
  expect(setSequence).not.toHaveBeenCalled();
  expect(setTempo).not.toHaveBeenCalled();
});

test('an edit that drops the awaited sound hands the idea over at once', async () => {
  const { studio, conductor, replace, arrive } = await waitingForSound();

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  studio.setChordPart({ sound: TEST_SOUND.id });
  conductor.partsChanged();
  expect(replace).toHaveBeenCalledOnce();
  await arrive();
  expect(replace).toHaveBeenCalledOnce();
});

test('Stop then Play while an idea waits plays it once', async () => {
  const { s, studio, conductor, replace, arrive } = await waitingForSound();
  const play = vi.spyOn(s.player, 'play');

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  conductor.toggle();
  conductor.toggle();
  // The Play asks for the sound only once the audio link has answered.
  await settle();
  await arrive();
  expect(play).toHaveBeenCalledOnce();
  expect(replace).not.toHaveBeenCalled();
});

test('a sound that arrives after Stop and Play does not start the loop over', async () => {
  const { s, studio, conductor, replace, arrive } = await waitingForSound();
  const play = vi.spyOn(s.player, 'play');

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  conductor.toggle();
  studio.setChordPart({ sound: TEST_SOUND.id });
  conductor.partsChanged();
  conductor.toggle();
  await settle();
  expect(play).toHaveBeenCalledOnce();
  await arrive();
  expect(play).toHaveBeenCalledOnce();
  expect(replace).not.toHaveBeenCalled();
});

test('a waiting idea is dropped with a player stopped from outside', async () => {
  const { s, studio, conductor } = await waitingForSound();
  const setTempo = vi.spyOn(s.player, 'setTempo');

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  s.player.stop();
  conductor.tempoChanged();
  expect(setTempo).toHaveBeenCalledOnce();
});

test('only the second of two ideas is handed over', async () => {
  const { studio, conductor, replace, arrive } = await waitingForSound();

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  studio.applyIdea(idea(TEST_SOUND_2.id, bpm(70)));
  conductor.loopReplaced();
  await arrive();
  expect(replace).toHaveBeenCalledExactlyOnceWith(studio.sequence, 70, NO_SWING, mixOf(studio));
});

test('a waiting idea whose sound fails stops the player', async () => {
  const { s, studio, conductor } = await playing();
  const replace = vi.spyOn(s.player, 'replace');
  const fail = failLoadOf(s, TEST_SOUND_2.id);

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  await fail();
  expect(replace).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
});

test('a Play still waiting plays the idea, at its tempo', async () => {
  const { s, studio, conductor } = stopped();
  const finish = deferLoads(s);
  const play = vi.spyOn(s.player, 'play');

  s.engine.unload(TEST_SOUND.id);
  conductor.toggle();
  await settle();
  studio.applyIdea(idea());
  conductor.loopReplaced();
  await finishLoads(finish);
  expect(play).toHaveBeenCalledExactlyOnceWith(studio.sequence, 140, NO_SWING);
});

test('a Play still waiting is let go by the Undo to an empty progression', async () => {
  const { s, studio, conductor } = stopped([]);
  const finish = deferLoads(s);
  const play = vi.spyOn(s.player, 'play');

  s.engine.unload(TEST_SOUND.id);
  studio.applyIdea(idea());
  conductor.toggle();
  await settle();
  studio.undo();
  conductor.loopReplaced();
  studio.add({ degree: 1, borrowed: false, seventh: false });
  conductor.arrangementChanged();
  await finishLoads(finish);
  expect(play).not.toHaveBeenCalled();
});

test('the Undo of an idea hands over the first loop at its tempo', async () => {
  const { s, studio, conductor } = await playing();
  const first = studio.sequence;

  studio.applyIdea(idea());
  conductor.loopReplaced();

  const replace = vi.spyOn(s.player, 'replace');

  studio.undo();
  conductor.loopReplaced();
  expect(replace).toHaveBeenCalledExactlyOnceWith(first, DEFAULT_TEMPO, NO_SWING, mixOf(studio));
});

test('the Undo of an idea to an empty progression stops', async () => {
  const { s, studio, conductor } = stopped([]);

  studio.applyIdea(idea());
  conductor.loopReplaced();
  conductor.toggle();
  await settle();
  expect(s.player.isPlaying()).toBe(true);
  studio.undo();
  conductor.loopReplaced();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
});

test('a Play after the player was stopped from outside is not started over', async () => {
  const { s, studio, conductor, replace, arrive } = await waitingForSound();
  const play = vi.spyOn(s.player, 'play');

  studio.applyIdea(idea(TEST_SOUND_2.id));
  conductor.loopReplaced();
  s.player.stop();
  studio.setChordPart({ sound: TEST_SOUND.id });
  conductor.toggle();
  await settle();
  expect(play).toHaveBeenCalledOnce();
  await arrive();
  expect(replace).not.toHaveBeenCalled();
});
