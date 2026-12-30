/** Which envelope each note is played with (ADR 0032). */
import { isPitched } from '$core/arrangement';
import type { NoteEvent, Part, PitchedPart } from '$core/arrangement';
import { DEFAULT_SHAPE, envelopeOf } from '$core/sound';
import type { Envelope, Shape, SoundInfo } from '$core/sound';

/** How each part's notes start and fade; the drums have no shape (ADR 0038). */
export type Shapes = Readonly<Record<PitchedPart, Shape>>;

export const NATURAL_SHAPES: Shapes = {
  chords: DEFAULT_SHAPE,
  arp: DEFAULT_SHAPE,
  bass: DEFAULT_SHAPE,
};

/** The part's shape, and for the drums the sound's own, which the engine does not apply. */
export function shapeOf(shapes: Shapes, part: Part): Shape {
  return isPitched(part) ? shapes[part] : DEFAULT_SHAPE;
}

/** The envelope an event is played with in this shape, by the sound it names. */
export function envelopeFor(
  sounds: readonly SoundInfo[],
  event: NoteEvent,
  shape: Shape,
): Envelope {
  const sound = sounds.find(({ id }) => id === event.sound);

  if (sound === undefined) throw new Error(`Unknown sound: ${event.sound}`);

  return envelopeOf(shape, sound.envelope);
}
