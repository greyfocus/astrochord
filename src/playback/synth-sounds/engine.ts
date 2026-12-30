import { getContext, setContext } from 'tone/build/esm/core/Global.js';
import { Context } from 'tone/build/esm/core/context/Context.js';
import type { BaseContext } from 'tone/build/esm/core/context/BaseContext.js';
import { Gain } from 'tone/build/esm/core/context/Gain.js';
import { MS_PER_SECOND, seconds, type Seconds } from '$core/time';
import type { SoundId, SoundInfo } from '$core/sound';
import {
  NoteLedger,
  samePitch,
  type Channel,
  type EngineSetup,
  type LoadOptions,
  type SoundEngine,
  type SoundNote,
} from '$playback/player';
import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import { KitPlayer } from './kit-player';
import { createLimiter, type Limiter } from './limiter';
import { Ringing } from './ringing';
import { VoiceStock } from './voice-stock';
import { VOICES, frequencyOf, velocityToGain } from './voices';
import type { Voice, VoiceFactory } from './voices';

// The gain of a channel at full level. Two parts in the electric piano, with chords tapped over them,
// stay under full scale at this value: a tapped chord sounds beside the loop's same notes, on a
// channel of its own, instead of cutting them (ADR 0027). The pad's sustain matches the electric
// piano's held level, but its slowly fading chords still add up past full scale; the limiter the
// channels meet in holds those.
const OUTPUT_GAIN = 0.48;

/**
 * A hit's gain at full velocity on a channel at full level: the drums were heard and chosen at this
 * against the other parts.
 */
const DRUM_GAIN = 0.52;

/** How long a channel takes to reach a new gain, so that it does not click. */
const GAIN_RAMP_SECONDS = 0.02;

interface Active {
  readonly ringing: Ringing<Voice>;
  timer: ReturnType<typeof setTimeout> | undefined;
}

class SynthEngine implements SoundEngine {
  readonly defaultSound = SYNTH_CATALOGUE.fallback;
  private readonly loaded = new Map<SoundId, VoiceFactory>();
  private readonly channels = new Map<Channel, Gain>();
  private readonly stock = new VoiceStock<SoundId, Voice>();
  private readonly active = new Map<number, Active>();
  private readonly ledger = new NoteLedger<number>();
  private nextHandle = 0;
  private readonly toneContext: BaseContext;
  private readonly limiter: Limiter;
  private readonly kits: KitPlayer;

  constructor(private readonly setup: EngineSetup) {
    // Tone adopts this context globally, so one engine per app. Never dispose Tone's Context: that
    // closes the shared AudioContext. Tone also sets rawContext.onstatechange, so other code must
    // watch the state with addEventListener('statechange'), never by assigning onstatechange.
    setContext(setup.context);
    this.toneContext = getContext();
    this.limiter = createLimiter(setup.context, setup.output);
    // The channel's gain has the output gain in it, so it is taken out of the drums' own.
    this.kits = new KitPlayer(setup.context, DRUM_GAIN / OUTPUT_GAIN);
  }

  sounds(): readonly SoundInfo[] {
    return SYNTH_CATALOGUE.sounds;
  }

  load(sound: SoundId, options: LoadOptions = {}): Promise<void> {
    if (this.kits.has(sound)) return this.kits.load(sound, options);

    const factory = VOICES.get(sound);

    if (factory === undefined) {
      return Promise.reject(new Error(`Unknown sound: ${sound}`));
    }

    if (options.signal?.aborted === true) {
      return Promise.reject(new DOMException('Loading was aborted', 'AbortError'));
    }

    this.loaded.set(sound, factory);

    this.stock.add(sound, factory.create);
    options.onProgress?.(1);

    return Promise.resolve();
  }

  unload(sound: SoundId): void {
    // First, so that the voices still playing are disposed of rather than kept.
    this.stock.remove(sound);

    for (const [handle, { ringing }] of this.active) {
      if (ringing.note.sound === sound) this.endVoice(handle);
    }

    this.kits.unload(sound);
    this.loaded.delete(sound);
    this.ledger.forget(sound);
  }

  isLoaded(sound: SoundId): boolean {
    return this.loaded.has(sound) || this.kits.isLoaded(sound);
  }

  setGain(channel: Channel, gain: number, at?: Seconds): void {
    const value = gain * OUTPUT_GAIN;
    const now = this.setup.context.currentTime;
    const ahead = at !== undefined && at > now;

    // A new channel starts at its gain: nothing sounds through it yet to click. A change for later
    // starts it at full gain, as every channel is until then.
    if (!this.channels.has(channel) && !ahead) {
      this.gainFor(channel, value);

      return;
    }

    const param = this.gainFor(channel).gain;

    // While the context's time is 0, audio has not started and nothing can click: a value due now
    // is set outright. A change for later is always a ramp: a bare value at its time would make the
    // next call for that time need cancelAndHoldAtTime, which some browsers lack.
    if (now === 0 && !ahead) {
      param.cancelScheduledValues(0);
      param.setValueAtTime(value, 0);

      return;
    }

    // The start is given because Tone's own "now" runs a little ahead of the audio clock. The ramp
    // drops what was scheduled after its start.
    param.linearRampTo(value, GAIN_RAMP_SECONDS, at ?? now);
  }

