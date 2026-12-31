import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { level } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO } from '$core/time';
import {
  Am,
  C,
  G,
  loop,
  loopWithArp,
  pitchesOf,
  rig,
  tap,
  TEST_SOUND,
} from '$playback/fake-engine';

describe('Player.play', () => {
  it('refuses a sound that is not loaded, plays nothing and starts no ticker', () => {
    const { player, engine, ticker, at } = rig({ loaded: false });

    at(10);

    expect(player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING)).toBe('not-loaded');
    expect(engine.played).toHaveLength(0);
    expect(ticker.starts).toBe(0);
    expect(player.isPlaying()).toBe(false);
  });

  it('refuses an empty sequence', () => {
    const { player, ticker } = rig();

    expect(player.play(loop(), DEFAULT_TEMPO, NO_SWING)).toBe('empty');
    expect(ticker.starts).toBe(0);
  });

  it('a loop with bars but no notes plays on in silence', () => {
    const { player, engine, at, tickThrough } = rig();
    const silent = { events: [], length: loop(C).length };

    at(10);

    expect(player.play(silent, DEFAULT_TEMPO, NO_SWING)).toBe('started');
    tickThrough(10.025, 10.4);
    expect(player.isPlaying()).toBe(true);
    const before = player.currentPosition() ?? Infinity;

    tickThrough(10.425, 11);
    expect(player.currentPosition()).toBeGreaterThan(before);
    expect(engine.played).toEqual([]);
  });

  it('hands over the first bar at once, 50 ms after the tap', () => {
    const { player, engine, at } = rig();

    at(10);

    expect(player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING)).toBe('started');
    expect(engine.played).toHaveLength(3);

    for (const note of engine.played) {
      expect(note.time).toBeCloseTo(10.05, 9);
      expect(note.duration).toBeCloseTo(2.5, 9);
    }

    expect(player.isPlaying()).toBe(true);
  });

  it('looks ahead 100 ms: nothing at 12.44, the next chord at 12.46', () => {
    const { player, engine, at, tickAt } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickAt(12.44);
    expect(engine.played).toHaveLength(3);

    tickAt(12.46);
    expect(engine.played).toHaveLength(6);

    for (const note of engine.played.slice(3)) expect(note.time).toBeCloseTo(12.55, 9);
  });

  it('loops, handing each chord over exactly once per bar', () => {
    const { player, engine, at, tickThrough } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10.025, 15);

    expect(engine.played).toHaveLength(9);

    const times = engine.played.map((n) => n.time);

    expect(times.slice(6).every((t) => Math.abs(t - 15.05) < 1e-9)).toBe(true);
  });

  it('does not double a chord repeated in two bars', () => {
    const { player, at, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, C), DEFAULT_TEMPO, NO_SWING);
    tickAt(12.46);

    expect(sounding(12.5)).toEqual(pitchesOf(C));
    expect(sounding(12.55)).toEqual(pitchesOf(C));
    expect(sounding(12.56)).toEqual(pitchesOf(C));
  });

  it('does not play while playing twice, and keeps one ticker', () => {
    const { player, ticker, at, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    ticker.tick();

    expect(ticker.starts - ticker.stops).toBe(1);
    expect(sounding(10.06)).toEqual(pitchesOf(C));
  });
});

