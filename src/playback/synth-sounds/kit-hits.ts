/** Which kit hits sound, and until when; no Web Audio (ADR 0038). */
import type { Seconds } from '$core/time';
import type { Channel, SoundNote } from '$playback/player';

/** What an engine does to a hit: fades it from a time, or takes it back before it begins. */
export interface Silenceable {
  stop(at: Seconds): void;
  drop(): void;
}

interface Entry<H> {
  readonly channel: Channel;
  readonly time: Seconds;
  /** From when the hit has died away, or is fading out. */
  silentAt: Seconds;
  readonly handle: H;
}

/**
 * The hits of the kits. A hit sounds past its note, so it is kept until it has died away, and
 * neither its end nor another hit on its key touches it: that is why none is in the NoteLedger.
 */
export class KitHits<H extends Silenceable> {
  private entries: Entry<H>[] = [];

  add({ channel, time }: SoundNote, silentAt: Seconds, handle: H): void {
    this.entries.push({ channel, time, silentAt, handle });
  }

  /** Drops those not begun by `time`. */
  cancelFrom(time: Seconds): void {
    this.entries
      .filter((e) => e.time >= time)
      .forEach(({ handle }) => {
        handle.drop();
      });
    this.entries = this.entries.filter((e) => e.time < time);
  }

  /** Stops what began before `time` and still sounds; a hit at `time` itself is left. */
  releaseAll(time: Seconds, channel?: Channel): void {
    for (const entry of this.entries) {
      const meant = channel === undefined || entry.channel === channel;

      if (meant && entry.time < time && time < entry.silentAt) {
        entry.silentAt = time;
        entry.handle.stop(time);
      }
    }
  }

  /** Forgets the hits that have died away by `time`. */
  prune(time: Seconds): void {
    this.entries = this.entries.filter((e) => e.silentAt > time);
  }
}
