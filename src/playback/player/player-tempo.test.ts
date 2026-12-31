import { describe, expect, it } from 'vitest';

import { NO_SWING } from '$core/swing';
import { bpm, DEFAULT_TEMPO, step } from '$core/time';
import { Am, C, G, loop, pitchesOf, rig, tap } from '$playback/fake-engine';

const FAST = bpm(120);

describe('Player.setTempo', () => {
  it('keeps the next step in time and speeds up the ones after it', () => {
    const { player, engine, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    tickThrough(11.025, 12.3);

    expect(player.currentStep()).toBe(16);
    expect(sounding(12.3)).toEqual(pitchesOf(G));
    expect(engine.played.filter((n) => Math.abs(n.time - 12.26875) < 1e-9)).toHaveLength(3);
    expect(engine.played.filter((n) => Math.abs(n.time - 11.26875) < 1e-9)).toHaveLength(0);
    expect(sounding(12.2)).toEqual(pitchesOf(C));
    at(11.268);
    expect(player.currentStep()).toBe(7);
    at(11.27);
    expect(player.currentStep()).toBe(8);
  });

  it('reports the step under the playhead before and after the next step', () => {
    const { player, at, tickThrough } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);

    expect(player.currentStep()).toBe(6);
    at(11.2);
    expect(player.currentStep()).toBe(7);
    at(11.27);
    expect(player.currentStep()).toBe(8);
  });

  it('strikes the held chord again once, at the next step, for the rest of its bar', () => {
    const { player, engine, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    tickThrough(11.025, 12.3);

    const struck = engine.played.filter((n) => Math.abs(n.time - 11.14375) < 1e-9);

    expect(struck.map((n) => n.pitch).sort((a, b) => a - b)).toEqual(pitchesOf(C));
    struck.forEach((n) => {
      expect(n.duration).toBeCloseTo((16 - 7) * 0.125, 9);
    });
    expect(sounding(11)).toEqual(pitchesOf(C));
    expect(sounding(11.143)).toEqual(pitchesOf(C));
    expect(sounding(11.144)).toEqual(pitchesOf(C));
    expect(sounding(11.15)).toEqual(pitchesOf(C));
    expect(sounding(12.26)).toEqual(pitchesOf(C));
    expect(sounding(12.27)).toEqual(pitchesOf(G));
  });

  it('releases a preview that sounds, at the next step', () => {
    const { player, engine, at, tickThrough } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.preview(tap(Am), DEFAULT_TEMPO, 'natural');
    at(11.1);
    player.setTempo(FAST);

    const ends = engine.struck.filter((n) => n.channel === 'preview').map((n) => n.end);

    expect(ends).toHaveLength(pitchesOf(Am).length);
    ends.forEach((end) => {
      expect(end).toBeCloseTo(11.14375, 9);
    });
  });

  it('leaves one set of notes after two changes within a step, the last tempo winning', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    at(11.05);
    player.setTempo(bpm(60));
    tickThrough(11.075, 14);

    expect(sounding(11.5)).toEqual(pitchesOf(C));
    expect(sounding(11.15)).toEqual(pitchesOf(C));
    expect(player.currentStep()).toBe(7 + Math.floor((14 - 11.14375) / 0.25));
  });

  it('does nothing when stopped, and a later play uses the tempo it is given', () => {
    const { player, engine, ticker, at } = rig();

    player.setTempo(FAST);
    expect(engine.played).toHaveLength(0);
    expect(ticker.starts).toBe(0);

    at(10);
    player.play(loop(C, G), FAST, NO_SWING);
    at(10.2);
    expect(player.currentStep()).toBe(1);
  });

  it('keeps step 0 where it was when the tempo changes before the first step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(10.01);
    player.setTempo(FAST);
    tickThrough(10.025, 10.3);

    expect(player.currentStep()).toBe(2);
    expect(sounding(10.06)).toEqual(pitchesOf(C));
    expect(sounding(10.175)).toEqual(pitchesOf(C));
    at(10.17);
    expect(player.currentStep()).toBe(0);
    at(10.18);
    expect(player.currentStep()).toBe(1);
  });
});

describe('Player.setTempo followed by another call within the step', () => {
  it('keeps the held chord when an unchanged bar arrives before the next step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    at(11.05);
    player.setSequence(loop(C, G, Am, G), { swing: NO_SWING });
    tickThrough(11.05, 12.2);

    expect(sounding(11.1)).toEqual(pitchesOf(C));
    expect(sounding(11.5)).toEqual(pitchesOf(C));
  });

  it('keeps the held chord when it moves before the next step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    at(11.05);
    player.setSequence(loop(G, C, Am), {
      follow: (position) => (position === 6 ? step(22) : null),
      swing: NO_SWING,
    });
    tickThrough(11.05, 12.2);

    expect(player.currentStep()).toBe(16 + 6 + Math.floor((12.2 - 11.14375) / 0.125) + 1);
    expect(sounding(11.5)).toEqual(pitchesOf(C));
  });

  it('does not strike the sounding step again after a speed-up', () => {
    const { player, engine, at, tickThrough, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 12.55);
    tickAt(12.56);
    player.setTempo(FAST);
    player.setSequence(loop(C, G, Am, G), { swing: NO_SWING });
    tickThrough(12.575, 13);

    expect(engine.played.filter((n) => Math.abs(n.time - 12.58125) < 1e-6)).toEqual([]);
    expect(sounding(12.6)).toEqual(pitchesOf(G));
    expect(sounding(12.8)).toEqual(pitchesOf(G));
    at(12.705);
    expect(player.currentStep()).toBe(16);
    at(12.707);
    expect(player.currentStep()).toBe(17);
  });

  it('silences everything when stopped before the next step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    at(11.01);
    player.stop();

    expect(sounding(11.1)).toEqual([]);
    expect(sounding(11.5)).toEqual([]);
  });

  it('releases the held chord when a changed bar arrives before the next step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setTempo(FAST);
    at(11.01);
    player.setSequence(loop(G, Am), { swing: NO_SWING });
    tickThrough(11.025, 12);

    expect(sounding(11.1)).toEqual([]);
    expect(sounding(11.2)).toEqual(pitchesOf(G));
  });
});
