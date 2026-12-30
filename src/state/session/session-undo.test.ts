import { describe, expect, it } from 'vitest';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { MAX_CHORDS } from '$state/progression';
import { DEFAULT_STATE } from '$state/saved';
import { setArp, setChordPart } from './part-changes';
import {
  add,
  clear,
  insert,
  move,
  remove,
  replaceProgression,
  select,
  sessionFrom,
  setChordKind,
  setKeyboardOpen,
  setMeter,
  setScale,
  setTempo,
  setTonic,
  undo,
  type Session,
} from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);
const MINOR = { scale: 'minor', origin: 'Axis' } as const;

function withChords(selected: number | null): Session {
  return { ...start, selected, saved: { ...start.saved, progression: [one, four, five] } };
}

function undoable(): Session {
  return replaceProgression(withChords(1), [five, four], MINOR);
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
    const next = replaceProgression(before, [five, four], MINOR);

    expect(next.saved.progression).toEqual([five, four]);
    expect(next.saved.settings.scale).toBe('minor');
    expect(next.selected).toBeNull();
    expect(next.undo).toEqual({
      progression: before.saved.progression,
      settings: { scale: before.saved.settings.scale },
      parts: {},
      origin: null,
      opened: false,
    });
  });

  it('stores copies, so no chord is taken for one of a preset or table it shares', () => {
    const given = [five, four];
    const next = replaceProgression(withChords(null), given, null);

    expect(next.saved.progression).toEqual(given);

    for (const [i, ref] of next.saved.progression.entries()) expect(ref).not.toBe(given[i]);
  });

  it('keeps the scale when none is given', () => {
    const next = replaceProgression(withChords(null), [five], null);

    expect(next.saved.settings.scale).toBe(DEFAULT_STATE.settings.scale);
  });

  it('returns the same session for equal refs and the same scale, even with a selection', () => {
    const s = withChords(1);
    const copies = s.saved.progression.map((ref) => ({ ...ref }));

    expect(replaceProgression(s, copies, null)).toBe(s);
    expect(
      replaceProgression({ ...s, origin: 'Axis' }, copies, {
        ...MINOR,
        scale: s.saved.settings.scale,
      }).saved,
    ).toBe(s.saved);
  });

  it('replaces equal refs when the scale differs', () => {
    expect(
      replaceProgression(withChords(null), [one, four, five], MINOR).saved.settings.scale,
    ).toBe('minor');
  });

  it('replaces refs that differ in the seventh', () => {
    const next = replaceProgression(
      withChords(null),
      [one, four, { ...five, seventh: true }],
      null,
    );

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
    const restored = undo(replaceProgression(before, [five, four], MINOR));

    expect(restored.saved.settings.scale).toBe(before.saved.settings.scale);
    expect(restored.saved.progression).toBe(before.saved.progression);
    expect(restored.selected).toBeNull();
    expect(restored.undo).toBeNull();
  });

  it('undo clears a selection made since the replacement', () => {
    const replaced = replaceProgression(withChords(null), [five, four], null);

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
