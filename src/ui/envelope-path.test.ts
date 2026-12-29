import { expect, test } from 'vitest';

import { ENVELOPE_FIELDS, ENVELOPE_RANGES } from '$core/sound';
import type { Envelope } from '$core/sound';
import { seconds } from '$core/time';

import { CURVE, GLYPH, envelopePath, envelopePoints } from './envelope-path.js';

const BOX = { width: 300, height: 100, padX: 18, padY: 16 };

const PLAIN: Envelope = {
  attack: seconds(0.05),
  decay: seconds(0.3),
  sustain: 0.5,
  release: seconds(0.4),
};

const at = (end: 'low' | 'high'): Envelope => ({
  attack: seconds(ENVELOPE_RANGES.attack[end]),
  decay: seconds(ENVELOPE_RANGES.decay[end]),
  sustain: ENVELOPE_RANGES.sustain[end],
  release: seconds(ENVELOPE_RANGES.release[end]),
});

test.each([
  ['the curve', CURVE],
  ['a glyph', GLYPH],
])('%s keeps every envelope in its box, from left to right', (_, proportions) => {
  for (const envelope of [at('low'), PLAIN, at('high')]) {
    const p = envelopePoints(envelope, BOX, proportions);
    const across = [p.startX, p.attackX, p.decayX, p.endX, p.releaseX];

    expect(across).toEqual([...across].sort((a, b) => a - b));
    expect(p.startX).toBe(BOX.padX);
    expect(p.releaseX).toBeLessThanOrEqual(BOX.width - BOX.padX + 1e-9);
  }
});

test('the held level goes from the base to the top', () => {
  expect(envelopePoints(at('low'), BOX, CURVE).sustainY).toBe(84);
  expect(envelopePoints(at('high'), BOX, CURVE).sustainY).toBe(16);
  expect(envelopePoints(PLAIN, BOX, CURVE).sustainY).toBe(50);
});

test('a larger value moves its point', () => {
  const before = envelopePoints(PLAIN, BOX, CURVE);
  const after = (field: (typeof ENVELOPE_FIELDS)[number]) =>
    envelopePoints({ ...PLAIN, [field]: ENVELOPE_RANGES[field].high }, BOX, CURVE);

  expect(after('attack').attackX).toBeGreaterThan(before.attackX);
  expect(after('decay').decayX).toBeGreaterThan(before.decayX);
  expect(after('sustain').sustainY).toBeLessThan(before.sustainY);
  expect(after('release').releaseX).toBeGreaterThan(before.releaseX);
});

test('the path goes up, falls to the held level, holds, and falls to the base', () => {
  const path = envelopePath({
    startX: 0,
    attackX: 10,
    decayX: 20,
    endX: 30,
    releaseX: 40,
    topY: 0,
    sustainY: 50,
    baseY: 100,
  });

  expect(path).toBe(
    'M0.0 100.0L10.0 0.0C12.0 35.0 15.0 50.0 20.0 50.0L30.0 50.0C32.0 85.0 35.0 100.0 40.0 100.0',
  );
});
