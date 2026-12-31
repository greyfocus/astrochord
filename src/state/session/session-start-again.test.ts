import { describe, expect, it } from 'vitest';
import { FULL_LEVEL, level } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { setArp, setBass, setChordPart } from './part-changes';
import { sessionFrom, setLevel, startAgain, undo, type Session } from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);

/** Triads on degrees 1, 6, 4, 5 of D dorian; every setting and both parts away from defaults. */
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

  return setArp(chords, { on: true });
}

describe('startAgain', () => {
  it('clears the chords, the selection and both parts, and keeps the settings', () => {
    const before = busy();
    const next = startAgain(before);

    expect(next.saved.progression).toEqual([]);
    expect(next.saved.parts).toEqual(DEFAULT_PARTS);
    expect(next.saved.settings).toBe(before.saved.settings);
    expect(next.selected).toBeNull();
  });

  it('is undone as a whole, parts included', () => {
    const before = busy();
    const restored = undo(startAgain(before));

    expect(restored.saved.progression).toBe(before.saved.progression);
    expect(restored.saved.parts).toEqual(before.saved.parts);
    expect(restored.saved.parts.arp.on).toBe(true);
    expect(restored.saved.parts.chords.voicing).toBe('open');
    expect(restored.saved.parts.chords.strum).toBe('slow');
    expect(restored.selected).toBeNull();
    expect(restored.undo).toBeNull();
  });

  it('returns the same session when there is nothing to reset', () => {
    expect(startAgain(start)).toBe(start);
  });

  it.each([
    ['chords alone', { ...start, saved: { ...start.saved, progression: [one] } }],
    ['a chord part setting alone', setChordPart(start, { voicing: 'open' })],
    ['an arpeggiator setting alone', setArp(start, { on: true })],
    ['a bass setting alone', setBass(start, { rhythm: 'push' })],
  ])('resets %s', (_name, before) => {
    const next = startAgain(before);

    expect(next.saved.progression).toEqual([]);
    expect(next.saved.parts).toEqual(DEFAULT_PARTS);
    expect(undo(next).saved).toEqual(before.saved);
  });

  it.each([
    ['a chord part', (s: Session) => setChordPart(s, { voicing: 'spread' })],
    ['an arpeggiator', (s: Session) => setArp(s, { on: true })],
    ['a bass', (s: Session) => setBass(s, { on: true })],
  ])('loses its undo point to %s change, so that change stays', (_name, change) => {
    const changed = change(startAgain(busy()));

    expect(changed.undo).toBeNull();
    expect(undo(changed)).toBe(changed);
  });

  it('keeps its undo point when a part change changes nothing', () => {
    const next = startAgain(busy());

    expect(setChordPart(next, {})).toBe(next);
    expect(setArp(next, { on: false })).toBe(next);
  });
});

describe('startAgain and the levels', () => {
  const quiet = setLevel(start, 'arp', level(50));

  it('starts again for a level alone, sets it to full, and Undo brings it back', () => {
    const next = startAgain(quiet);

    expect(next.saved.parts.levels.arp).toBe(FULL_LEVEL);
    expect(undo(next).saved.parts.levels.arp).toBe(level(50));
  });

  it('drops the undo point when a level changes after it', () => {
    expect(setLevel(startAgain(quiet), 'chords', level(50)).undo).toBeNull();
  });
});
