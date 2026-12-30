import { describe, expect, it } from 'vitest';
import { FULL_LEVEL, level } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { MAX_CHORDS } from '$state/progression';
import { DEFAULT_STATE } from '$state/saved';
import { setArp, setBass, setChordPart } from './part-changes';
import {
  add,
  clear,
  move,
  remove,
  select,
  sessionFrom,
  setChordKind,
  setLevel,
  setMeter,
  setScale,
  setTempo,
  setTonic,
  type Session,
} from './session';

const one = { degree: 1, borrowed: false, seventh: false } as const;
const four = { degree: 4, borrowed: false, seventh: false } as const;
const five = { degree: 5, borrowed: false, seventh: false } as const;
const start = sessionFrom(DEFAULT_STATE);

function withChords(selected: number | null): Session {
  const s = { ...start, selected };

  return { ...s, saved: { ...s.saved, progression: [one, four, five] } };
}

describe('sessionFrom', () => {
  it('starts with nothing selected', () => {
    expect(start).toEqual({ saved: DEFAULT_STATE, selected: null, undo: null, origin: null });
  });
});

describe('settings transitions', () => {
  it('set the tonic, meter and tempo', () => {
    expect(setTonic(start, pitchClass(noteName('G'))).saved.settings.tonic).toBe(7);
    expect(setMeter(start, '6/8').saved.settings.meter).toBe('6/8');
    expect(setTempo(start, bpm(120)).saved.settings.tempo).toBe(120);
  });

  it('setChordKind leaves the progression unchanged', () => {
    const s = withChords(1);
    const next = setChordKind(s, 'seventh');

    expect(next.saved.settings.chordKind).toBe('seventh');
    expect(next.saved.progression).toBe(s.saved.progression);
    expect(next.selected).toBe(1);
  });

  it('setScale normalises borrowed refs', () => {
    const s = withChords(null);
    const borrowedSix = { degree: 6, borrowed: true, seventh: false } as const;
    const borrowedFive = { degree: 5, borrowed: true, seventh: false } as const;
    const major = { ...s, saved: { ...s.saved, progression: [borrowedSix, borrowedFive] } };
    const next = setScale(major, 'minor');

    expect(next.saved.settings.scale).toBe('minor');
    expect(next.saved.progression).toEqual([{ ...borrowedSix, borrowed: false }, borrowedFive]);
  });

  it('setScale keeps the selection', () => {
    expect(setScale(withChords(1), 'minor').selected).toBe(1);
  });

  it('return the same session when nothing changes', () => {
    const s = withChords(1);

    expect(setTonic(s, s.saved.settings.tonic)).toBe(s);
    expect(setScale(s, s.saved.settings.scale)).toBe(s);
    expect(setMeter(s, s.saved.settings.meter)).toBe(s);
    expect(setTempo(s, s.saved.settings.tempo)).toBe(s);
    expect(setChordKind(s, s.saved.settings.chordKind)).toBe(s);
  });
});

