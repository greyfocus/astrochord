import { describe, expect, it } from 'vitest';
import { FULL_LEVEL, level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_STATE } from '$state/saved';
import { clearAll, isClear } from './clear-all';
import { setArp, setBass, setChordPart, setDrums } from './part-changes';
import {
  add,
  sessionFrom,
  setChordKind,
  setKeyboardOpen,
  setLevel,
  setMeter,
  setScale,
  setShape,
  setSwing,
  setTempo,
  setTonic,
  undo,
  type Session,
} from './session';
import { holdsLoop, holdsParts } from './undo';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);

/** Degrees 1, 6, 4, 5 of D dorian; every setting and every part away from its default. */
function busy(): Session {
  const six = { degree: 6, borrowed: false, seventh: false } as const;
  const settings = {
    tonic: pitchClass(noteName('D')),
    scale: 'dorian',
    meter: '3/4',
    tempo: bpm(120),
    chordKind: 'seventh',
    swing: 58,
  } as const;
  const saved = { ...start.saved, settings, progression: [one, six, four, five] };

  const chords = setChordPart({ ...start, selected: 2, saved }, { voicing: 'open', strum: 'slow' });

  return [
    (s: Session) => setArp(s, { on: true, seed: 9 }),
    (s: Session) => setBass(s, { on: true, sound: soundId('low') }),
    (s: Session) => setDrums(s, { on: true, bent: [{ drum: 'kick', hits: 5, rotate: 0 }] }),
    (s: Session) => setLevel(s, 'bass', level(40)),
    (s: Session) => setShape(s, 'arp', 'short'),
  ].reduce((session, change) => change(session), chords);
}

describe('clearAll', () => {
  it('gives the loop of a first visit, with no chord selected', () => {
    const next = clearAll(busy());

    expect(next.saved).toEqual(DEFAULT_STATE);
    expect(next.selected).toBeNull();
  });

  it('leaves only the chords on', () => {
    const { chords, arp, bass, drums } = clearAll(busy()).saved.parts;

    expect([chords.on, arp.on, bass.on, drums.on]).toEqual([true, false, false, false]);
  });

  it('is undone as a whole', () => {
    const before = busy();
    const cleared = clearAll(before);
    const restored = undo(cleared);

    expect(cleared.undo !== null && holdsParts(cleared.undo)).toBe(true);
    expect(cleared.undo !== null && holdsLoop(cleared.undo)).toBe(true);
    expect(restored.saved).toEqual(before.saved);
    expect(restored.selected).toBeNull();
    expect(restored.undo).toBeNull();
  });

  it('returns the same session when there is nothing to clear', () => {
    expect(clearAll(start)).toBe(start);
  });

  it('keeps the keyboard row open, which leaves nothing to clear the second time', () => {
    const next = clearAll(setKeyboardOpen(busy(), true));

    expect(next.saved).toEqual({ ...DEFAULT_STATE, keyboardOpen: true });
    expect(isClear(next.saved)).toBe(true);
    expect(clearAll(next)).toBe(next);
  });

  it.each([
    ['chords alone', add(start, one)],
    ['a home note alone', setTonic(start, pitchClass(noteName('D')))],
    ['a scale alone', setScale(start, 'dorian')],
    ['a time signature alone', setMeter(start, '3/4')],
    ['a tempo alone', setTempo(start, bpm(120))],
    ['a swing alone', setSwing(start, 58)],
    ['sevenths alone', setChordKind(start, 'seventh')],
    ['a chord part setting alone', setChordPart(start, { voicing: 'open' })],
    ['an arpeggiator setting alone', setArp(start, { on: true })],
    ['a bass setting alone', setBass(start, { rhythm: 'push' })],
    ['a drum setting alone', setDrums(start, { beat: 'funk' })],
    ['a level alone', setLevel(start, 'drums', level(50))],
    ['a shape alone', setShape(start, 'bass', 'short')],
  ])('clears %s', (_name, before) => {
    const next = clearAll(before);

    expect(isClear(before.saved)).toBe(false);
    expect(next.saved).toEqual(DEFAULT_STATE);
    expect(undo(next).saved).toEqual(before.saved);
  });

  it.each([
    ['a chord part', (s: Session) => setChordPart(s, { voicing: 'spread' })],
    ['an arpeggiator', (s: Session) => setArp(s, { on: true })],
    ['a bass', (s: Session) => setBass(s, { on: true })],
  ])('loses its undo point to %s change, so that change stays', (_name, change) => {
    const changed = change(clearAll(busy()));

    expect(changed.undo).toBeNull();
    expect(undo(changed)).toBe(changed);
  });

  it('keeps its undo point when a part change changes nothing', () => {
    const next = clearAll(busy());

    expect(setChordPart(next, {})).toBe(next);
    expect(setArp(next, { on: false })).toBe(next);
  });
});

describe('clearAll and the levels', () => {
  const quiet = setLevel(start, 'arp', level(50));

  it('clears a level alone, sets it to full, and Undo brings it back', () => {
    const next = clearAll(quiet);

    expect(next.saved.parts.levels.arp).toBe(FULL_LEVEL);
    expect(undo(next).saved.parts.levels.arp).toBe(level(50));
  });

  it('drops the undo point when a level changes after it', () => {
    expect(setLevel(clearAll(quiet), 'chords', level(50)).undo).toBeNull();
  });
});
