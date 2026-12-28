import { seconds } from '$core/time';
import type { Seconds } from '$core/time';
import type { SoundNote } from '$playback/player';

/** A tail taken over fades as the new note comes in, but no faster than this: it would click. */
const SHORTEST_FADE_SECONDS = 0.1;

/** Nor slower than this, or a slow new note would leave many tails ringing. */
const LONGEST_FADE_SECONDS = 0.4;

/** What ends a note: see `Voice.release`. */
interface Releasable {
  release(time: number, fade?: number): void;
}

/** Whether two notes are the same string of the same instrument. */
export function samePitch(a: SoundNote, b: SoundNote): boolean {
  return a.channel === b.channel && a.sound === b.sound && a.pitch === b.pitch;
}

/** A note given to a voice: when it is released, and how long it rings from there. */
export class Ringing<V extends Releasable> {
  private releasedAt: Seconds;
  /** What a takeover put in the place of the note's release; every later release has it too. */
  private fade: Seconds | null = null;

  /** `soundRelease` is the release the note's sound was made with. */
  constructor(
    readonly note: SoundNote,
    readonly voice: V,
    private readonly soundRelease: Seconds,
  ) {
    this.releasedAt = seconds(note.time + note.duration);
  }

  get silentAt(): Seconds {
    return seconds(this.releasedAt + (this.fade ?? this.note.envelope.release));
  }

  /** Releases the note at `at`, unless it is released sooner. Returns whether anything changed. */
  release(at: Seconds): boolean {
    if (at >= this.releasedAt) return false;

    this.releaseAt(at);

    return true;
  }

  /**
   * A later note on the same pitch takes over a tail longer than the sound's own, whether this
   * note is still held then or rings on after its end: it fades out as the later one comes in
   * (ADR 0032). One silent sooner anyway is left alone. Returns whether anything changed.
   */
  takenOverBy(later: SoundNote): boolean {
    const { release } = this.note.envelope;

    if (release <= this.soundRelease) return false;

    if (this.fade !== null) return this.release(later.time);

    const { attack } = later.envelope;
    const fade = Math.min(LONGEST_FADE_SECONDS, Math.max(SHORTEST_FADE_SECONDS, attack));
    const end = Math.min(this.releasedAt, later.time);

    if (end + release <= later.time + fade) return false;

    this.fade = seconds(fade);
    this.releaseAt(later.time);

    return true;
  }

  private releaseAt(at: Seconds): void {
    this.releasedAt = at;
    this.voice.release(at, this.fade ?? undefined);
  }
}
