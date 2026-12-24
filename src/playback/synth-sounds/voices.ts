import type { Envelope } from 'tone/build/esm/component/envelope/Envelope.js';
import type { Gain } from 'tone/build/esm/core/context/Gain.js';
import { FMSynth } from 'tone/build/esm/instrument/FMSynth.js';
import { MonoSynth } from 'tone/build/esm/instrument/MonoSynth.js';
import { Synth } from 'tone/build/esm/instrument/Synth.js';
import { SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { Midi } from '$core/theory';
import type { SoundId, Velocity } from '$core/sound';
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

/** One note at a time on a Tone synth, which can be used again after a reset. */
export class Voice implements StockedVoice {
  private readonly firstFrequency: number;

  constructor(private readonly instrument: Instrument) {
    this.firstFrequency = Number(instrument.frequency.value);
  }

  connect(output: Gain): void {
    this.instrument.connect(output);
  }

  attack(frequency: number, time: number, gain: number): void {
    this.instrument.triggerAttack(frequency, time, gain);
  }

  release(time: number): void {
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

  private close(envelope: Envelope): void {
    envelope.cancel(AFTER_FIRST_VALUE);
  }
}

/** Makes a voice not yet wired to an output, with the seconds its release keeps ringing. */
export interface VoiceFactory {
  readonly create: () => Voice;
  readonly releaseSeconds: number;
}

const ELECTRIC_PIANO_RELEASE = 1.2;

const SOFT_PAD_RELEASE = 1.5;

const PLUCK_RELEASE = 0.15;

/** Short, so that one low note does not ring into the next. */
const ROUND_BASS_RELEASE = 0.12;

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
      envelope: { attack: 0.005, decay: 0.8, sustain: 0.35, release: ELECTRIC_PIANO_RELEASE },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0.1, release: 0.5 },
    }),
  );
}

/**
 * A soft pad: a plain triangle wave that fades in slowly and out over a second and a half. Its
 * sustain (0.35) matches the electric piano's held level, and neither sets a volume.
 */
function createSoftPad(): Voice {
  return new Voice(
    new Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.6, decay: 0.4, sustain: 0.35, release: SOFT_PAD_RELEASE },
    }),
  );
}

/** A pluck: a bright FM tone that starts at once, dies away quickly and never sustains. */
function createPluck(): Voice {
  return new Voice(
    new FMSynth({
      harmonicity: 2,
      modulationIndex: 4,
      oscillator: { type: 'sine' },
      modulation: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.25, sustain: 0, release: PLUCK_RELEASE },
      modulationEnvelope: { attack: 0.001, decay: 0.15, sustain: 0, release: PLUCK_RELEASE },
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
      envelope: { attack: 0.008, decay: 0.4, sustain: 0.5, release: ROUND_BASS_RELEASE },
      volume: ROUND_BASS_VOLUME_DB,
    }),
  );
}

const FACTORIES = new Map<SoundId, VoiceFactory>([
  [ELECTRIC_PIANO, { create: createElectricPiano, releaseSeconds: ELECTRIC_PIANO_RELEASE }],
  [SOFT_PAD, { create: createSoftPad, releaseSeconds: SOFT_PAD_RELEASE }],
  [PLUCK, { create: createPluck, releaseSeconds: PLUCK_RELEASE }],
  [ROUND_BASS, { create: createRoundBass, releaseSeconds: ROUND_BASS_RELEASE }],
]);

function factoryOf(id: SoundId): VoiceFactory {
  const factory = FACTORIES.get(id);

  if (factory === undefined) throw new Error(`No voice for catalogue sound: ${id}`);

  return factory;
}

/** One voice factory per sound of the catalogue; building it fails when a sound has no voice. */
export const VOICES: ReadonlyMap<SoundId, VoiceFactory> = new Map(
  SYNTH_CATALOGUE.sounds.map((sound) => [sound.id, factoryOf(sound.id)]),
);
