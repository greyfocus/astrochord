/** Which envelope each note is played with (ADR 0032). */
import type { NoteEvent, Part } from '$core/arrangement';
import { DEFAULT_SHAPE, envelopeOf } from '$core/sound';
import type { Envelope, Shape, SoundInfo } from '$core/sound';

/** How each part's notes start and fade. */
export type Shapes = Readonly<Record<Part, Shape>>;

export const NATURAL_SHAPES: Shapes = {
  chords: DEFAULT_SHAPE,
  arp: DEFAULT_SHAPE,
  bass: DEFAULT_SHAPE,
};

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
