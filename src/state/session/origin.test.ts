import { describe, expect, it } from 'vitest';
import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';

import { applyIdea } from './idea';
import { clearAll } from './clear-all';
import { openLoop } from './open';
import {
  add,
  clear,
  replaceProgression,
  select,
  sessionFrom,
  setLevel,
  setScale,
  setTempo,
  undo,
  type Session,
} from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [five, one],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: soundId('pad') },
  arp: null,
  bass: null,
  drums: { beat: 'rock', seed: 1, bent: [], sound: null },
  swing: 50,
};

const LOOP = {
  settings: DEFAULT_STATE.settings,
  progression: [one],
  parts: DEFAULT_PARTS,
};

const start = sessionFrom({ ...DEFAULT_STATE, progression: [one, five] });
/** A session that something named already, with a selection. */
const named: Session = { ...select(start, 0), origin: 'Old' };

const TRANSITIONS: readonly (readonly [string, (s: Session) => Session, string | null])[] = [
  ['an idea', (s) => applyIdea(s, IDEA, 'Slow ballad'), 'Slow ballad'],
  ['a preset', (s) => replaceProgression(s, [five], { scale: 'minor', origin: 'Axis' }), 'Axis'],
  ['Roll chords', (s) => replaceProgression(s, [five], null), null],
  ['an opened loop', (s) => openLoop(s, 'Mine', LOOP), 'Mine'],
  ['Clear', clear, null],
  ['Clear all', clearAll, null],
];

describe('the origin', () => {
  it('is nothing at first', () => {
    expect(start.origin).toBeNull();
  });

  it.each(TRANSITIONS)(
    'is set by %s, and Undo brings the earlier one back',
    (_, change, origin) => {
      const next = change(named);

      expect(next.origin).toBe(origin);
      expect(undo(next).origin).toBe('Old');
    },
  );

  it.each([
    ['a chord added', (s: Session) => add(s, one)],
    ['a tempo', (s: Session) => setTempo(s, bpm(100))],
    ['a level', (s: Session) => setLevel(s, 'arp', level(30))],
    ['a scale', (s: Session) => setScale(s, 'lydian')],
    ['a selection', (s: Session) => select(s, 1)],
  ])('is kept through %s', (_, edit) => {
    const next = edit(named);

    expect(next).not.toBe(named);
    expect(next.origin).toBe('Old');
  });
});

describe('the origin when the saved state does not change', () => {
  const idea = applyIdea(start, IDEA, 'First');
  const preset = replaceProgression(start, [five], { scale: 'minor', origin: 'First' });
  const loop = openLoop(start, 'First', LOOP);
  const cases: readonly (readonly [string, Session, (s: Session) => Session, string | null])[] = [
    ['an idea', idea, (s) => applyIdea(s, IDEA, 'Next'), 'Next'],
    [
      'a preset',
      preset,
      (s) => replaceProgression(s, [five], { scale: 'minor', origin: 'Next' }),
      'Next',
    ],
    ['Roll chords', preset, (s) => replaceProgression(s, [five], null), null],
    ['an opened loop', loop, (s) => openLoop(s, 'Next', LOOP), 'Next'],
    ['Clear', { ...sessionFrom(DEFAULT_STATE), origin: 'First' }, clear, null],
    ['Clear all', { ...sessionFrom(DEFAULT_STATE), origin: 'First' }, clearAll, null],
  ];

  it.each(cases)('is set by %s', (_, before, change, origin) => {
    const next = change(before);

    expect(next.saved).toBe(before.saved);
    expect(next.undo).toBe(before.undo);
    expect(next.origin).toBe(origin);
  });
});
