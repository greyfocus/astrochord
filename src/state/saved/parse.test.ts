import { describe, expect, it } from 'vitest';
import type { ChordRef } from '$core/harmony';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import {
  DEFAULT_STATE,
  loadState,
  parseState,
  saveState,
  SAVE_VERSION,
  STORAGE_KEY,
  type KeyValueStore,
  type SavedState,
} from './index';

function memory(initial?: string): KeyValueStore & { value: string | null } {
  const store = {
    value: initial ?? null,
    getItem: () => store.value,
    setItem: (_key: string, value: string) => {
      store.value = value;
    },
  };

  return store;
}

const plain = { degree: 1, borrowed: false, seventh: false };
const valid = {
  version: SAVE_VERSION,
  tonic: 10,
  scale: 'dorian',
  meter: '3/4',
  tempo: 120,
  chordKind: 'seventh',
  swing: 58,
  progression: [plain, { degree: 4, borrowed: true, seventh: true }],
};

describe('the saved record', () => {
  it('round-trips through a store', () => {
    const seventhFive: ChordRef = { degree: 5, borrowed: false, seventh: true };
    const state: SavedState = {
      settings: {
        tonic: pitchClass(noteName('Bb')),
        scale: 'dorian',
        meter: '3/4',
        tempo: bpm(120),
        chordKind: 'seventh',
        swing: 54,
      },
      progression: [{ degree: 1, borrowed: false, seventh: false }, seventhFive],
      parts: {
        chords: { ...DEFAULT_PARTS.chords, voicing: 'open', sound: soundId('soft-pad') },
        // Without Lift in the record, four bars would load with it off.
        arp: { ...DEFAULT_PARTS.arp, on: true, octaves: 2, bars: 4, lift: true },
        bass: { ...DEFAULT_PARTS.bass, on: true, pattern: 'walking' },
        drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'funk' },
        levels: { chords: level(80), arp: level(0), bass: level(40), drums: level(20) },
        shapes: { ...DEFAULT_PARTS.shapes, bass: 'long-tail' },
      },
      keyboardOpen: true,
    };
    const store = memory();

    saveState(store, state);

    expect(JSON.parse(store.value ?? '')).toMatchObject({ version: 1, tonic: 10, tempo: 120 });
    expect(loadState(store)).toEqual(state);
    expect(STORAGE_KEY).toBe('astrochord');
  });

  it.each([
    ['an empty store', null],
    ['invalid JSON', '{nope'],
    ['null', 'null'],
    ['an array', '[]'],
    ['no version', JSON.stringify({ ...valid, version: undefined })],
    ['version 2', JSON.stringify({ ...valid, version: 2 })],
  ])('gives the defaults for %s', (_name, raw) => {
    expect(loadState(memory(raw ?? undefined))).toEqual(DEFAULT_STATE);
  });

  it.each([
    ['tempo', 999],
    ['tempo', 96.5],
    ['tempo', 'fast'],
    ['scale', 'blues'],
    ['meter', '5/4'],
    ['tonic', 12],
    ['tonic', 1.5],
    ['chordKind', 'ninth'],
  ] as const)('falls back for a bad %s (%j) and keeps the rest', (field, value) => {
    const parsed = parseState({ ...valid, [field]: value });
    const kept = parseState(valid);

    expect(parsed.settings[field]).toBe(DEFAULT_STATE.settings[field]);
    expect({ ...parsed.settings, [field]: 0 }).toEqual({ ...kept.settings, [field]: 0 });
  });

  it.each([
    ['no keyboardOpen field', undefined],
    ['a keyboardOpen that is not a boolean', 'yes'],
  ])('keeps the keyboard row closed, and the rest, for %s', (_name, keyboardOpen) => {
    const parsed = parseState({ ...valid, keyboardOpen });

    expect(parsed.keyboardOpen).toBe(false);
    expect(parsed.progression).toEqual(parseState(valid).progression);
    expect(parsed.progression).toHaveLength(valid.progression.length);
  });

  it('reads an open keyboard row', () => {
    expect(parseState({ ...valid, keyboardOpen: true }).keyboardOpen).toBe(true);
  });

  it('keeps a valid record whole', () => {
    expect(parseState(valid).settings).toEqual({
      tonic: 10,
      scale: 'dorian',
      meter: '3/4',
      tempo: 120,
      chordKind: 'seventh',
      swing: 58,
    });
  });

  it('normalises a borrowed ref the scale does not borrow', () => {
    const { progression } = parseState({
      ...valid,
      scale: 'minor',
      progression: [{ degree: 6, borrowed: true, seventh: false }],
    });

    expect(progression).toEqual([{ degree: 6, borrowed: false, seventh: false }]);
  });

  it('drops bad progression items and keeps the first sixteen', () => {
    const bad = [{ ...plain, degree: 8 }, { degree: 2, borrowed: false }, 'x', null];
    const list = (length: number) =>
      Array.from({ length }, (_, i) => ({ ...plain, degree: (i % 7) + 1 }));

    expect(parseState({ ...valid, progression: [...bad, plain] }).progression).toEqual([plain]);
    expect(parseState({ ...valid, progression: list(17) }).progression).toEqual(list(16));
    expect(parseState({ ...valid, progression: list(16) }).progression).toEqual(list(16));
    expect(parseState({ ...valid, progression: list(8) }).progression).toEqual(list(8));
    expect(parseState({ ...valid, progression: 'x' }).progression).toEqual([]);
  });
});
