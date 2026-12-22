import { expect, test, vi } from 'vitest';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { Reveal } from './reveal.svelte.js';
import { BAR, IN_BAR_2, deferLoads, finishLoads, playing, settle } from './app-fixtures';
import { chordOn, controls, deferLoadOf, sorted, stopped } from './conductor-fixtures';

const HALF_BAR = BAR / 2;
const A_LITTLE = 0.05;
const EPSILON = 1e-9;

test('inserting before the playing bar keeps its chord under a moved playhead and previews the new chord', async () => {
  const { s, studio, link, conductor } = await playing([1, 4, 5]);
  const actions = controls(link, studio, conductor, new Reveal()).actions;
  const preview = vi.spyOn(s.player, 'preview');

  studio.select(0);
  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
  actions.insert(chordOn(studio, 6).ref);
  conductor.poll();
  expect(conductor.currentBar).toBe(2);
  expect(studio.chords[2]?.symbol).toBe('F');
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  expect(sorted(preview.mock.calls[0]?.[0].events)).toEqual(sorted(studio.voicings[1]));

  // The loop's F rings on under the preview of Am (a shared pitch is struck again by the preview).
  const during = IN_BAR_2 + START_DELAY + A_LITTLE;
  const both = [...(studio.voicings[1] ?? []), ...(studio.voicings[2] ?? [])];

  s.tickThrough(IN_BAR_2, during);
  expect([...new Set(s.sounding(during))]).toEqual([...new Set(sorted(both))]);
});

test('hearing a pair while playing stops the loop, then strikes each chord for half a bar', async () => {
  const { s, studio, link, conductor } = await playing();

  studio.select(1);

  const actions = controls(link, studio, conductor, new Reveal()).actions;

  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);

  const played = s.engine.played.length;
  const pair = actions.hearPair(chordOn(studio, 1));

  expect(pair.map(sorted)).toEqual([
    [67, 71, 74],
    [67, 72, 76],
  ]);
  await vi.waitFor(() => {
    expect(s.engine.played.length).toBeGreaterThan(played);
  });
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
  expect(conductor.currentBar).toBeNull();

  const notes = s.engine.played.slice(played);
  const start = IN_BAR_2 + START_DELAY;

  const at = (time: number) => sorted(notes.filter((n) => Math.abs(n.time - time) < EPSILON));

  expect(notes).toHaveLength(pair.flat().length);
  expect(at(start)).toEqual(sorted(pair[0]));
  expect(at(start + HALF_BAR)).toEqual(sorted(pair[1]));
  expect(s.sounding(start + HALF_BAR + A_LITTLE)).toEqual(sorted(pair[1]));
});

test('hearing a pair before its sound is loaded loads it first', async () => {
  const { s, studio, actions } = stopped();
  const load = vi.spyOn(s.engine, 'load');
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  actions.hearPair(chordOn(studio, 1));
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  expect(load).toHaveBeenCalledWith(TEST_SOUND.id);
  expect(load.mock.invocationCallOrder[0]).toBeLessThan(preview.mock.invocationCallOrder[0] ?? 0);
});

test('a second pair asked for before the first one loads is the only one heard', async () => {
  const { s, studio, actions } = stopped();
  const finish = deferLoads(s);
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  actions.hearPair(chordOn(studio, 1));

  const second = actions.hearPair(chordOn(studio, 6));

  await finishLoads(finish);
  expect(preview).toHaveBeenCalledOnce();
  expect(sorted(preview.mock.calls[0]?.[0].events)).toEqual(sorted(second.flat()));
});

test('a second pair cancels the rest of the first', async () => {
  const { s, studio, actions } = stopped();
  const preview = vi.spyOn(s.player, 'preview');

  actions.hearPair(chordOn(studio, 1));
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  s.at(A_LITTLE);

  const second = actions.hearPair(chordOn(studio, 6));

  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledTimes(2);
  });
  expect(s.sounding(START_DELAY + HALF_BAR + A_LITTLE / 2)).toEqual(sorted(second[0]));
});

test('Play while a pair sounds cancels the rest of the pair', async () => {
  const { s, studio, conductor, actions } = stopped();
  const preview = vi.spyOn(s.player, 'preview');

  actions.hearPair(chordOn(studio, 1));
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  s.at(A_LITTLE);
  conductor.toggle();
  await vi.waitFor(() => {
    expect(s.player.isPlaying()).toBe(true);
  });

  const later = START_DELAY + HALF_BAR + A_LITTLE * 2;

  s.tickThrough(A_LITTLE, later);
  expect(s.sounding(later)).toEqual(sorted(studio.voicings[0]));
});

