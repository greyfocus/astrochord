import { describe, expect, it } from 'vitest';

import { NAMED_SHAPES } from '$core/sound';
import type { Envelope } from '$core/sound';
import { seconds } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';

import { parseParts } from './parse-parts';

const CUSTOM: Envelope = {
  attack: seconds(0.0021),
  decay: seconds(0.7),
  sustain: 0,
  release: seconds(3),
};

/** The shapes read back from what was saved with these. */
const shapesOf = (shapes: unknown) =>
  parseParts(JSON.parse(JSON.stringify({ ...DEFAULT_PARTS, shapes }))).shapes;

describe('the saved shapes', () => {
  it('are Natural in a state saved before there were any', () => {
    const { shapes, ...old } = DEFAULT_PARTS;

    expect(shapes).toEqual({ chords: 'natural', arp: 'natural', bass: 'natural' });
    expect(parseParts(old).shapes).toEqual(shapes);
    expect(shapesOf('soft')).toEqual(shapes);
  });

  it.each([...NAMED_SHAPES, CUSTOM])('keep %o', (shape) => {
    const shapes = { chords: 'natural', arp: shape, bass: shape };

    expect(shapesOf(shapes)).toEqual(shapes);
  });

  it.each([
    ['an unknown name', 'loud'],
    ['an attack out of range', { ...CUSTOM, attack: 5 }],
    ['a missing release', { ...CUSTOM, release: undefined }],
    ['an array', [0.1, 0.1, 0.1, 0.1]],
    ['nothing', null],
  ])('give %s Natural and keep the others', (_, bad) => {
    expect(shapesOf({ chords: 'soft', arp: bad, bass: CUSTOM })).toEqual({
      chords: 'soft',
      arp: 'natural',
      bass: CUSTOM,
    });
  });

  it('keep the four values of an envelope and nothing else', () => {
    expect(shapesOf({ chords: { ...CUSTOM, hold: 1 } }).chords).toStrictEqual(CUSTOM);
  });
});
