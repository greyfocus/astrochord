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
import { setArp, setBass, setChordPart, setDrums } from './part-changes';
import {
  add,
  clear,
  insert,
  move,
  remove,
  replaceProgression,
  select,
  setChordKind,
  setKeyboardOpen,
  setLevel,
  setMeter,
  setScale,
  setTempo,
  setTonic,
  undo,
  type Session,
} from './session';
import { holdsLoop, holdsParts } from './undo';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [five, four],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: soundId('pad') },
  arp: { ...DEFAULT_PARTS.arp, mode: 'converge', rate: '1/16', sound: soundId('pluck'), seed: 7 },
  bass: { ...DEFAULT_PARTS.bass, pattern: 'octaves', sound: soundId('low'), seed: 8 },
  drums: { beat: 'bossa', seed: 9, bent: [], sound: soundId('brush') },
  swing: 54,
};

/** Every setting unlike the idea's, and each part and level unlike the idea's and the default. */
function busy(): Session {
  const saved = {
    ...DEFAULT_STATE,
    progression: [one, four, five],
    settings: {
      tonic: pitchClass(noteName('D')),
      scale: 'dorian',
      meter: '3/4',
      tempo: bpm(120),
      chordKind: 'seventh',
      swing: 58,
    },
    parts: {
      chords: {
        on: false,
        voicing: 'open',
        voiceLeading: false,
        pattern: 'pulse',
        strum: 'slow',
        sound: soundId('gone'),
        seed: 3,
      },
      arp: {
        ...DEFAULT_PARTS.arp,
        on: true,
        mode: 'down',
        octaves: 2,
        sound: soundId('gone'),
        seed: 4,
      },
      bass: { ...DEFAULT_PARTS.bass, on: false, rhythm: 'push', sound: soundId('gone'), seed: 5 },
      drums: {
        on: false,
        beat: 'funk',
        seed: 6,
        bent: [{ drum: 'kick', hits: 5, rotate: 2 }],
        sound: soundId('gone'),
      },
      levels: { chords: level(40), arp: level(50), bass: level(60), drums: level(70) },
      shapes: { chords: 'soft', arp: 'short', bass: 'long-tail' },
    },
  } as const;

  return { saved, selected: 2, undo: null, origin: null };
}

describe('applyIdea', () => {
  it('lands every value, keeps the levels and selects no chord', () => {
    const before = busy();
    const next = applyIdea(before, IDEA, 'Bright pop');
    const { settings, progression, parts } = next.saved;

    expect(settings).toEqual({
      tonic: IDEA.tonic,
      scale: 'minor',
      meter: '6/8',
      tempo: bpm(90),
      chordKind: 'triad',
      swing: 54,
    });
    expect(progression).toEqual(IDEA.progression);
    expect(parts.chords).toEqual({ ...DEFAULT_PARTS.chords, ...IDEA.chords, on: true });
    expect(parts.arp).toEqual({ ...IDEA.arp, on: true });
    expect(parts.bass).toEqual({ ...IDEA.bass, on: true });
    expect(parts.drums).toEqual({ ...IDEA.drums, on: true });
    expect(parts.levels).toBe(before.saved.parts.levels);
    expect(next.selected).toBeNull();
  });

  it.each([
    ['the beat', { beat: 'rock' }],
    ['the seed', { seed: 2 }],
    ['the kit', { sound: null }],
  ] as const)('is not the same when only %s of the drums differs', (_what, drums) => {
    const once = applyIdea(busy(), IDEA, 'Bright pop');
    const other = { ...IDEA, drums: { ...IDEA.drums, ...drums } };

    expect(applyIdea(once, other, 'Bright pop').saved.parts.drums).toMatchObject(drums);
  });

  it('copies the chords', () => {
    const { progression } = applyIdea(busy(), IDEA, 'Bright pop').saved;

    for (const [i, ref] of progression.entries()) expect(ref).not.toBe(IDEA.progression[i]);
  });

  it.each(['arp', 'bass'] as const)(
    'switches the %s left off and keeps its settings, sound and seed',
    (part) => {
      const start = busy();
      const { parts } = start.saved;
      const kept = { ...parts[part], on: true };
      const before = { ...start, saved: { ...start.saved, parts: { ...parts, [part]: kept } } };
      const next = applyIdea(before, { ...IDEA, [part]: null }, 'Bright pop');

      expect(next.saved.parts[part]).toEqual({ ...kept, on: false });
    },
  );

  it('replaces a saved sound on a part it uses, not on one it leaves off', () => {
    const next = applyIdea(busy(), { ...IDEA, bass: null }, 'Bright pop');

    expect(next.saved.parts.chords.sound).toBe(soundId('pad'));
    expect(next.saved.parts.bass.sound).toBe(soundId('gone'));
  });

  it('returns the same session when every value is equal already', () => {
    const once = applyIdea(busy(), IDEA, 'Bright pop');

    expect(applyIdea(once, IDEA, 'Bright pop')).toBe(once);
  });

  it.each<[string, (s: Session) => Session]>([
    ['the progression', (s) => add(s, one)],
    ['a setting', (s) => setTempo(s, bpm(100))],
    ['the chords', (s) => setChordPart(s, { voicing: 'open' })],
    ['the arpeggiator', (s) => setArp(s, { rate: '1/4' })],
    ['the bass', (s) => setBass(s, { rhythm: 'eighths' })],
    ['the drums', (s) => setDrums(s, { bent: [{ drum: 'snare', hits: 3, rotate: 0 }] })],
  ])('applies again after %s changed, and Undo gives the change back', (_name, change) => {
    const applied = applyIdea(busy(), IDEA, 'Bright pop');
    const changed = change(applied);
    const again = applyIdea(changed, IDEA, 'Bright pop');

    expect(changed.saved).not.toEqual(applied.saved);
    expect(again.saved).toEqual(applied.saved);
    expect(undo(again).saved).toEqual(changed.saved);
  });

  it('is undone as a whole', () => {
    const before = busy();
    const restored = undo(applyIdea(before, IDEA, 'Bright pop'));

    expect(restored.saved).toEqual(before.saved);
    expect(restored.selected).toBeNull();
    expect(restored.undo).toBeNull();
  });

  it('keeps a level changed since through Undo', () => {
    const before = busy();
    const quieter = setLevel(applyIdea(before, IDEA, 'Bright pop'), 'chords', level(20));
    const { parts } = before.saved;

    expect(undo(quieter).saved).toEqual({
      ...before.saved,
      parts: { ...parts, levels: { ...parts.levels, chords: level(20) } },
    });
  });
});

