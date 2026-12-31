import { describe, expect, it } from 'vitest';
import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { LoopContent } from '$state/records';
import { DEFAULT_STATE } from '$state/saved';

import { applyIdea } from './idea';
import { openLoop } from './open';
import { setArp, setBass, setChordPart } from './part-changes';
import {
  add,
  move,
  remove,
  select,
  sessionFrom,
  setChordKind,
  setKeyboardOpen,
  setLevel,
  setMeter,
  setScale,
  setShape,
  setTempo,
  setTonic,
  undo,
  type Session,
} from './session';
import { holdsLoop, holdsParts } from './undo';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;

/** A loop whose every setting, chord, part, level and shape is unlike `busy`'s. */
const A: LoopContent = {
  settings: {
    tonic: pitchClass(noteName('F')),
    scale: 'minor',
    meter: '6/8',
    tempo: bpm(90),
    chordKind: 'seventh',
    swing: 58,
  },
  progression: [five, one],
  parts: {
    chords: { ...DEFAULT_PARTS.chords, pattern: 'ballad', sound: soundId('pad') },
    arp: { ...DEFAULT_PARTS.arp, on: true, sound: soundId('pluck'), seed: 7 },
    bass: { ...DEFAULT_PARTS.bass, on: true, sound: soundId('low'), seed: 8 },
    drums: { ...DEFAULT_PARTS.drums, on: true, sound: soundId('dusty-kit') },
    levels: { chords: level(10), arp: level(20), bass: level(30), drums: level(40) },
    shapes: { chords: 'soft', arp: 'short', bass: 'long-tail' },
  },
};

const B: LoopContent = {
  ...A,
  settings: { ...A.settings, tempo: bpm(70) },
  progression: [one, one],
};

function busy(): Session {
  return sessionFrom({
    ...DEFAULT_STATE,
    progression: [one, four, five],
    keyboardOpen: true,
    settings: { ...DEFAULT_STATE.settings, tonic: pitchClass(noteName('D')), meter: '3/4' },
    parts: {
      ...DEFAULT_PARTS,
      levels: { chords: level(50), arp: level(60), bass: level(70), drums: level(80) },
    },
  });
}

const opened = () => openLoop(busy(), 'A', A);

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('G')),
  scale: 'major',
  meter: '4/4',
  tempo: bpm(120),
  chordKind: 'triad',
  progression: [four, four],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: soundId('pad') },
  arp: null,
  bass: null,
  drums: { beat: 'rock', seed: 1, bent: [], sound: null },
  swing: 50,
};

describe('openLoop', () => {
  it('takes every setting, chord and part, and keeps the keyboard as it was', () => {
    const next = openLoop(select(busy(), 1), 'A', A);

    expect(next.saved).toEqual({ ...A, keyboardOpen: true });
    expect(next.selected).toBeNull();
  });

  it('stores copies of the chords', () => {
    const { progression } = opened().saved;

    for (const [i, ref] of progression.entries()) expect(ref).not.toBe(A.progression[i]);
  });

  it('is undone as a whole by one Undo, which counts as a whole loop with parts', () => {
    const next = opened();
    const point = next.undo;
    const restored = undo(next);

    expect(restored.saved).toEqual(busy().saved);
    expect(restored.undo).toBeNull();
    expect(point !== null && holdsLoop(point)).toBe(true);
    expect(point !== null && holdsParts(point)).toBe(true);
  });

  it('keeps the point when another is opened, so Undo gives the loop before the first', () => {
    const first = opened();
    const second = openLoop(first, 'B', B);

    expect(second.saved.progression).toEqual(B.progression);
    expect(second.undo).toBe(first.undo);
    expect(undo(second).saved).toEqual(busy().saved);
  });

  it.each([
    ['the tempo', (s: Session) => setTempo(s, bpm(100))],
    ['a chord', (s: Session) => add(s, four)],
    ['a level', (s: Session) => setLevel(s, 'arp', level(90))],
  ])('after %s changed between, Undo gives the changed loop', (_, change) => {
    const changed = change(opened());
    const second = openLoop(changed, 'B', B);

    expect(undo(second).saved).toEqual(changed.saved);
  });

  it('after New idea between, Undo gives the idea', () => {
    const idea = applyIdea(opened(), IDEA, 'Bright pop');
    const second = openLoop(idea, 'B', B);

    expect(undo(second).saved).toEqual(idea.saved);
  });

  it('compares sounds as saved: a default differs from the sound it stands for', () => {
    const { chords } = DEFAULT_PARTS;
    const parts = { ...DEFAULT_PARTS, chords: { ...chords, sound: soundId('pad') } };
    const before = sessionFrom(DEFAULT_STATE);
    const next = openLoop(before, 'A', { ...DEFAULT_STATE, parts });

    expect(chords.sound).toBeNull();
    expect(next.saved.parts.chords.sound).toBe(soundId('pad'));
    expect(next.undo).not.toBeNull();
  });

  it('changes only the origin when the loop is what is there already', () => {
    const first = opened();
    const again = openLoop(select(first, 0), 'Twin', A);

    expect(again).toEqual({ ...first, selected: 0, origin: 'Twin' });
    expect(again.saved).toBe(first.saved);
    expect(openLoop(first, 'A', A)).toBe(first);
  });
});

const CHANGES: readonly (readonly [string, (s: Session) => Session])[] = [
  ['setLevel of the chords', (s) => setLevel(s, 'chords', level(100))],
  ['setLevel of the arpeggio', (s) => setLevel(s, 'arp', level(100))],
  ['setLevel of the bass', (s) => setLevel(s, 'bass', level(100))],
  ['setShape', (s) => setShape(s, 'arp', 'natural')],
  ['setTempo', (s) => setTempo(s, bpm(100))],
  ['setMeter', (s) => setMeter(s, '4/4')],
  ['setChordKind', (s) => setChordKind(s, 'triad')],
  ['setTonic', (s) => setTonic(s, pitchClass(noteName('A')))],
  ['setScale', (s) => setScale(s, 'lydian')],
  ['setChordPart', (s) => setChordPart(s, { voicing: 'spread' })],
  ['setArp', (s) => setArp(s, { on: false })],
  ['setBass', (s) => setBass(s, { on: false })],
  ['add', (s) => add(s, one)],
  ['remove', (s) => remove(s, 0)],
  ['move', (s) => move(s, 0, 1)],
];

describe('the undo point of an opened loop', () => {
  it.each(CHANGES)('is taken away by %s', (_name, change) => {
    const before = opened();
    const next = change(before);

    expect(next).not.toBe(before);
    expect(next.undo).toBeNull();
  });

  it.each<[string, (s: Session) => Session]>([
    ['select', (s) => select(s, 0)],
    ['setKeyboardOpen', (s) => setKeyboardOpen(s, false)],
  ])('stays after %s', (_name, change) => {
    const before = opened();

    expect(change(before).undo).toBe(before.undo);
  });
});
