import { describe, expect, it } from 'vitest';
import { FULL_LEVEL, level } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { MAX_CHORDS } from '$state/progression';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import {
  add,
  clear,
  insert,
  move,
  remove,
  replaceProgression,
  select,
  sessionFrom,
  setArp,
  setBass,
  setChordKind,
  setChordPart,
  setKeyboardOpen,
  setLevel,
  setMeter,
  setScale,
  setTempo,
  setTonic,
  startAgain,
  undo,
  type Session,
} from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);

function withChords(selected: number | null): Session {
  return { ...start, selected, saved: { ...start.saved, progression: [one, four, five] } };
}

function undoable(): Session {
  return replaceProgression(withChords(1), [five, four], 'minor');
}

describe('insert', () => {
  it('inserts a chord and selects it when one was selected', () => {
    const next = insert(withChords(0), 1, five);

    expect(next.saved.progression).toEqual([one, five, four, five]);
    expect(next.selected).toBe(1);
  });

  it('keeps nothing selected when nothing was', () => {
    expect(insert(withChords(null), 3, one).selected).toBeNull();
  });

  it('returns the same session when full or the index is bad', () => {
    const s = withChords(1);
    const fullSession = {
      ...s,
      saved: { ...s.saved, progression: Array.from({ length: MAX_CHORDS }, () => one) },
    };

    expect(insert(fullSession, 1, four)).toBe(fullSession);
    expect(insert(s, 9, four)).toBe(s);
  });
});

describe('replaceProgression', () => {
  it('sets the progression and scale, clears the selection and keeps an undo point', () => {
    const before = withChords(1);
    const next = replaceProgression(before, [five, four], 'minor');

    expect(next.saved.progression).toEqual([five, four]);
    expect(next.saved.settings.scale).toBe('minor');
    expect(next.selected).toBeNull();
    expect(next.undo).toEqual({
      progression: before.saved.progression,
      settings: { scale: before.saved.settings.scale },
      parts: {},
    });
  });

  it('stores copies, so no chord is taken for one of a preset or table it shares', () => {
    const given = [five, four];
    const next = replaceProgression(withChords(null), given);

    expect(next.saved.progression).toEqual(given);

    for (const [i, ref] of next.saved.progression.entries()) expect(ref).not.toBe(given[i]);
  });

  it('keeps the scale when none is given', () => {
    const next = replaceProgression(withChords(null), [five]);

    expect(next.saved.settings.scale).toBe(DEFAULT_STATE.settings.scale);
  });

  it('returns the same session for equal refs and the same scale, even with a selection', () => {
    const s = withChords(1);
    const copies = s.saved.progression.map((ref) => ({ ...ref }));

    expect(replaceProgression(s, copies)).toBe(s);
    expect(replaceProgression(s, copies, s.saved.settings.scale)).toBe(s);
  });

  it('replaces equal refs when the scale differs', () => {
    expect(
      replaceProgression(withChords(null), [one, four, five], 'minor').saved.settings.scale,
    ).toBe('minor');
  });

  it('replaces refs that differ in the seventh', () => {
    const next = replaceProgression(withChords(null), [one, four, { ...five, seventh: true }]);

    expect(next.saved.progression[2]?.seventh).toBe(true);
  });
});

describe('clear and undo', () => {
  it('clear keeps an undo point that restores the chords, with none selected', () => {
    const cleared = clear(withChords(1));

    expect(cleared.saved.progression).toEqual([]);
    expect(undo(cleared).selected).toBeNull();
    expect(undo(cleared).saved.progression).toEqual([one, four, five]);
  });

  it('undo after a preset restores the scale and drops the point', () => {
    const before = withChords(2);
    const restored = undo(replaceProgression(before, [five, four], 'minor'));

    expect(restored.saved.settings.scale).toBe(before.saved.settings.scale);
    expect(restored.saved.progression).toBe(before.saved.progression);
    expect(restored.selected).toBeNull();
    expect(restored.undo).toBeNull();
  });

  it('undo clears a selection made since the replacement', () => {
    const replaced = replaceProgression(withChords(null), [five, four]);

    expect(undo(select(replaced, 1)).selected).toBeNull();
  });

  it('undo without a point returns the same session', () => {
    expect(undo(start)).toBe(start);
  });
});

describe('what keeps or drops the undo point', () => {
  it('keeps it through tempo, chord kind and selection changes', () => {
    const s = undoable();

    expect(setTempo(s, bpm(120)).undo).toBe(s.undo);
    expect(setChordKind(s, 'seventh').undo).toBe(s.undo);
    expect(select(s, 0).undo).toBe(s.undo);
  });

  it('keeps it through meter, chord part and arpeggiator changes', () => {
    const s = undoable();

    expect(setMeter(s, '3/4').undo).toBe(s.undo);
    expect(setChordPart(s, { voicing: 'spread' }).undo).toBe(s.undo);
    expect(setArp(s, { on: true }).undo).toBe(s.undo);
  });

  it('drops it when the progression, tonic or scale really change', () => {
    const s = undoable();

    expect(add(s, one).undo).toBeNull();
    expect(insert(s, 0, one).undo).toBeNull();
    expect(remove(s, 0).undo).toBeNull();
    expect(move(s, 0, 1).undo).toBeNull();
    expect(setTonic(s, pitchClass(noteName('G'))).undo).toBeNull();
    expect(setScale(s, 'major').undo).toBeNull();
  });

  it('keeps it when such a transition changes nothing', () => {
    const s = undoable();

    expect(remove(s, 9)).toBe(s);
    expect(setScale(s, s.saved.settings.scale)).toBe(s);
    expect(setTonic(s, s.saved.settings.tonic)).toBe(s);
  });
});

/** Triads on degrees 1, 6, 4, 5 of D dorian; every setting and both parts away from defaults. */
function busy(): Session {
  const six = { degree: 6, borrowed: false, seventh: false } as const;
  const settings = {
    tonic: pitchClass(noteName('D')),
    scale: 'dorian',
    meter: '3/4',
    tempo: bpm(120),
    chordKind: 'seventh',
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

describe('a part change after a replacement', () => {
  it('stays through Undo, which brings only the progression back', () => {
    const changed = setChordPart(undoable(), { voicing: 'spread' });
    const restored = undo(changed);

    expect(restored.saved.progression).toEqual([one, four, five]);
    expect(restored.saved.parts.chords.voicing).toBe('spread');
  });
});

describe('setKeyboardOpen', () => {
  it('changes only the keyboard row, keeping the undo point', () => {
    const s = undoable();
    const next = setKeyboardOpen(s, true);

    expect(next.saved).toEqual({ ...s.saved, keyboardOpen: true });
    expect(next.selected).toBe(s.selected);
    expect(next.undo).toBe(s.undo);
  });

  it('returns the same session when nothing changes', () => {
    expect(setKeyboardOpen(start, false)).toBe(start);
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
