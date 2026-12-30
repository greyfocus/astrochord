import { describe, expect, it } from 'vitest';

import type { SoundCatalogue } from '$core/arrangement';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_SETTINGS } from '$state/settings';

import { contentOf, sameContent } from './index';
import type { LoopContent } from './index';

function sound(id: string): SoundInfo {
  return {
    id: soundId(id),
    name: id,
    character: id,
    family: 'keys',
    range: { low: midi(36), high: midi(96) },
    envelope: { attack: seconds(0), decay: seconds(0), sustain: 1, release: seconds(0) },
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    credit: null,
  };
}

const CATALOGUE: SoundCatalogue = {
  sounds: [
    ...['keys', 'pluck', 'low', 'other'].map(sound),
    { ...sound('kit'), family: 'lofi-kit' },
  ],
  defaults: {
    chords: soundId('keys'),
    arp: soundId('pluck'),
    bass: soundId('low'),
    drums: soundId('kit'),
  },
  fallback: soundId('keys'),
};

const LOOP: LoopContent = {
  settings: DEFAULT_SETTINGS,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  parts: DEFAULT_PARTS,
};

/** A loop with one sound for each part, as it is kept when it names none. */
const KEPT = contentOf(LOOP, CATALOGUE);

/** The path to every single value in a record. */
function paths(value: unknown, path: readonly string[] = []): string[][] {
  if (typeof value !== 'object' || value === null) return [[...path]];

  return Object.entries(value).flatMap(([name, inner]) => paths(inner, [...path, name]));
}

/** A copy with the value at the path changed. */
function changed(value: unknown, [name, ...rest]: readonly string[]): unknown {
  if (name === undefined) return typeof value === 'boolean' ? !value : `${String(value)}x`;

  const copy = (
    Array.isArray(value) ? [...(value as unknown[])] : { ...(value as object) }
  ) as Record<string, unknown>;

  copy[name] = changed(copy[name], rest);

  return copy;
}

describe('contentOf', () => {
  it('names the sound that plays for a part that names none', () => {
    expect(KEPT.parts.chords.sound).toBe('keys');
    expect(KEPT.parts.arp.sound).toBe('pluck');
    expect(KEPT.parts.bass.sound).toBe('low');
  });

  it('keeps a sound of the catalogue and replaces one it does not have', () => {
    const { parts } = contentOf(
      {
        ...LOOP,
        parts: {
          ...DEFAULT_PARTS,
          arp: { ...DEFAULT_PARTS.arp, sound: soundId('other') },
          bass: { ...DEFAULT_PARTS.bass, sound: soundId('gone') },
        },
      },
      CATALOGUE,
    );

    expect(parts.arp.sound).toBe('other');
    expect(parts.bass.sound).toBe('keys');
  });

  it('does not borrow a chord that the scale has itself', () => {
    const progression = [
      { degree: 5, borrowed: true, seventh: true },
      { degree: 4, borrowed: true, seventh: false },
    ] as const;

    expect(contentOf({ ...LOOP, progression }, CATALOGUE).progression).toEqual([
      { degree: 5, borrowed: false, seventh: true },
      { degree: 4, borrowed: true, seventh: false },
    ]);
  });

  it('changes nothing the second time', () => {
    const once = contentOf(
      {
        ...LOOP,
        progression: [{ degree: 5, borrowed: true, seventh: false }],
        parts: { ...DEFAULT_PARTS, bass: { ...DEFAULT_PARTS.bass, sound: soundId('gone') } },
      },
      CATALOGUE,
    );

    expect(contentOf(once, CATALOGUE)).toEqual(once);
  });

  it('leaves out what is not part of a loop', () => {
    const saved = { ...LOOP, keyboardOpen: true };

    expect(Object.keys(contentOf(saved, CATALOGUE))).toEqual(['settings', 'progression', 'parts']);
  });
});

describe('sameContent', () => {
  it('holds for a copy', () => {
    expect(sameContent(KEPT, structuredClone(KEPT))).toBe(true);
  });

  it.each(paths(KEPT).map((path) => [path.join('.'), path]))('does not hold for %s', (_, path) => {
    const other = changed(KEPT, path) as LoopContent;

    expect(sameContent(KEPT, other)).toBe(false);
    expect(sameContent(other, KEPT)).toBe(false);
  });

  it('tells a named shape from an envelope and the number of chords', () => {
    const envelope = { attack: seconds(0), decay: seconds(1), sustain: 0, release: seconds(1) };
    const shaped = {
      ...KEPT,
      parts: { ...KEPT.parts, shapes: { ...KEPT.parts.shapes, arp: envelope } },
    };
    const longer = { ...KEPT, progression: [...KEPT.progression, ...KEPT.progression] };

    expect(sameContent(KEPT, shaped)).toBe(false);
    expect(sameContent(shaped, structuredClone(shaped))).toBe(true);
    expect(sameContent(KEPT, longer)).toBe(false);
    expect(sameContent(longer, KEPT)).toBe(false);
  });
});
