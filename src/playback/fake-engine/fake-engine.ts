import { DRUM_KEYS } from '$core/drums';
import type { Midi } from '$core/theory';
import { seconds, type Seconds } from '$core/time';
import { isKit, type SoundId, type SoundInfo } from '$core/sound';
import {
  NoteLedger,
  type Channel,
  type LoadOptions,
  type SoundEngine,
  type SoundNote,
} from '$playback/player';

interface Played {
  readonly note: SoundNote;
  end: Seconds;
  cancelled: boolean;
}

/** How long a kit's hit is taken to ring, whatever its note's length (ADR 0038). */
export const HIT_RINGS_SECONDS = 1;

/** A gain a channel has from a time on. */
interface GainChange {
  readonly from: number;
  readonly gain: number;
}

export type StruckNote = SoundNote & { readonly end: Seconds };

/** An open hat ends with its note; every other hit rings out by itself. */
function hitEnd({ pitch, time, duration }: SoundNote): Seconds {
  return seconds(time + (pitch === DRUM_KEYS.open ? duration : HIT_RINGS_SECONDS));
}

/** The test double of ADR 0021: records notes and works out what would sound. */
export class FakeSoundEngine implements SoundEngine {
  readonly defaultSound: SoundId;
  private readonly catalogue: readonly SoundInfo[];
  private readonly loaded = new Set<SoundId>();
  private readonly records: Played[] = [];
  private readonly ledger = new NoteLedger<number>();
  private readonly gains = new Map<Channel, readonly GainChange[]>();

  constructor(sounds: readonly SoundInfo[], options: { loaded?: boolean } = {}) {
    const [first] = sounds;

    if (first === undefined) {
      throw new RangeError('A sound engine needs at least one sound');
    }

    this.catalogue = sounds;
    this.defaultSound = first.id;

    if (options.loaded !== false) {
      sounds.forEach((s) => this.loaded.add(s.id));
    }
  }

  /** Every note handed to the engine, cancelled ones included. */
  get played(): readonly SoundNote[] {
    return this.records.map((r) => r.note);
  }

  /** The notes handed over and not cancelled, each with the end it came to. */
  get struck(): readonly StruckNote[] {
    return this.records.filter((r) => !r.cancelled).map((r) => ({ ...r.note, end: r.end }));
  }

  sounds(): readonly SoundInfo[] {
    return this.catalogue;
  }

  load(sound: SoundId, options: LoadOptions = {}): Promise<void> {
    if (!this.catalogue.some((s) => s.id === sound)) {
      return Promise.reject(new Error(`Unknown sound: ${sound}`));
    }

    if (options.signal?.aborted === true) {
      return Promise.reject(new DOMException('Loading was aborted', 'AbortError'));
    }

    this.loaded.add(sound);
    options.onProgress?.(1);

    return Promise.resolve();
  }

  unload(sound: SoundId): void {
    this.loaded.delete(sound);
    this.ledger.forget(sound);
  }

  isLoaded(sound: SoundId): boolean {
    return this.loaded.has(sound);
  }

  setGain(channel: Channel, gain: number, at?: Seconds): void {
    const from = at ?? Number.NEGATIVE_INFINITY;
    const earlier = (this.gains.get(channel) ?? []).filter((change) => change.from < from);

    this.gains.set(channel, [...earlier, { from, gain }]);
  }

  /** The last gain set for a channel; 1 until one is set. */
  gainOf(channel: Channel): number {
    return this.gains.get(channel)?.at(-1)?.gain ?? 1;
  }

  /** The gain a channel has at a time; a call without a time reaches back to the start. */
  gainAt(channel: Channel, time: Seconds): number {
    const begun = (this.gains.get(channel) ?? []).filter((change) => change.from <= time);

    return begun.at(-1)?.gain ?? 1;
  }

  play(note: SoundNote): void {
    if (!this.isLoaded(note.sound)) {
      throw new Error(`Sound not loaded: ${note.sound}`);
    }

    const handle = this.records.length;

    if (this.isKitNote(note)) {
      this.records.push({ note, end: hitEnd(note), cancelled: false });

      return;
    }

    const end = seconds(note.time + note.duration);

    this.records.push({ note, end, cancelled: false });

    for (const { handle: h, at } of this.ledger.add({
      channel: note.channel,
      sound: note.sound,
      pitch: note.pitch,
      time: note.time,
      end,
      handle,
    })) {
      this.endAt(h, at);
    }
  }

  cancelFrom(time: Seconds): void {
    for (const hit of this.hits()) {
      if (hit.note.time >= time) hit.cancelled = true;
    }

    for (const handle of this.ledger.cancelFrom(time)) {
      this.record(handle).cancelled = true;
    }
  }

  releaseAll(time: Seconds, channel?: Channel): void {
    for (const hit of this.hits()) {
      const meant = channel === undefined || hit.note.channel === channel;

      if (meant && hit.note.time < time && time < hit.end) hit.end = time;
    }

    for (const handle of this.ledger.releaseAll(time, channel)) {
      this.endAt(handle, time);
    }
  }

  dispose(): void {
    this.loaded.clear();
  }

  /** The pitches sounding at a time, lowest first. */
  soundingAt(time: Seconds): readonly Midi[] {
    return this.records
      .filter((r) => !r.cancelled && r.note.time <= time && time < r.end)
      .map((r) => r.note.pitch)
      .sort((a, b) => a - b);
  }

  private isKitNote({ sound }: SoundNote): boolean {
    return this.catalogue.some((s) => s.id === sound && isKit(s));
  }

  /** A kit's notes are in no ledger: nothing but `releaseAll` and `cancelFrom` ends them. */
  private hits(): readonly Played[] {
    return this.records.filter((r) => this.isKitNote(r.note));
  }

  private endAt(handle: number, at: Seconds): void {
    this.record(handle).end = at;
  }

  private record(handle: number): Played {
    const found = this.records[handle];

    if (found === undefined) {
      throw new Error(`No note with handle ${String(handle)}`);
    }

    return found;
  }
}
