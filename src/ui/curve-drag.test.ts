import { describe, expect, it } from 'vitest';

import { isEnvelope } from '$core/sound';
import type { Envelope } from '$core/sound';
import { seconds } from '$core/time';

import { dragged, draggedField, HANDLES, handleSpots, nearestHandle } from './curve-drag.js';
import { CURVE, envelopePoints } from './envelope-path.js';

const BOX = { width: 336, height: 132, padX: 18, padY: 16 };
const FROM: Envelope = {
  attack: seconds(0.05),
  decay: seconds(0.37),
  sustain: 0.35,
  release: seconds(0.4),
};
const spots = (envelope: Envelope) => handleSpots(envelopePoints(envelope, BOX, CURVE));

describe('dragged', () => {
  it.each(HANDLES)('keeps the %s handle under the finger', (handle) => {
    const by = { x: 12, y: handle === 'decay' ? -9 : 0 };
    const before = spots(FROM)[handle];
    const after = spots(dragged(FROM, handle, by, BOX))[handle];

    expect(after.x - before.x).toBeCloseTo(by.x, 6);
    expect(after.y - before.y).toBeCloseTo(by.y, 6);
  });

  it.each(HANDLES)('leaves the envelope as it was with %s back in its place', (handle) => {
    expect(dragged(FROM, handle, { x: 0, y: 0 }, BOX)).toEqual(FROM);
  });

  it.each(HANDLES)('stays in range however far %s is dragged', (handle) => {
    for (const x of [-9999, 9999])
      for (const y of [-9999, 9999])
        expect(isEnvelope(dragged(FROM, handle, { x, y }, BOX))).toBe(true);
  });
});

describe('nearestHandle', () => {
  it('takes the closest where the targets overlap', () => {
    const points = envelopePoints(FROM, BOX, CURVE);

    for (const handle of HANDLES) {
      const { x, y } = handleSpots(points)[handle];

      expect(nearestHandle(points, { x: x + 3, y: y - 3 })).toBe(handle);
    }
  });
});

describe('draggedField', () => {
  it('names the value a drag of the decay handle is mostly about', () => {
    expect(draggedField('decay', { x: 1, y: 20 }, 'attack')).toBe('sustain');
    expect(draggedField('decay', { x: -20, y: 1 }, 'sustain')).toBe('decay');
    // Neither way leads: what is shown stays.
    expect(draggedField('decay', { x: 12, y: 10 }, 'sustain')).toBe('sustain');
    expect(draggedField('decay', { x: 4, y: 3 }, 'attack')).toBe('decay');
    expect(draggedField('attack', { x: 0, y: 30 }, 'sustain')).toBe('attack');
  });
});