describe('progression transitions', () => {
  it('add appends and returns the same session when full', () => {
    expect(add(start, one).saved.progression).toEqual([one]);

    const fullSession = {
      ...start,
      saved: { ...start.saved, progression: Array.from({ length: MAX_CHORDS }, () => one) },
    };

    expect(add(fullSession, four)).toBe(fullSession);
  });

  it('remove keeps the selection on the same chord', () => {
    expect(remove(withChords(2), 0).selected).toBe(1);
    expect(remove(withChords(2), 1).saved.progression).toEqual([one, five]);
    expect(remove(withChords(0), 2).selected).toBe(0);
  });

  it('remove of the selected chord clears the selection', () => {
    expect(remove(withChords(1), 1).selected).toBeNull();
  });

  it('move keeps the selection on the moved chord', () => {
    const moved = move(withChords(0), 0, 2);

    expect(moved.saved.progression).toEqual([four, five, one]);
    expect(moved.selected).toBe(2);
    expect(move(withChords(1), 0, 2).selected).toBe(0);
  });

  it('move and remove with a bad index return the same session', () => {
    const s = withChords(1);

    expect(move(s, 0, 9)).toBe(s);
    expect(remove(s, 9)).toBe(s);
  });

  it('move and remove with nothing selected keep it so', () => {
    expect(move(withChords(null), 0, 1).selected).toBeNull();
    expect(remove(withChords(null), 0).selected).toBeNull();
  });

  it('clear empties the progression and the selection', () => {
    const next = clear(withChords(1));

    expect(next.saved.progression).toEqual([]);
    expect(next.selected).toBeNull();
  });

  it('clear returns the same session when already empty and unselected', () => {
    expect(clear(start)).toBe(start);
  });

  it('select returns the same session for the same, out-of-range or fractional index', () => {
    const s = withChords(1);

    expect(select(s, 1)).toBe(s);
    expect(select(start, null)).toBe(start);
    expect(select(s, 3)).toBe(s);
    expect(select(s, -1)).toBe(s);
    expect(select(s, 1.5)).toBe(s);
  });

  it('select changes only the selection', () => {
    const s = withChords(null);
    const next = select(s, 2);

    expect(next.selected).toBe(2);
    expect(next.saved).toBe(s.saved);
    expect(select(next, null).selected).toBeNull();
  });
});

describe('part transitions', () => {
  it('setChordPart changes only the named fields', () => {
    const next = setChordPart(start, { voicing: 'open' });

    expect(next.saved.parts.chords).toEqual({ ...start.saved.parts.chords, voicing: 'open' });
    expect(next.saved.parts.arp).toBe(start.saved.parts.arp);
    expect(next.saved.progression).toBe(start.saved.progression);
    expect(next.saved.settings).toBe(start.saved.settings);
  });

  it('setChordPart returns the same session when nothing changes', () => {
    expect(setChordPart(start, { voicing: 'close' })).toBe(start);
    expect(setChordPart(start, {})).toBe(start);
  });

  it('setArp changes several fields at once', () => {
    const next = setArp(start, { on: true, rate: '1/16' });

    expect(next.saved.parts.arp).toEqual({ ...start.saved.parts.arp, on: true, rate: '1/16' });
    expect(next.saved.parts.chords).toBe(start.saved.parts.chords);
  });

  it('setArp returns the same session when nothing changes', () => {
    expect(setArp(start, { on: false, mode: 'up' })).toBe(start);
  });

  it('setBass changes only the named fields of the bass', () => {
    const next = setBass(start, { on: true, pattern: 'walking' });
    const before = start.saved.parts;

    expect(next.saved.parts.bass).toEqual({ ...before.bass, on: true, pattern: 'walking' });
    expect(next.saved.parts.chords).toBe(before.chords);
    expect(next.saved.parts.arp).toBe(before.arp);
  });

  it('setBass returns the same session when nothing changes', () => {
    expect(setBass(start, { on: false, pattern: 'root' })).toBe(start);
  });

  it('leave the progression and the selection alone', () => {
    const chosen = withChords(1);
    const next = setArp(setChordPart(chosen, { pattern: 'pulse' }), { on: true });

    expect(next.selected).toBe(1);
    expect(next.saved.progression).toBe(chosen.saved.progression);
  });
});

describe('setLevel', () => {
  it('changes the level alone, leaving each part’s settings the same objects', () => {
    const next = setLevel(start, 'arp', level(50));
    const before = start.saved.parts;

    expect(next.saved.parts.levels).toEqual({
      chords: FULL_LEVEL,
      arp: level(50),
      bass: FULL_LEVEL,
      drums: FULL_LEVEL,
    });
    expect(next.saved.parts.chords).toBe(before.chords);
    expect(next.saved.parts.arp).toBe(before.arp);
  });

  it('returns the same session for the level already set', () => {
    expect(setLevel(start, 'chords', FULL_LEVEL)).toBe(start);
  });
});