  play(note: SoundNote): void {
    if (this.kits.has(note.sound)) {
      this.kits.play(note, this.gainFor(note.channel));

      return;
    }

    const factory = this.loaded.get(note.sound);

    if (factory === undefined) {
      throw new Error(`Sound not loaded: ${note.sound}`);
    }

    const handle = this.nextHandle++;
    const voice = this.stock.take(note.sound);
    const end = seconds(note.time + note.duration);

    voice.connect(this.gainFor(note.channel));
    voice.attack({
      frequency: frequencyOf(note.pitch),
      time: note.time,
      gain: velocityToGain(note.velocity),
      envelope: note.envelope,
    });
    voice.release(end);

    const ringing = new Ringing(note, voice, factory.soundRelease);

    this.takeOverTails(ringing);
    this.active.set(handle, { ringing, timer: undefined });
    this.scheduleEnd(handle);

    const { channel, sound, pitch, time } = note;
    const entry = { channel, sound, pitch, time, end, handle };

    // The ledger may name one handle twice (a later release, then an earlier one): the earliest wins.
    for (const { handle: h, at } of this.ledger.add(entry)) {
      this.releaseEarly(h, at);
    }
  }

  cancelFrom(time: Seconds): void {
    this.kits.cancelFrom(time);
    this.ledger.cancelFrom(time).forEach((handle) => {
      this.endVoice(handle);
    });
  }

  releaseAll(time: Seconds, channel?: Channel): void {
    this.kits.releaseAll(time, channel);

    for (const handle of this.ledger.releaseAll(time, channel)) {
      this.releaseEarly(handle, time);
    }
  }

  dispose(): void {
    this.kits.dispose();
    this.stock.dispose();
    [...this.active.keys()].forEach((handle) => {
      this.endVoice(handle);
    });
    this.channels.forEach((gain) => {
      gain.dispose();
    });
    this.channels.clear();
    this.limiter.dispose();
    this.loaded.clear();

    // Tone's wrapper of the old context keeps a worker ticking for good; stop it (offline = none).
    // Not `close()`: that would close the shared AudioContext and reject without being awaited.
    if (this.toneContext instanceof Context) this.toneContext.clockSource = 'offline';
  }

  /** The channel's gain node, made at `value` the first time it is needed. */
  private gainFor(channel: Channel, value = OUTPUT_GAIN): Gain {
    const made = this.channels.get(channel);

    if (made !== undefined) return made;

    const gain = new Gain(value);

    gain.connect(this.limiter.input);
    this.channels.set(channel, gain);

    return gain;
  }

  /** Fades the long tails on this note's pitch from its start, and its own from the next one's. */
  private takeOverTails(added: Ringing<Voice>): void {
    const { note } = added;
    const same = [...this.active].filter(([, { ringing }]) => samePitch(ringing.note, note));

    for (const [handle, { ringing }] of same) {
      if (ringing.note.time < note.time && ringing.takenOverBy(note)) this.scheduleEnd(handle);
    }

    const later = same.map(([, { ringing }]) => ringing.note).filter((n) => n.time > note.time);
    const [next] = later.sort((a, b) => a.time - b.time);

    if (next !== undefined) added.takenOverBy(next);
  }

  private releaseEarly(handle: number, at: Seconds): void {
    const ringing = this.active.get(handle)?.ringing;

    if (ringing === undefined) return;

    if (at <= ringing.note.time) {
      // Tone drops a release at the start of the attack, so the voice would ring on:
      // it is silent anyway.
      this.endVoice(handle);

      return;
    }

    if (ringing.release(at)) this.scheduleEnd(handle);
  }

  /** Gives the voice back once its release has died away, by the audio clock. */
  private scheduleEnd(handle: number): void {
    const note = this.active.get(handle);

    if (note === undefined) return;

    clearTimeout(note.timer);

    const wait = note.ringing.silentAt - this.setup.context.currentTime;

    note.timer = setTimeout(
      () => {
        this.endVoice(handle);
        this.ledger.prune(seconds(this.setup.context.currentTime));
      },
      Math.max(0, wait) * MS_PER_SECOND,
    );
  }

  /** Silences the note at once; its voice goes back to the stock. */
  private endVoice(handle: number): void {
    const note = this.active.get(handle);

    if (note === undefined) return;

    clearTimeout(note.timer);
    this.active.delete(handle);
    this.stock.giveBack(note.ringing.note.sound, note.ringing.voice);
  }
}

export function createSynthEngine(setup: EngineSetup): SoundEngine {
  return new SynthEngine(setup);
}
