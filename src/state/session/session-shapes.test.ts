import { describe, expect, it } from 'vitest';

import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import type { Envelope } from '$core/sound';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm, seconds } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';

import { applyIdea } from './idea';
import { clearAll } from './clear-all';
import { setChordPart } from './part-changes';
import { clear, replaceProgression, sessionFrom, setLevel, setShape, undo } from './session';
import type { Session } from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;

const CUSTOM: Envelope = {
  attack: seconds(0.01),
  decay: seconds(0.7),
  sustain: 0.2,
  release: seconds(1),
};

/** An idea with an arpeggio and no bass. */
const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [five, one],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: soundId('pad') },
  arp: { ...DEFAULT_PARTS.arp, mode: 'converge', sound: soundId('pluck'), seed: 7 },
  bass: null,
  drums: { beat: 'rock', seed: 1, bent: [], sound: null },
  swing: 50,
};

const shapesOf = (session: Session) => session.saved.parts.shapes;

const start = sessionFrom({ ...DEFAULT_STATE, progression: [one, five] });
const shaped = setShape(
  setShape(setShape(start, 'chords', 'soft'), 'arp', CUSTOM),
  'bass',
  'long-tail',
);
const SHAPED = { chords: 'soft', arp: CUSTOM, bass: 'long-tail' };

describe('setShape', () => {
  it('changes one part’s shape and nothing else', () => {
    expect(shapesOf(shaped)).toEqual(SHAPED);
    expect(shaped.saved).toEqual({
      ...start.saved,
      parts: { ...start.saved.parts, shapes: SHAPED },
    });
  });

  it('returns the same session for the same name or an equal envelope', () => {
    expect(setShape(shaped, 'chords', 'soft')).toBe(shaped);
    expect(setShape(shaped, 'arp', { ...CUSTOM })).toBe(shaped);
    expect(setShape(shaped, 'arp', { ...CUSTOM, sustain: 0.21 })).not.toBe(shaped);
  });
});

describe('an idea and the shapes', () => {
  const applied = applyIdea(shaped, IDEA, 'Bright pop');

  it('makes the parts it uses Natural and keeps the shape of one it leaves off', () => {
    expect(shapesOf(applied)).toEqual({ chords: 'natural', arp: 'natural', bass: 'long-tail' });
    expect(
      shapesOf(applyIdea(shaped, { ...IDEA, arp: null, bass: DEFAULT_PARTS.bass }, 'Bright pop')),
    ).toEqual({
      chords: 'natural',
      arp: CUSTOM,
      bass: 'natural',
    });
  });

  it('gives every shape back on Undo', () => {
    expect(shapesOf(undo(applied))).toEqual(SHAPED);
  });

  it('is the same session applied again, unless a shape changed in between', () => {
    expect(applyIdea(applied, IDEA, 'Bright pop')).toBe(applied);

    const again = applyIdea(setShape(applied, 'arp', 'short'), IDEA, 'Bright pop');

    expect(shapesOf(again).arp).toBe('natural');
    expect(shapesOf(undo(again)).arp).toBe('short');
  });

  it('cannot be undone once a shape changed, even to Custom with the same values', () => {
    expect(setLevel(applied, 'arp', level(50)).undo).not.toBeNull();
    expect(setShape(applied, 'bass', 'short').undo).toBeNull();
    expect(setShape(applied, 'chords', CUSTOM).undo).toBeNull();
  });
});

describe('the other replacements and the shapes', () => {
  it('Clear all makes every part Natural, and Undo brings the shapes back', () => {
    const empty = sessionFrom(DEFAULT_STATE);
    const only = setShape(empty, 'bass', 'short');
    const again = clearAll(only);

    expect(clearAll(empty)).toBe(empty);
    expect(shapesOf(again)).toEqual(DEFAULT_PARTS.shapes);
    expect(shapesOf(undo(again)).bass).toBe('short');
    expect(setShape(again, 'arp', 'soft').undo).toBeNull();
  });

  it.each([
    ['Clear', clear],
    // Roll chords, and a preset that leaves the parts alone, replace the chords this way.
    ['Roll chords', (session: Session) => replaceProgression(session, [five, five], null)],
  ])('%s can still be undone after a shape changed, and leaves it', (_, replace) => {
    const next = setShape(replace(shaped), 'chords', 'short');

    expect(next.undo).not.toBeNull();
    expect(undo(next).saved.progression).toEqual([one, five]);
    expect(shapesOf(undo(next))).toEqual({ ...SHAPED, chords: 'short' });
  });

  it('a change to a part’s settings leaves its shape', () => {
    expect(shapesOf(setChordPart(shaped, { voicing: 'spread' }))).toEqual(SHAPED);
  });
});
