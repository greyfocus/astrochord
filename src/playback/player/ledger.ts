import type { Midi } from '$core/theory';
import { seconds, type Seconds } from '$core/time';
import type { SoundId } from '$core/sound';
import type { Channel } from './channels';

export interface LedgerEntry<H> {
  readonly channel: Channel;
  readonly sound: SoundId;
  readonly pitch: Midi;
  readonly time: Seconds;
  end: Seconds;
  readonly handle: H;
}

export interface EarlyRelease<H> {
  readonly handle: H;
  readonly at: Seconds;
}

/** Whether two notes are one string of one instrument, which has one sound at a time. */
export function samePitch(
  a: Pick<LedgerEntry<unknown>, 'channel' | 'sound' | 'pitch'>,
  b: Pick<LedgerEntry<unknown>, 'channel' | 'sound' | 'pitch'>,
): boolean {
  return a.channel === b.channel && a.sound === b.sound && a.pitch === b.pitch;
}

/**
 * The notes an engine has been given, so that every engine treats a repeated
 * pitch alike: the earlier note is released when the later one starts, if both
 * are of one channel and sound.
 */
export class NoteLedger<H> {
  private entries: LedgerEntry<H>[] = [];

  /** Records a note and returns the early releases the engine must apply. */
  add(entry: LedgerEntry<H>): readonly EarlyRelease<H>[] {
    const releases: EarlyRelease<H>[] = [];
    const same = this.entries.filter((e) => samePitch(e, entry));

    for (const earlier of same) {
      if (earlier.time <= entry.time && earlier.end > entry.time) {
        releases.push({ handle: earlier.handle, at: entry.time });
        earlier.end = entry.time;
      }
    }

    const next = Math.min(
      ...same.filter((e) => e.time > entry.time && e.time < entry.end).map((e) => e.time),
    );

    const own = { ...entry };

    if (next < entry.end) {
      own.end = seconds(next);
      releases.push({ handle: entry.handle, at: own.end });
    }

    this.entries.push(own);

    return releases;
  }

  /**
   * Removes and returns the notes that start at or after `time`. If such a
   * note cut an earlier note short, that earlier note's end is not restored.
   */
  cancelFrom(time: Seconds): readonly H[] {
    const taken = this.entries.filter((e) => e.time >= time);

    this.entries = this.entries.filter((e) => e.time < time);

    return taken.map((e) => e.handle);
  }

  /**
   * Returns the notes sounding at `time`, of one channel if given, and ends them
   * there. They stay on record until `prune` passes their new end, so a
   * release ahead of the clock can still be brought forward by an earlier one.
   */
  releaseAll(time: Seconds, channel?: Channel): readonly H[] {
    const sounding = this.entries.filter(
      (e) => e.time < time && time < e.end && (channel === undefined || e.channel === channel),
    );

    for (const entry of sounding) entry.end = time;

    return sounding.map((e) => e.handle);
  }

  /** Forgets the notes that ended at or before `time`. */
  prune(time: Seconds): void {
    this.entries = this.entries.filter((e) => e.end > time);
  }

  /** Forgets every note of one sound, for when the engine unloads it. */
  forget(sound: SoundId): void {
    this.entries = this.entries.filter((e) => e.sound !== sound);
  }
}
