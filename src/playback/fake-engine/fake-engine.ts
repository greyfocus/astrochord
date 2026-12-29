import type { Midi } from '$core/theory';
import { seconds, type Seconds } from '$core/time';
import type { SoundId, SoundInfo } from '$core/sound';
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

/** A gain a channel has from a time on. */
interface GainChange {
  readonly from: number;
  readonly gain: number;
}

export type StruckNote = SoundNote & { readonly end: Seconds };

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
    for (const handle of this.ledger.cancelFrom(time)) {
      this.record(handle).cancelled = true;
    }
  }

  releaseAll(time: Seconds, channel?: Channel): void {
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
