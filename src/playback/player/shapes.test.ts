import { describe, expect, it } from 'vitest';

import { DEFAULT_SHAPE } from '$core/sound';

import { NATURAL_SHAPES, shapeOf } from './shapes';
import type { Shapes } from './shapes';

const SHAPES: Shapes = { ...NATURAL_SHAPES, chords: 'soft', arp: 'short', bass: 'long-tail' };

describe('shapeOf', () => {
  it.each(['chords', 'arp', 'bass'] as const)('gives %s its own shape', (part) => {
    expect(shapeOf(SHAPES, part)).toBe(SHAPES[part]);
  });

  it('gives the drums their kit’s own fall, whatever the others have', () => {
    expect(shapeOf(SHAPES, 'drums')).toBe(DEFAULT_SHAPE);
  });
});
