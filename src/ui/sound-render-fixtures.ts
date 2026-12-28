// What the tests that render the engine offline share. Each makes its own contexts: only those test
// files may (ADR 0022, 0032).
import { vi } from 'vitest';

import { velocity } from '$core/sound';
import type { SoundId } from '$core/sound';
import type { Midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundNote } from '$playback/player';
import { createSynthEngine } from '$playback/synth-sounds';

import { ownEnvelope } from './sound-loops-fixtures.js';

export const SAMPLE_RATE = 44100;

/** Some renders play many notes: on a slow machine one takes longer than a test may by default. */
export const RENDER_TIMEOUT_MS = 30_000;

/** Longer than any note of these tests and its release. */
const ALL_FREE_MS = 5000;

const TEST_VELOCITY = 0.8;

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
