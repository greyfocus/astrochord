/** What dragging a handle of an envelope's drawing does to the envelope. */
import type { Envelope, EnvelopeField } from '$core/sound';
import { seconds } from '$core/time';

import { CURVE } from './envelope-path.js';
import type { EnvelopePoints, PathBox } from './envelope-path.js';
import { shareOf, SLIDER_END, valueAt } from './shape-scale.js';

export const HANDLES = ['attack', 'decay', 'release'] as const;

/** The decay's handle sets the sustain too, up and down. */
export type Handle = (typeof HANDLES)[number];

export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Where each handle stands on the curve. */
export const handleSpots = (points: EnvelopePoints): Readonly<Record<Handle, Spot>> => ({
  attack: { x: points.attackX, y: points.topY },
  decay: { x: points.decayX, y: points.sustainY },
  release: { x: points.releaseX, y: points.baseY },
});

/** The handle meant by a press where the targets of several overlap. */
export function nearestHandle(points: EnvelopePoints, at: Spot): Handle {
  const spots = handleSpots(points);
  const far = (handle: Handle) => Math.hypot(spots[handle].x - at.x, spots[handle].y - at.y);

  return HANDLES.reduce((best, handle) => (far(handle) < far(best) ? handle : best));
}

/** A value moved along its scale by a share of it, kept within its range. */
function moved(field: EnvelopeField, value: number, share: number): number {
  // Exactly as it was, which the scale and back may miss by a rounding error.
  if (share === 0) return value;

  const place = Math.min(Math.max(shareOf(field, value) + share, 0), 1);

  return valueAt(field, place * SLIDER_END);
}

/** The envelope once `handle` has been dragged by this much from where the drag began. */
export function dragged(from: Envelope, handle: Handle, by: Spot, box: PathBox): Envelope {
  const across = by.x / (box.width - 2 * box.padX);
  const up = -by.y / (box.height - 2 * box.padY);

  if (handle === 'attack')
    return { ...from, attack: seconds(moved('attack', from.attack, across / CURVE.attack)) };

  if (handle === 'release')
    return {
      ...from,
      release: seconds(moved('release', from.release, across / CURVE.release.more)),
    };

  return {
    ...from,
    decay: seconds(moved('decay', from.decay, across / CURVE.decay.more)),
    sustain: moved('sustain', from.sustain, up),
  };
}

/** One way must lead the other by this many pixels, so that a slanted drag does not flicker. */
const LEAD = 8;

/** The value that a drag is mostly about; `current` is the one shown so far. */
export function draggedField(handle: Handle, by: Spot, current: EnvelopeField): EnvelopeField {
  if (handle !== 'decay') return handle;

  const lead = Math.abs(by.y) - Math.abs(by.x);

  if (Math.abs(lead) < LEAD && (current === 'decay' || current === 'sustain')) return current;

  return lead > 0 ? 'sustain' : 'decay';
}
