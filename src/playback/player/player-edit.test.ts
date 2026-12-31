import { describe, expect, it } from 'vitest';

import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, step } from '$core/time';
import { Am, C, G, TEST_SOUND, loop, loopIn, pitchesOf, rig } from '$playback/fake-engine';

describe('Player.setSequence while playing', () => {
  it('does nothing when stopped', () => {
    const { player, engine, ticker } = rig();

    player.setSequence(loop(C, G), { swing: NO_SWING });

    expect(engine.played).toHaveLength(0);
    expect(ticker.starts).toBe(0);
    expect(player.isPlaying()).toBe(false);
  });

  it('adds a chord without doubling and lets the sounding chord ring on', () => {
    const { player, engine, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.setSequence(loop(C, G, Am), { swing: NO_SWING });
    tickThrough(11.025, 15.1);

    expect(engine.played.filter((n) => n.time > 10.06 && n.time < 12.54)).toEqual([]);
    expect(sounding(11)).toEqual(pitchesOf(C));
    expect(sounding(12)).toEqual(pitchesOf(C));
    expect(sounding(13)).toEqual(pitchesOf(G));
    expect(sounding(15.06)).toEqual(pitchesOf(Am));
    expect(engine.played.filter((n) => Math.abs(n.time - 15.05) < 1e-9)).toHaveLength(3);
  });

  it('shrinks below the playhead: releases the old bar, joins the new one at the next step', () => {
    const { player, at, tickAt, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 15.1);
    at(16);
    player.setSequence(loop(C), { swing: NO_SWING });

    expect(player.currentStep()).toBe(6);
    expect(sounding(15.99)).toEqual(pitchesOf(Am));
    expect(sounding(16.05)).toEqual([]);
    expect(sounding(16.2)).toEqual(pitchesOf(C));
    expect(sounding(17.5)).toEqual(pitchesOf(C));
    tickAt(17.46);
    expect(sounding(17.56)).toEqual(pitchesOf(C));
  });

  it('removes the chord that is sounding, so highlight and sound agree', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.setSequence(loop(G, Am), { swing: NO_SWING });

    expect(sounding(11.05)).toEqual([]);
    expect(sounding(11.2)).toEqual(pitchesOf(G));
    expect(player.currentStep()).toBe(6);
    tickThrough(11.025, 12.6);
    expect(sounding(12.5)).toEqual(pitchesOf(G));
    expect(sounding(12.6)).toEqual(pitchesOf(Am));
  });

  it('keeps the position in the loop when a chord before the playhead goes', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 15.9);
    at(16);
    expect(sounding(16)).toEqual(pitchesOf(Am));
    player.setSequence(loop(G, Am), { swing: NO_SWING });

    expect(player.currentStep()).toBe(6);
    expect(sounding(16.05)).toEqual([]);
    expect(sounding(16.2)).toEqual(pitchesOf(G));
    tickThrough(16.025, 17.4);
    expect(sounding(17)).toEqual(pitchesOf(G));
  });

  it('adds a chord in a later pass without moving the playhead', () => {
    const { player, engine, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 16);
    expect(player.currentStep()).toBe(6);
    player.setSequence(loop(C, G, Am), { swing: NO_SWING });

    expect(player.currentStep()).toBe(6);
    expect(sounding(16.3)).toEqual(pitchesOf(C));
    tickThrough(16.025, 20.1);
    expect(engine.played.filter((n) => n.time > 15.06 && n.time < 17.54)).toEqual([]);
    expect(sounding(17.6)).toEqual(pitchesOf(G));
    expect(sounding(20.1)).toEqual(pitchesOf(Am));
  });

  it('re-hands a chord it cancelled when the sequence is the same', () => {
    const { player, engine, at, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickAt(12.46);
    player.setSequence(loop(C, G), { swing: NO_SWING });

    expect(engine.played).toHaveLength(9);
    expect(sounding(12.56)).toEqual(pitchesOf(G));
  });

  it('stops on an empty sequence', () => {
    const { player, ticker, at, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.setSequence(loop(), { swing: NO_SWING });

    expect(player.isPlaying()).toBe(false);
    expect(ticker.stops).toBe(1);
    expect(sounding(11.2)).toEqual([]);
  });

  it('stops when the new sequence needs a sound that is not loaded', () => {
    const { player, engine, at } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    engine.unload(TEST_SOUND.id);
    at(11);
    player.setSequence(loop(G, C), { swing: NO_SWING });

    expect(player.isPlaying()).toBe(false);
  });

  it('swaps the loop before the first step, with no old chord', () => {
    const { player, at, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(10.01);
    player.setSequence(loop(G, C), { swing: NO_SWING });

    expect(sounding(10.06)).toEqual(pitchesOf(G));
  });

  it('follows a chord removed before the sounding one without releasing it', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 15.5);
    player.setSequence(loop(G, Am), {
      follow: (position) => (position === 34 ? step(18) : null),
      swing: NO_SWING,
    });

    expect(sounding(15.51)).toEqual(pitchesOf(Am));
    expect(player.currentStep()).toBe(18);
    tickThrough(15.525, 17.6);
    expect(sounding(17.5)).toEqual(pitchesOf(Am));
    expect(sounding(17.6)).toEqual(pitchesOf(G));
  });

  it('follows the sounding chord when it moves', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setSequence(loop(G, C, Am), {
      follow: (position) => (position === 6 ? step(22) : null),
      swing: NO_SWING,
    });

    expect(sounding(11.05)).toEqual(pitchesOf(C));
    expect(player.currentStep()).toBe(22);
    tickThrough(11.025, 12.6);
    expect(sounding(12.5)).toEqual(pitchesOf(C));
    expect(sounding(12.6)).toEqual(pitchesOf(Am));
  });

  it('cuts the chord short when the bar gets shorter under it', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 10.4);
    player.setSequence(loopIn('3/4', C, G), { follow: (position) => position, swing: NO_SWING });
    tickThrough(10.425, 12);

    expect(sounding(10.55)).toEqual(pitchesOf(C));
    expect(sounding(11.9)).toEqual(pitchesOf(C));
    expect(sounding(11.95)).toEqual(pitchesOf(G));
  });

  it('lets the chord ring into the longer bar', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loopIn('3/4', C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 10.4);
    player.setSequence(loop(C, G), { follow: (position) => position, swing: NO_SWING });
    tickThrough(10.425, 12.6);

    expect(sounding(12.2)).toEqual(pitchesOf(C));
    expect(sounding(12.6)).toEqual(pitchesOf(G));
  });

  it('keeps the old behaviour when follow has no answer', () => {
    const { player, at, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    at(16);
    player.setSequence(loop(G, Am), { follow: () => null, swing: NO_SWING });

    expect(player.currentStep()).toBe(6);
    expect(sounding(16.05)).toEqual([]);
    expect(sounding(16.2)).toEqual(pitchesOf(G));
  });

  it('keeps the joined chord when an unchanged bar follows a changed one within a step', () => {
    const { player, at, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G, Am), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 11);
    player.setSequence(loop(G, G, Am), { swing: NO_SWING });
    at(11.05);
    player.setSequence(loop(G, G, Am, C), { swing: NO_SWING });
    tickThrough(11.05, 12.2);

    expect(sounding(11.1)).toEqual([]);
    expect(sounding(11.5)).toEqual(pitchesOf(G));
  });
});