describe('Player.preview', () => {
  it('hands a tapped chord over once, half a bar long, with no ticker', () => {
    const { player, engine, ticker, at } = rig();

    at(3);

    expect(player.preview(tap(Am), DEFAULT_TEMPO, 'natural')).toBe('started');
    expect(engine.played).toHaveLength(3);

    for (const note of engine.played) {
      expect(note.time).toBeCloseTo(3.05, 9);
      expect(note.duration).toBeCloseTo(1.25, 9);
    }

    expect(ticker.starts).toBe(0);
    expect(player.isPlaying()).toBe(false);
  });

  it('refuses an unloaded sound or an empty sequence', () => {
    const { player, engine } = rig({ loaded: false });

    expect(player.preview(tap(Am), DEFAULT_TEMPO, 'natural')).toBe('not-loaded');
    expect(rig().player.preview(loop(), DEFAULT_TEMPO, 'natural')).toBe('empty');
    expect(engine.played).toHaveLength(0);
  });

  it('leaves the loop’s same chord ringing when it is tapped', () => {
    const { player, at, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.preview(tap(C), DEFAULT_TEMPO, 'natural');

    expect(sounding(11.1)).toEqual([...pitchesOf(C), ...pitchesOf(C)].sort((a, b) => a - b));
  });

  it('is ended when the loop changes', () => {
    const { player, at, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.preview(tap(C), DEFAULT_TEMPO, 'natural');
    at(11.2);
    player.setSequence(loop(G, C), { swing: NO_SWING });
    tickAt(11.3);

    expect(sounding(11.35)).toEqual(pitchesOf(G));
  });

  it('marks its notes preview, and a loop note with its part', () => {
    const { player, engine, at } = rig();

    at(10);
    player.play(loopWithArp({ degrees: [C], arp: DEFAULT_ARP }), DEFAULT_TEMPO, NO_SWING);

    expect(new Set(engine.played.map((n) => n.channel))).toEqual(new Set(['chords', 'arp']));

    const before = engine.played.length;

    player.preview(tap(C), DEFAULT_TEMPO, 'natural');

    expect(engine.played.slice(before).map((n) => n.channel)).toEqual(
      pitchesOf(C).map(() => 'preview'),
    );
  });

  it('survives an edit made just before it', () => {
    const { player, at, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(11);
    player.setSequence(loop(C, G, Am), { swing: NO_SWING });
    player.preview(tap(Am), DEFAULT_TEMPO, 'natural');

    expect(sounding(11.06)).toEqual([...pitchesOf(C), ...pitchesOf(Am)].sort((a, b) => a - b));
  });
});

describe('Player.stop', () => {
  it('silences what was handed over and stops the ticker', () => {
    const { player, ticker, at, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickAt(12.46);
    at(12.5);
    player.stop();

    expect(ticker.stops).toBe(1);
    expect(sounding(12.51)).toEqual([]);
    expect(sounding(12.6)).toEqual([]);
    expect(player.isPlaying()).toBe(false);
    expect(player.currentStep()).toBeNull();
  });
});

describe('Player.currentStep', () => {
  it('follows the loop from the first step', () => {
    const { player, at } = rig();

    expect(player.currentStep()).toBeNull();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    at(10.01);
    expect(player.currentStep()).toBeNull();
    at(10.05);
    expect(player.currentStep()).toBe(0);
    at(12.55);
    expect(player.currentStep()).toBe(16);
    at(15.05);
    expect(player.currentStep()).toBe(0);
  });
});

describe('Player while the loop runs', () => {
  it('stops when a sound is unloaded during play', () => {
    const { player, engine, ticker, tickAt, at } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    engine.unload(TEST_SOUND.id);

    expect(() => {
      tickAt(10.5);
    }).not.toThrow();
    expect(player.isPlaying()).toBe(false);
    expect(ticker.stops).toBe(1);
  });

  it('skips steps already past after a long gap and joins the sounding chord', () => {
    const { player, engine, at, tickAt, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickAt(13);

    const late = engine.played.slice(3);

    expect(late).toHaveLength(3);

    for (const note of late) {
      expect(note.time).toBeCloseTo(13.01875, 9);
      expect(note.duration).toBeCloseTo(13 * 0.15625, 9);
    }

    expect(sounding(13.1)).toEqual(pitchesOf(G));
    expect(sounding(15.04)).toEqual(pitchesOf(G));
  });

  it('hands nothing over again after a stall in the middle of a bar', () => {
    const { player, engine, at, tickAt, tickThrough, sounding } = rig();

    at(10);
    player.play(loop(C, G), DEFAULT_TEMPO, NO_SWING);
    tickThrough(10, 10.5);

    const before = engine.played.length;

    tickAt(10.68);

    expect(engine.played).toHaveLength(before);
    expect(sounding(10.9)).toEqual(pitchesOf(C));
  });
});

describe('Player.setLevel', () => {
  it("sets its part's gain alone and hands over no note", () => {
    const { player, engine, at } = rig();

    at(10);
    player.play(loopWithArp({ degrees: [C], arp: null }), DEFAULT_TEMPO, NO_SWING);

    const played = engine.played.length;
    const releases = vi.spyOn(engine, 'releaseAll');

    player.setLevel('arp', level(50));

    expect(engine.gainOf('arp')).toBe(0.25);
    expect(engine.gainOf('chords')).toBe(1);
    expect(engine.gainOf('preview')).toBe(1);
    expect(engine.played).toHaveLength(played);
    expect(releases).not.toHaveBeenCalled();
  });
});
