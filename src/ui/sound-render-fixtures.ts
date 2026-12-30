// What the tests that render the engine offline share. Each makes its own contexts: only those test
// files may (ADR 0022, 0032).
import { vi } from 'vitest';

import { velocity } from '$core/sound';
import type { SoundId } from '$core/sound';
import { midi } from '$core/theory';
import type { Midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundEngine, SoundNote } from '$playback/player';
import { ELECTRIC_PIANO } from '$playback/synth-catalogue';
import { createLimiter, createSynthEngine } from '$playback/synth-sounds';

import { ownEnvelope } from './sound-loops-fixtures.js';

export const SAMPLE_RATE = 44100;

/** Some renders play many notes: on a slow machine one takes longer than a test may by default. */
export const RENDER_TIMEOUT_MS = 30_000;

/** Longer than any note of these tests and its release. */
const ALL_FREE_MS = 5000;

const TEST_VELOCITY = 0.8;
const MIDDLE_C = midi(60);
/** About the lowest a phone's own speaker gives. */
const SMALL_SPEAKER_HZ = 200;

/** Every voice is back and the spares are built. */
export function freeByTimers(): void {
  vi.advanceTimersByTime(ALL_FREE_MS);
}

export async function samplesOf(context: OfflineAudioContext): Promise<Float32Array> {
  const rendered = await context.startRendering();

  return rendered.getChannelData(0);
}

export function between(samples: Float32Array, from: number, to = Infinity): Float32Array {
  return samples.subarray(from * SAMPLE_RATE, Math.min(samples.length, to * SAMPLE_RATE));
}

export function peak(samples: Float32Array): number {
  return samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
}

export function rms(samples: Float32Array): number {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

/** The largest change from one sample to the next: a click is far larger than the sound's own. */
export function steepest(samples: Float32Array): number {
  return samples.reduce(
    (most, sample, i) => (i === 0 ? 0 : Math.max(most, Math.abs(sample - (samples[i - 1] ?? 0)))),
    0,
  );
}

/** One render less another, sample by sample. */
export const minus = (a: Float32Array, b: Float32Array) =>
  a.map((sample, i) => sample - (b[i] ?? 0));

export function engineOn(context: OfflineAudioContext, output: AudioNode = context.destination) {
  // The engine only needs what every context has; its type names the one the app gives it.
  return createSynthEngine({ context: context as unknown as AudioContext, output });
}

/** Renders what the engine makes of the notes, sent to `output` or else to the destination. */
export async function renderNotes(
  context: OfflineAudioContext,
  notes: readonly SoundNote[],
  output?: AudioNode,
): Promise<Float32Array> {
  const engine = engineOn(context, output);

  for (const sound of new Set(notes.map((note) => note.sound))) await engine.load(sound);

  notes.forEach((note) => {
    engine.play(note);
  });

  const samples = await samplesOf(context);

  engine.dispose();

  return samples;
}

interface Tone {
  readonly level: number;
  /** Whether the limiter is disposed of before anything is rendered. */
  readonly disposed?: boolean;
}

/** A steady tone sent through a limiter of the engine's kind. */
export async function toneThroughLimiter(
  context: OfflineAudioContext,
  { level, disposed = false }: Tone,
): Promise<Float32Array> {
  const limiter = createLimiter(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: 440 });

  tone.connect(new GainNode(context, { gain: level })).connect(limiter.input);
  tone.start();

  if (disposed) limiter.dispose();

  const samples = await samplesOf(context);

  limiter.dispose();

  return samples;
}

/** Not at 0: the output takes a moment to open once the context starts. */
export const NOTE_AT = 0.1;
/** Rendered past a note's end, for its release. */
const RELEASE_ROOM = 0.2;

/** The peak of one note alone, so that no other note's tail counts for it. */
export async function peakAlone(
  render: (length: number, notes: readonly SoundNote[]) => Promise<Float32Array>,
  note: SoundNote,
): Promise<number> {
  const length = NOTE_AT + note.duration + RELEASE_ROOM;

  return peak(await render(length, [{ ...note, time: seconds(NOTE_AT) }]));
}

/** A note at 0 in its sound's own envelope. */
export function single(sound: SoundId, pitch: Midi, length: number): SoundNote {
  return {
    channel: 'preview',
    sound,
    pitch,
    velocity: velocity(TEST_VELOCITY),
    time: seconds(0),
    duration: seconds(length),
    articulation: 'sustain',
    envelope: ownEnvelope(sound),
  };
}

/** An output to the destination that passes what a small speaker would. */
export function smallSpeaker(context: OfflineAudioContext): AudioNode {
  const highPass = () =>
    new BiquadFilterNode(context, { type: 'highpass', frequency: SMALL_SPEAKER_HZ });
  const first = highPass();

  first.connect(highPass()).connect(context.destination);

  return first;
}

export type GainCall = (engine: SoundEngine) => void;

/** When a gain set for later takes hold. */
export const CHANGE_AT = 0.3;
export const HALF = 0.5;

export const scaled = (samples: Float32Array) => samples.map((sample) => sample * HALF);

export const later: GainCall = (engine) => {
  engine.setGain('arp', 0, seconds(CHANGE_AT));
};

interface GainCalls {
  /** When `change` is called: 0 before audio has started, later while it runs. */
  readonly calledAt: number;
  readonly change?: GainCall | undefined;
  /** Called before audio has started. */
  readonly atStart?: GainCall | undefined;
}

/** One note on the `arp` channel for the whole of the context, at full gain but for the calls. */
export async function withGain(
  context: OfflineAudioContext,
  { calledAt, change, atStart }: GainCalls,
): Promise<Float32Array> {
  const engine = engineOn(context);

  await engine.load(ELECTRIC_PIANO);
  atStart?.(engine);

  const call = () => change?.(engine);

  if (calledAt === 0) call();

  // Resumed whatever the call does: a throw would otherwise leave the render waiting for good.
  const called =
    calledAt === 0
      ? undefined
      : context
          .suspend(calledAt)
          .then(call)
          .finally(() => context.resume());
  const length = context.length / SAMPLE_RATE;

  engine.play({ ...single(ELECTRIC_PIANO, MIDDLE_C, length), channel: 'arp' });

  const samples = await samplesOf(context);

  await called;
  engine.dispose();

  return samples;
}

const GAIN_NOTE = 0.6;

/** `withGain`, each call in a context of its own, which `offline` makes. */
export function gainRendererOn(offline: (length: number) => OfflineAudioContext) {
  return (calledAt: number, change?: GainCall, atStart?: GainCall) =>
    withGain(offline(GAIN_NOTE), { calledAt, change, atStart });
}

/** Calls `call` with `AudioParam` as browsers without `cancelAndHoldAtTime` have it. */
export function withoutCancelAndHold(call: () => void): void {
  const real = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'cancelAndHoldAtTime');

  if (real === undefined) throw new Error('this browser is without it already');

  Reflect.deleteProperty(AudioParam.prototype, 'cancelAndHoldAtTime');

  try {
    call();
  } finally {
    Object.defineProperty(AudioParam.prototype, 'cancelAndHoldAtTime', real);
  }
}