type Point = 'idea' | 'replaced' | 'cleared' | 'clearedAll';

const POINTS: Readonly<Record<Point, () => Session>> = {
  idea: () => applyIdea(busy(), IDEA, 'Bright pop'),
  replaced: () => replaceProgression(busy(), [five, four], { scale: 'major', origin: 'Axis' }),
  cleared: () => clear(busy()),
  clearedAll: () => clearAll(busy()),
};

const ALL: readonly Point[] = ['idea', 'replaced', 'cleared', 'clearedAll'];
/** Removing and moving change nothing in the empty progression the other two points leave. */
const WITH_CHORDS: readonly Point[] = ['idea', 'replaced'];
/** The points that hold every setting and part. */
const WITH_PARTS: readonly Point[] = ['idea', 'clearedAll'];

/** Each change, and the points it takes away. */
const CHANGES: readonly (readonly [string, (s: Session) => Session, readonly Point[]])[] = [
  ['setTonic', (s) => setTonic(s, pitchClass(noteName('G'))), ALL],
  ['setScale', (s) => setScale(s, 'lydian'), ALL],
  ['add', (s) => add(s, one), ALL],
  ['insert', (s) => insert(s, 0, one), ALL],
  ['remove', (s) => remove(s, 0), WITH_CHORDS],
  ['move', (s) => move(s, 0, 1), WITH_CHORDS],
  ['setDrums', (s) => setDrums(s, { on: !s.saved.parts.drums.on }), WITH_PARTS],
  ['setMeter', (s) => setMeter(s, '3/4'), WITH_PARTS],
  ['setTempo', (s) => setTempo(s, bpm(100)), WITH_PARTS],
  [
    'setChordKind',
    (s) => setChordKind(s, s.saved.settings.chordKind === 'triad' ? 'seventh' : 'triad'),
    WITH_PARTS,
  ],
  [
    'setChordPart',
    (s) => setChordPart(s, { voiceLeading: !s.saved.parts.chords.voiceLeading }),
    WITH_PARTS,
  ],
  ['setArp', (s) => setArp(s, { on: !s.saved.parts.arp.on }), WITH_PARTS],
  ['setBass', (s) => setBass(s, { on: !s.saved.parts.bass.on }), WITH_PARTS],
  ['setLevel', (s) => setLevel(s, 'arp', level(30)), ['clearedAll']],
  ['setKeyboardOpen', (s) => setKeyboardOpen(s, !s.saved.keyboardOpen), []],
  ['select', (s) => select(s, 0), []],
];

describe.each(ALL)('the undo point of %s', (point) => {
  it.each(CHANGES)('after %s', (_name, change, drops) => {
    const before = POINTS[point]();
    const next = change(before);

    expect(before.undo).not.toBeNull();
    expect(next.undo).toBe(drops.includes(point) ? null : before.undo);
  });
});

describe('the undo point of an idea, with nothing changed', () => {
  it('stays when a setter is given the current value', () => {
    const s = POINTS.idea();
    const { settings, parts } = s.saved;
    const same = [
      setTonic(s, settings.tonic),
      setScale(s, settings.scale),
      setMeter(s, settings.meter),
      setTempo(s, settings.tempo),
      setChordKind(s, settings.chordKind),
      setChordPart(s, { voicing: parts.chords.voicing }),
      setArp(s, { on: parts.arp.on }),
      setBass(s, { on: parts.bass.on }),
    ];

    for (const next of same) expect(next).toBe(s);
  });
});

describe('what a point holds', () => {
  it.each([
    ['idea', true, true],
    ['replaced', false, false],
    ['cleared', false, false],
    ['clearedAll', true, true],
  ] as const)('of %s: parts %s, a whole loop %s', (point, parts, loop) => {
    const held = POINTS[point]().undo;

    expect(held !== null && holdsParts(held)).toBe(parts);
    expect(held !== null && holdsLoop(held)).toBe(loop);
  });
});
