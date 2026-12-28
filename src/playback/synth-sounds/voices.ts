import type { Envelope as ToneEnvelope } from 'tone/build/esm/component/envelope/Envelope.js';
import type { Gain } from 'tone/build/esm/core/context/Gain.js';
import { FMSynth } from 'tone/build/esm/instrument/FMSynth.js';
import { MonoSynth } from 'tone/build/esm/instrument/MonoSynth.js';
import { Synth } from 'tone/build/esm/instrument/Synth.js';
import { SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { Midi } from '$core/theory';
import type { Seconds } from '$core/time';
import type { Envelope, SoundId, SoundInfo, Velocity } from '$core/sound';
import {
  ELECTRIC_PIANO,
  PLUCK,
  ROUND_BASS,
  SOFT_PAD,
  SYNTH_CATALOGUE,
} from '$playback/synth-catalogue';
import type { StockedVoice } from './voice-stock';

type Instrument = FMSynth | MonoSynth | Synth;

/**
 * Just after the start of the audio clock. An envelope's own first value is set at 0 and must stay
 * when what comes later is dropped, or Tone takes the envelope to be fully open and skips the next
 * attack. Tone treats times closer than 1e-6 as the same.
 */
const AFTER_FIRST_VALUE = 1e-5;

/**
 * Far too quiet to hear. At a sustain of 0 Tone stops the oscillator where the decay would end, even
 * when the note was released before and still rings: that clicks.
 */
const SUSTAIN_FLOOR = 1e-6;

interface Attack {
  readonly frequency: number;
  readonly time: number;
  readonly gain: number;
  /** Of loudness; that of the brightness is the voice's own (ADR 0032). */
  readonly envelope: Envelope;
}

/** One note at a time on a Tone synth, which can be used again after a reset. */
export class Voice implements StockedVoice {
  private readonly firstFrequency: number;

  constructor(private readonly instrument: Instrument) {
    this.firstFrequency = Number(instrument.frequency.value);
  }

  connect(output: Gain): void {
    this.instrument.connect(output);
  }

  attack({ frequency, time, gain, envelope }: Attack): void {
    // Tone reads them when it is triggered, so a voice used again takes the next note's.
    Object.assign(this.instrument.envelope, {
      ...envelope,
      sustain: Math.max(envelope.sustain, SUSTAIN_FLOOR),
    });
    this.instrument.triggerAttack(frequency, time, gain);
  }

  /** Ends the note at `time`; a `fade` in seconds takes the place of its release. */
  release(time: number, fade?: number): void {
    if (fade !== undefined) this.instrument.envelope.release = fade;

    this.instrument.triggerRelease(time);
  }

  /**
   * Leaves nothing of the last note. The voice is taken off its output too, so that the audio
   * thread skips it while it waits.
   */
  reset(): void {
    const { instrument } = this;

    instrument.disconnect();
    instrument.oscillator.unsync();
    this.close(instrument.envelope);

    if (instrument instanceof FMSynth) {
      instrument.modulation.unsync();
      this.close(instrument.modulationEnvelope);
    } else if (instrument instanceof MonoSynth) {
      this.close(instrument.filterEnvelope);
    }

    // An oscillator that starts within a block of samples reads the pitch at the block's start, so
    // the last note's would shift the phase of the next.
    instrument.frequency.cancelScheduledValues(0);
    instrument.frequency.setValueAtTime(this.firstFrequency, 0);
  }

  dispose(): void {
    this.instrument.dispose();
  }

  private close(envelope: ToneEnvelope): void {
    envelope.cancel(AFTER_FIRST_VALUE);
  }
}

export interface VoiceFactory {
  /** Makes a voice not yet wired to an output. */
  readonly create: () => Voice;
  /** The release the sound was made with: a longer one is taken over (ADR 0032). */
  readonly soundRelease: Seconds;
}

const ROUND_BASS_VOLUME_DB = -3;

/** High enough to keep overtones a phone's speaker can give, low enough to keep the tone round. */
const ROUND_BASS_CUTOFF_HZ = 650;

/** The tuning reference: the A above middle C (A3 here, ADR 0011) sounds at 440 Hz. */
const TUNING_NOTE = midi(69);

const TUNING_HZ = 440;

/** Exponent of the velocity-to-gain curve. */
const VELOCITY_CURVE = 1.5;

/**
 * A curve that makes quiet notes quieter than a straight line would (0.2 gives about 0.09).
 * Only the Round bass sets a volume (Tone's default is 0 dB), so elsewhere a note's level is this
 * gain times the envelope; headroom for chords comes from the engine's output gain and limiter.
 */
export function velocityToGain(velocity: Velocity): number {
  return velocity ** VELOCITY_CURVE;
}

export function frequencyOf(pitch: Midi): number {
  return TUNING_HZ * 2 ** ((pitch - TUNING_NOTE) / SEMITONES_PER_OCTAVE);
}

/** A mellow, clean electric piano: a sine carrier with a gentle, quickly fading bell. */
function createElectricPiano(): Voice {
  return new Voice(
    new FMSynth({
      harmonicity: 3.01,
      modulationIndex: 1.6,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0.1, release: 0.5 },
    }),
  );
}

/** A soft pad: a plain triangle wave, which its envelope fades in and out slowly. */
function createSoftPad(): Voice {
  return new Voice(new Synth({ oscillator: { type: 'triangle' } }));
}

/** A pluck: a bright FM tone that starts at once, dies away quickly and never sustains. */
function createPluck(): Voice {
  return new Voice(
    new FMSynth({
      harmonicity: 2,
      modulationIndex: 4,
      oscillator: { type: 'sine' },
      modulation: { type: 'triangle' },
      modulationEnvelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.15 },
    }),
  );
}

/**
 * A round bass: a sawtooth through a low-pass that does not move. The fixed filter gives low notes
 * their overtones and keeps high ones round.
 */
function createRoundBass(): Voice {
  return new Voice(
    new MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { type: 'lowpass', Q: 1, rolloff: -12 },
      // With no octaves to sweep, the cutoff stays at the base frequency.
      filterEnvelope: { baseFrequency: ROUND_BASS_CUTOFF_HZ, octaves: 0 },
      volume: ROUND_BASS_VOLUME_DB,
    }),
  );
}

const CREATORS = new Map<SoundId, () => Voice>([
  [ELECTRIC_PIANO, createElectricPiano],
  [SOFT_PAD, createSoftPad],
  [PLUCK, createPluck],
  [ROUND_BASS, createRoundBass],
]);

function factoryOf({ id, envelope }: SoundInfo): VoiceFactory {
  const create = CREATORS.get(id);

  if (create === undefined) throw new Error(`No voice for catalogue sound: ${id}`);

  return { create, soundRelease: envelope.release };
}

/** One voice factory per sound of the catalogue; building it fails when a sound has no voice. */
export const VOICES: ReadonlyMap<SoundId, VoiceFactory> = new Map(
  SYNTH_CATALOGUE.sounds.map((sound) => [sound.id, factoryOf(sound)]),
);
