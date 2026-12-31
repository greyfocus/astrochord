/** A stretch of the oracle's timeline, and which notes of the held parts sound in it. */
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { SoundId } from '$core/sound';
import type { Swing } from '$core/swing';
import type { Midi } from '$core/theory';

import type { TempoMap } from './tempo-map';

/** Within a nanosecond. */
export const SAME_TIME = 1e-9;

/** In steps, far below the shortest note. */
export const SAME_PLACE = 1e-6;

/**
 * A part's notes that began before `before` are silent until `until`, but for the pitches that
 * ring on, which another loop may have starting elsewhere.
 */
export interface Mute {
  readonly before: number;
  readonly until: number;
  readonly rings: ReadonlySet<Midi>;
}

/** A note as it sounds, on the clock. */
export interface Sounding {
  readonly part: Part;
  readonly sound: SoundId;
  readonly pitch: Midi;
  readonly start: number;
  readonly until: number;
}

/** A loop, and what takes a step of the timeline to its place in it, round and round. */
export interface Placed {
  readonly loop: Sequence;
  readonly offset: number;
}

/** From one edit to the next: the loop, where the timeline's steps fall in it, the silences. */
export interface Epoch extends Placed {
  readonly from: number;
  readonly swing: Swing;
  readonly mutes: ReadonlyMap<Part, Mute>;
  /** Notes of the loops before that sound on beside its own. */
  readonly carried: readonly Sounding[];
  /**
   * For a loop that waits with a new swing, the parts something else has changed too, whose notes
   * end where it starts. Null for every other loop.
   */
  readonly released: ReadonlySet<Part> | null;
}

/** Where the pass of a loop that holds the step or place `at` starts. */
export function passStart({ loop, offset }: Placed, at: number): number {
  return at - ((at + offset) % loop.length);
}

/**
 * The mute of a part an edit leaves alike: what rang on stays heard, and what was silent stays so
 * until its join. Null when nothing of it is silent any more.
 */
export function keptMute(
  mute: Mute,
  time: number,
  was: readonly NoteEvent[],
  silenced: (e: NoteEvent) => boolean,
): Mute | null {
  if (was.every(silenced)) return { before: time, until: mute.until, rings: new Set() };

  if (time >= mute.until - SAME_TIME || !was.some(silenced)) return null;

  const rings = new Set(was.filter((e) => !silenced(e)).map((e) => e.pitch));

  return { before: time, until: mute.until, rings };
}

/** What sounds of the parts whose notes are held for their length. */
export class HeldNotes {
  constructor(private readonly tempos: TempoMap) {}

  /** The notes of a part sounding at `time`: those carried into the epoch and its loop's own. */
  at(time: number, part: Part, epoch: Epoch): readonly Sounding[] {
    const steps = this.tempos.stepsAt(time);
    const pass = passStart(epoch, steps);
    const within = steps - pass;
    const mute = epoch.mutes.get(part);
    const carried = epoch.carried.filter((note) => note.part === part && time < note.until);
    const own = epoch.loop.events
      .filter((e) => e.part === part && e.start <= within && within < e.start + e.length)
      .map((e) => {
        const joined = mute !== undefined && this.hushes(mute, pass, e);

        return {
          part,
          sound: e.sound,
          pitch: e.pitch,
          start: joined ? mute.until : this.tempos.timeOf(pass + e.start),
          until: this.tempos.timeOf(pass + e.start + e.length),
        };
      });

    return [...carried, ...own.filter((note) => note.start <= time)];
  }

  /** The notes a loop has covering `time` that began before it. */
  begun(placed: Placed, part: Part, time: number): readonly NoteEvent[] {
    const covered = this.tempos.stepsAt(time) + SAME_PLACE;
    const pass = passStart(placed, covered);

    return placed.loop.events.filter(
      (e) =>
        e.part === part &&
        pass + e.start <= covered &&
        covered < pass + e.start + e.length &&
        this.tempos.timeOf(pass + e.start) < time - SAME_TIME,
    );
  }

  /** Whether `mute` silences a note of the pass of its loop that starts at the step `pass`. */
  hushes(mute: Mute, pass: number, e: NoteEvent): boolean {
    return !mute.rings.has(e.pitch) && this.tempos.timeOf(pass + e.start) < mute.before - SAME_TIME;
  }

  /**
   * A note that sounds on after an edit at `time` ends where the new loop strikes its pitch and sound before
   * `to`, and for good: those strikes are handed over at once, and an engine cannot take back what
   * one of them cut, should a later edit drop it.
   */
  cutShort(
    note: Sounding,
    { loop, offset }: Placed,
    { time, to }: { readonly time: number; readonly to: number },
  ): Sounding {
    const pass = passStart({ loop, offset }, this.tempos.stepsAt(time));
    const strikes = loop.events
      .filter((e) => e.part === note.part && e.sound === note.sound && e.pitch === note.pitch)
      .flatMap((e) => [pass + e.start, pass + loop.length + e.start])
      .map((at) => this.tempos.timeOf(at))
      .filter((at) => at > time - SAME_TIME && at < to - SAME_TIME);

    return { ...note, until: Math.min(note.until, ...strikes) };
  }
}
