/** Which notes of a loop to hand to the engine, and when each sounds and ends. */
import type { NoteEvent, Sequence } from '$core/arrangement';
import type { Envelope } from '$core/sound';
import { comparePlaces, position, runsPast, seconds, step } from '$core/time';
import type { Position, Seconds, Step } from '$core/time';

import { ringsOut } from './channels';
import type { Channel } from './channels';
import type { SoundNote } from './engine';
import { coveringAt, lengthFrom, stepTime } from './schedule';
import type { Timeline } from './schedule';

/** A sequence, with its events by the step they start in and the envelope each is played with. */
export interface Loop {
  readonly sequence: Sequence;
  readonly byStep: ReadonlyMap<Step, readonly NoteEvent[]>;
  readonly envelopeOf: (event: NoteEvent) => Envelope;
}

/** An event with what the player adds to it. */
interface Played {
  readonly event: NoteEvent;
  readonly channel: Channel;
  readonly envelope: Envelope;
}

/** An event as a note of `channel` from one absolute place to another. */
export function toNote(
  { event, channel, envelope }: Played,
  timeline: Timeline,
  { from, to }: { readonly from: number; readonly to: number },
): SoundNote {
  const time = stepTime(timeline, position(from));

  return {
    channel,
    sound: event.sound,
    pitch: event.pitch,
    velocity: event.velocity,
    time,
    duration: seconds(stepTime(timeline, position(to)) - time),
    articulation: event.articulation,
    envelope,
  };
}

/** The same note, ending at `end`. */
export function endingAt(note: SoundNote, end: Seconds): SoundNote {
  return { ...note, duration: seconds(end - note.time) };
}

/**
 * The notes that start in the absolute step `at`, each at its own time. One that runs past the
 * step `cut`, where a changed tempo strikes it again, is given only up to it. A hit rings out: it
 * has its whole length, at the tempo of its start.
 */
export function stepNotes(
  { sequence, byStep, envelopeOf }: Loop,
  timeline: Timeline,
  at: Step,
  cut: Step | null = null,
): readonly SoundNote[] {
  const loopStep = step(at % sequence.length);
  const loopStart = at - loopStep;

  return (byStep.get(loopStep) ?? []).map((e) => {
    const past = cut !== null && runsPast(e, position(cut - loopStart));
    const from = loopStart + e.start;
    const to = past ? cut : from + e.length;
    const note = toNote({ event: e, channel: e.part, envelope: envelopeOf(e) }, timeline, {
      from,
      to,
    });

    return ringsOut(e.part)
      ? { ...note, duration: lengthFrom(timeline, position(from), e.length) }
      : note;
  });
}

/**
 * What covers the absolute step `at` but began earlier in its bar, to be struck again there for
 * the rest of its length: the notes starting at or after the step `since` and before the time
 * `before`. What rings out is never struck again.
 */
export function joiningNotes(
  { sequence, envelopeOf }: Loop,
  timeline: Timeline,
  { at, since, before }: { readonly at: Step; readonly since: Step; readonly before: Seconds },
): readonly SoundNote[] {
  const loopStep = step(at % sequence.length);
  const here: Position = position(loopStep);
  const startOf = (e: NoteEvent) => position(at - loopStep + e.start);

  return coveringAt(sequence, here)
    .filter((e) => !ringsOut(e.part) && comparePlaces(e.start, here) < 0)
    .filter((e) => comparePlaces(startOf(e), position(since)) >= 0)
    .filter((e) => stepTime(timeline, startOf(e)) < before)
    .map((e) => {
      const to = at - loopStep + e.start + e.length;

      return toNote({ event: e, channel: e.part, envelope: envelopeOf(e) }, timeline, {
        from: at,
        to,
      });
    });
}
