/** The kits' buffers, and playing them: each hit is one buffer source into its channel. */
import { connect } from 'tone/build/esm/core/context/ToneAudioNode.js';
import type { Gain } from 'tone/build/esm/core/context/Gain.js';
import { DRUMS, drumOf } from '$core/drums';
import type { Drum } from '$core/drums';
import { seconds, type Seconds } from '$core/time';
import type { SoundId } from '$core/sound';
import type { Channel, LoadOptions, SoundNote } from '$playback/player';
import { SYNTH_KITS } from '$playback/synth-catalogue';
import { KitHits, type Silenceable } from './kit-hits';
import { SharedLoads, kitSamples, loadingAborted, pageTurn } from './kit-loader';
import type { KitId } from './kits';
import { velocityToGain } from './voices';

/** How long a hit that is stopped takes to fade: the open hat's end, and whatever is silenced. */
const FADE_SECONDS = 0.012;

type Buffers = Readonly<Record<Drum, AudioBuffer>>;

function isKitId(sound: SoundId): sound is SoundId & KitId {
  return SYNTH_KITS.some(({ id }) => id === sound);
}

export class KitPlayer {
  private readonly buffers = new Map<SoundId, Buffers>();
  private readonly loads = new SharedLoads<SoundId>();
  private readonly hits = new KitHits<Silenceable>();

  /** `level` is a hit's gain at full velocity, before its channel's own. */
  constructor(
    private readonly context: AudioContext,
    private readonly level: number,
  ) {}

  /** Whether the sound is a kit, loaded or not. */
  has(sound: SoundId): boolean {
    return isKitId(sound);
  }

  isLoaded(sound: SoundId): boolean {
    return this.buffers.has(sound);
  }

  load(sound: SoundId, { signal, onProgress }: LoadOptions): Promise<void> {
    if (!isKitId(sound)) return Promise.reject(new Error(`Unknown kit: ${sound}`));

    if (signal?.aborted) return Promise.reject(loadingAborted());

    const ready = this.buffers.has(sound)
      ? Promise.resolve()
      : this.loads.load(sound, (stop) => this.make(sound, stop), signal);

    return ready.then(() => {
      onProgress?.(1);
    });
  }

  /** Drops the buffers. What rings keeps its own, and rings on. */
  unload(sound: SoundId): void {
    this.loads.abort(sound);
    this.buffers.delete(sound);
  }

  play(note: SoundNote, output: Gain): void {
    const buffers = this.buffers.get(note.sound);

    if (buffers === undefined) throw new Error(`Sound not loaded: ${note.sound}`);

    const drum = drumOf(note.pitch);

    if (drum === null) return;

    const buffer = buffers[drum];
    const hit = this.strike(note, buffer, output);
    const end = note.time + note.duration;
    const died = note.time + buffer.duration;
    const choked = drum === 'open' && end < died;

    this.hits.prune(seconds(this.context.currentTime));
    this.hits.add(note, seconds(choked ? end : died), hit);

    if (choked) hit.stop(seconds(end));
  }

  cancelFrom(time: Seconds): void {
    this.hits.cancelFrom(time);
  }

  releaseAll(time: Seconds, channel?: Channel): void {
    this.hits.releaseAll(time, channel);
  }

  dispose(): void {
    this.hits.cancelFrom(seconds(0));
    SYNTH_KITS.forEach(({ id }) => {
      this.unload(id);
    });
  }

  private async make(kit: SoundId & KitId, signal: AbortSignal): Promise<void> {
    const { sampleRate } = this.context;
    const samples = await kitSamples(kit, sampleRate, { rest: pageTurn, signal });
    const made = DRUMS.map((drum) => {
      const buffer = this.context.createBuffer(1, samples[drum].length, sampleRate);

      buffer.copyToChannel(samples[drum], 0);

      return [drum, buffer] as const;
    });

    this.buffers.set(kit, Object.fromEntries(made) as Record<Drum, AudioBuffer>);
  }

  private strike(note: SoundNote, buffer: AudioBuffer, output: Gain): Silenceable {
    const level = velocityToGain(note.velocity) * this.level;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();

    const disconnect = () => {
      source.disconnect();
      gain.disconnect();
    };

    source.buffer = buffer;
    gain.gain.value = level;
    source.connect(gain);
    connect(gain, output);
    source.onended = disconnect;
    source.start(note.time);

    return {
      stop: (at) => {
        // Takes back a fade set for later, which this one comes before.
        gain.gain.cancelScheduledValues(at);
        gain.gain.setValueAtTime(level, at);
        gain.gain.linearRampToValueAtTime(0, at + FADE_SECONDS);
        source.stop(at + FADE_SECONDS);
      },
      drop: () => {
        source.stop();
        disconnect();
      },
    };
  }
}
