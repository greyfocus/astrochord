import { describe, expect, it } from 'vitest';

import { normaliseRef } from '$core/harmony';

import { PRESETS, PRESET_STYLES } from './presets';
import { parseChords } from './table';

const LONGEST_PRESET = 8;
const PRESETS_PER_STYLE = 5;
const PRESET_COUNT = 30;

describe('parseChords', () => {
  it('reads degrees and borrowed marks', () => {
    expect(parseChords('1 6b 7b 1', false)).toEqual([
      { degree: 1, borrowed: false, seventh: false },
      { degree: 6, borrowed: true, seventh: false },
      { degree: 7, borrowed: true, seventh: false },
      { degree: 1, borrowed: false, seventh: false },
    ]);
  });

  it('marks every chord a seventh when asked', () => {
    expect(parseChords('2 5', true).every((ref) => ref.seventh)).toBe(true);
  });

  it.each(['8', '0', '1c', ''])('throws a RangeError for "%s"', (text) => {
    expect(() => parseChords(text, false)).toThrow(RangeError);
  });
});

describe('the preset table', () => {
  it('holds thirty presets, five per style, in style order', () => {
    expect(PRESETS).toHaveLength(PRESET_COUNT);
    expect(PRESETS.map((preset) => preset.style)).toEqual(
      PRESET_STYLES.flatMap((style) => Array<typeof style>(PRESETS_PER_STYLE).fill(style)),
    );
  });

  it('has unique ids and non-empty names and notes', () => {
    expect(new Set(PRESETS.map((preset) => preset.id)).size).toBe(PRESETS.length);
    expect(PRESETS.every((preset) => preset.name !== '' && preset.note !== '')).toBe(true);
  });

  it('has one to eight chords each', () => {
    expect(
      PRESETS.every(
        (preset) => preset.chords.length >= 1 && preset.chords.length <= LONGEST_PRESET,
      ),
    ).toBe(true);
  });

  it('keeps every reference valid in its scale', () => {
    for (const { scale, chords } of PRESETS) {
      expect(chords.map((ref) => normaliseRef(scale, ref))).toEqual(chords);
    }
  });

  it('has no two presets with the same scale and chords', () => {
    const signatures = PRESETS.map(({ scale, chords }) => JSON.stringify([scale, chords]));

    expect(new Set(signatures).size).toBe(PRESETS.length);
  });

  it.each([
    ['jazz', true],
    ['lofi', true],
    ['pop', false],
    ['rock', false],
    ['edm', false],
  ] as const)('writes all %s chords with sevenths %s', (style, seventh) => {
    const presets = PRESETS.filter((preset) => preset.style === style);

    expect(presets.every((p) => p.chords.every((ref) => ref.seventh === seventh))).toBe(true);
  });

  it('writes gospel as triads and the other soul presets as sevenths', () => {
    const soul = PRESETS.filter((preset) => preset.style === 'soul');
    const sevenths = (id: string) => soul.find((p) => p.id === id)?.chords.map((r) => r.seventh);

    expect(sevenths('gospel')?.some(Boolean)).toBe(false);

    for (const preset of soul.filter((p) => p.id !== 'gospel')) {
      expect(preset.chords.every((ref) => ref.seventh)).toBe(true);
    }

    expect(soul).toHaveLength(PRESETS_PER_STYLE);
  });
});
