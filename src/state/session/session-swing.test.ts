import { describe, expect, it } from 'vitest';

import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_STATE } from '$state/saved';

import { applyIdea } from './idea';
import {
  add,
  clear,
  replaceProgression,
  sessionFrom,
  setMeter,
  setSwing,
  setTempo,
  startAgain,
  undo,
} from './session';
import type { Session } from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);
const swingOf = (session: Session) => session.saved.settings.swing;

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [one],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: null },
  arp: null,
  bass: null,
  drums: { beat: 'boom-bap', seed: 1, bent: [], sound: null },
  swing: 62,
};

describe('setSwing', () => {
  it('keeps the swing with the settings', () => {
    expect(swingOf(start)).toBe(50);
    expect(swingOf(setSwing(start, 58))).toBe(58);
  });

  it('returns the same session for the swing it has', () => {
    expect(setSwing(start, 50)).toBe(start);
  });

  it('leaves the Undo of a replacement of the chords alone', () => {
    const cleared = clear(add(start, one));

    expect(setSwing(cleared, 58).undo).toBe(cleared.undo);
    expect(swingOf(undo(setSwing(cleared, 58)))).toBe(58);
  });

  it('takes away the Undo of an idea, so that the swing stays', () => {
    expect(setSwing(applyIdea(start, IDEA, 'idea'), 58).undo).toBeNull();
  });

  it('is kept through a new tempo and time signature', () => {
    const changed = setMeter(setTempo(setSwing(start, 62), bpm(120)), '3/4');

    expect(swingOf(changed)).toBe(62);
  });
});

describe('the swing when the loop is replaced', () => {
  const swung = setSwing(add(start, one), 58);

  it('stays through Start again, as the tempo does', () => {
    const reset = startAgain(swung);

    expect(reset.saved.progression).toEqual([]);
    expect(swingOf(reset)).toBe(58);
  });

  it.each([
    ['a preset without its style', { scale: 'major', origin: 'Axis' } as const],
    ['Roll chords', null],
  ])('stays through %s', (_what, to) => {
    const four = { degree: 4, borrowed: false, seventh: false } as const;
    const loaded = replaceProgression(swung, [four], to);

    expect(swingOf(loaded)).toBe(58);
    expect(swingOf(undo(loaded))).toBe(58);
  });

  it('is set by an idea, and one Undo brings it back', () => {
    const applied = applyIdea(swung, IDEA, 'idea');

    expect(swingOf(applied)).toBe(62);
    expect(swingOf(undo(applied))).toBe(58);
  });

  it('makes an idea another one when only it differs', () => {
    const once = applyIdea(start, IDEA, 'idea');

    expect(swingOf(applyIdea(once, { ...IDEA, swing: 54 }, 'idea'))).toBe(54);
  });

  it('is what one Undo brings back when only it differs, after the same preset twice', () => {
    const applied = applyIdea(start, IDEA, 'Axis');

    expect(applyIdea(applied, IDEA, 'Axis').saved).toBe(applied.saved);

    const again = applyIdea(setSwing(applied, 66), IDEA, 'Axis');

    expect(swingOf(again)).toBe(62);
    expect(swingOf(undo(again))).toBe(66);
  });
});
