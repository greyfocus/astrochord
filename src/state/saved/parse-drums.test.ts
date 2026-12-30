import { describe, expect, it } from 'vitest';

import { soundId } from '$core/sound';
import { DEFAULT_PARTS } from '$state/parts';

import { parseParts } from './parse-parts';

const FULL = {
  on: true,
  beat: 'boom-bap',
  seed: 12,
  sound: 'dusty-kit',
  bent: [
    { drum: 'kick', hits: 16, rotate: 15 },
    { drum: 'open', hits: 0, rotate: 0 },
  ],
};

const parsed = (drums: unknown) => parseParts({ drums }).drums;

describe('parseParts and the drums', () => {
  it('reads every field', () => {
    expect(parsed(FULL)).toEqual({ ...FULL, sound: soundId('dusty-kit') });
  });

  it('gives a state from before the drums their defaults, off', () => {
    const old = { chords: { on: true }, levels: { chords: 50, arp: 50, bass: 50 } };

    expect(parseParts(old).drums).toEqual(DEFAULT_PARTS.drums);
    expect(parseParts(old).drums.on).toBe(false);
    expect(parseParts(old).levels.drums).toBe(100);
  });

  it('keeps their level', () => {
    expect(parseParts({ levels: { drums: 35 } }).levels.drums).toBe(35);
  });

  it.each([undefined, null, [], 'drums'])('gives the defaults for %j', (value) => {
    expect(parsed(value)).toEqual(DEFAULT_PARTS.drums);
  });

  it.each([
    ['on', 1],
    ['beat', 'samba'],
    ['seed', -1],
    ['seed', '5'],
    ['sound', 'No kit!'],
    ['bent', 'kick'],
  ] as const)('falls back for %s = %j and keeps the other fields', (field, value) => {
    const whole = parsed(FULL);

    expect(parsed({ ...FULL, [field]: value })).toEqual({
      ...whole,
      [field]: DEFAULT_PARTS.drums[field],
    });
  });

  it.each([
    ['an unknown drum', { drum: 'tom', hits: 3, rotate: 0 }],
    ['17 hits', { drum: 'ride', hits: 17, rotate: 0 }],
    ['fewer than none', { drum: 'ride', hits: -1, rotate: 0 }],
    ['half a hit', { drum: 'ride', hits: 1.5, rotate: 0 }],
    ['rotate 16', { drum: 'ride', hits: 3, rotate: 16 }],
    ['a string for a number', { drum: 'ride', hits: '3', rotate: 0 }],
    ['no rotate', { drum: 'ride', hits: 3 }],
    ['a drum given twice', { drum: 'kick', hits: 1, rotate: 0 }],
    ['no record', 'ride'],
  ])('drops a bend with %s', (_case, entry) => {
    expect(parsed({ ...FULL, bent: [...FULL.bent, entry] }).bent).toEqual(FULL.bent);
  });
});