test('a Play still waiting for its sound when a pair is asked for never starts', async () => {
  const { s, studio, conductor, actions } = stopped();
  const finish = deferLoads(s);
  const play = vi.spyOn(s.player, 'play');
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  conductor.toggle();
  actions.hearPair(chordOn(studio, 1));
  await finishLoads(finish);
  expect(play).not.toHaveBeenCalled();
  expect(preview).toHaveBeenCalledOnce();
});

test('Play pressed while a pair waits for its sound plays the loop, and the pair never sounds', async () => {
  const { s, studio, conductor, actions } = stopped();
  const finish = deferLoads(s);
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  actions.hearPair(chordOn(studio, 1));
  conductor.toggle();
  await finishLoads(finish);
  expect(s.player.isPlaying()).toBe(true);
  expect(conductor.playing).toBe(true);
  expect(preview).not.toHaveBeenCalled();
});

test('Add right after Hear the pair cancels the second chord before the preview', async () => {
  const { s, studio, actions } = stopped();
  const preview = vi.spyOn(s.player, 'preview');

  actions.hearPair(chordOn(studio, 1));
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  s.at(A_LITTLE);
  actions.insert(chordOn(studio, 1).ref);
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledTimes(2);
  });
  expect(s.sounding(START_DELAY + HALF_BAR + A_LITTLE / 2)).toEqual(sorted(studio.voicings[2]));
});

test('a tap still waiting for its sound when a pair is asked for plays nothing', async () => {
  const { s, studio, conductor, actions } = stopped();
  const finish = deferLoads(s);
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  conductor.tap(chordOn(studio, 4));

  const pair = actions.hearPair(chordOn(studio, 1));

  await finishLoads(finish);
  expect(preview).toHaveBeenCalledOnce();
  expect(sorted(preview.mock.calls[0]?.[0].events)).toEqual(sorted(pair.flat()));
});

test('an insert whose sound loads after a waiting swap keeps its preview', async () => {
  const { s, studio, link, conductor } = await playing();
  const actions = controls(link, studio, conductor, new Reveal()).actions;
  const finish = deferLoads(s);
  const preview = vi.spyOn(s.player, 'preview');

  studio.select(1);
  s.tickThrough(0, A_LITTLE);
  s.at(A_LITTLE);
  s.engine.unload(TEST_SOUND_2.id);
  actions.changeArp({ on: true });
  actions.insert(chordOn(studio, 6).ref);
  await finishLoads(finish);
  expect(preview).toHaveBeenCalledOnce();
  expect(s.sounding(A_LITTLE + START_DELAY + A_LITTLE)).toEqual(
    expect.arrayContaining(sorted(studio.voicings[2])),
  );
  expect(conductor.playing).toBe(true);
});

test('a failed load leaves a pair silent and a playing loop alone', async () => {
  const { s, studio, link, conductor } = await playing();

  studio.select(1);

  const actions = controls(link, studio, conductor, new Reveal()).actions;
  const preview = vi.spyOn(s.player, 'preview');

  vi.spyOn(s.engine, 'load').mockRejectedValue(new Error('offline'));

  const pair = actions.hearPair(chordOn(studio, 1));

  await settle();
  expect(pair).toHaveLength(2);
  expect(preview).not.toHaveBeenCalled();
  expect(s.player.isPlaying()).toBe(true);
});

test('nothing explored: no pair is handed over', async () => {
  const { s, studio, actions } = stopped([]);
  const preview = vi.spyOn(s.player, 'preview');

  expect(actions.hearPair(chordOn(studio, 1))).toEqual([]);
  await settle();
  expect(preview).not.toHaveBeenCalled();
});

test('an Add while a pair waits for its sound previews only the added chord', async () => {
  const { s, studio, actions } = stopped();
  const finish = deferLoads(s);
  const preview = vi.spyOn(s.player, 'preview');

  s.engine.unload(TEST_SOUND.id);
  actions.hearPair(chordOn(studio, 1));
  actions.insert(chordOn(studio, 6).ref);
  await finishLoads(finish);
  expect(preview).toHaveBeenCalledOnce();
  expect(sorted(preview.mock.calls[0]?.[0].events)).toEqual(sorted(studio.voicings[2]));
});

test('a chord heard on its own is previewed as How it is built voices it, and added nowhere', async () => {
  const { s, studio, conductor } = stopped();
  const am = chordOn(studio, 6);

  conductor.hearChord(am);
  await settle();

  expect(studio.chords).toHaveLength(2);
  expect(sorted(s.engine.played)).toEqual(sorted(studio.tapVoicing(am)));
});

test('only the latest of two chords heard before the sounds load is played', async () => {
  const { s, studio, conductor } = stopped();
  const finish = deferLoadOf(s, TEST_SOUND.id);

  conductor.hearChord(chordOn(studio, 6));
  conductor.hearChord(chordOn(studio, 4));
  await settle();
  finish();
  await settle();

  expect(sorted(s.engine.played)).toEqual(sorted(studio.tapVoicing(chordOn(studio, 4))));
});
