// The drum notes that the sound output test renders (the drum part spec, section 7).
import { arrangeProgression } from '$core/arrangement';
import { DEFAULT_DRUMS, DRUMS, DRUM_KEYS, STRENGTH_VELOCITIES } from '$core/drums';
import type { Drum } from '$core/drums';
import { velocity } from '$core/sound';
import type { SoundId, SoundInfo } from '$core/sound';
import { noteName, scaleChords } from '$core/theory';
import { DEFAULT_METER, seconds, secondsPerStep, stepsPerBar } from '$core/time';
import type { Bpm, Seconds } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { SoundEngine, SoundNote } from '$playback/player';
import { SYNTH_KITS } from '$playback/synth-catalogue';
import { createLimiter } from '$playback/synth-sounds';

import { SAMPLE_RATE, engineOn, minus, samplesOf } from './sound-render-fixtures.js';

export const KIT_IDS = SYNTH_KITS.map(({ id }) => id);

const SOFT_KICK_VELOCITY = velocity(0.5);

/** Between the first kick and the second, as in a busy beat. */
const BETWEEN_KICKS = 0.1;

/**
 * The first of two kicks rendered alone, and what both together differ from the two alone by. They
 * are soft enough that the limiter leaves them be, so that the two renders add up.
 */
export async function twoKicks(
  render: (notes: readonly SoundNote[]) => Promise<Float32Array>,
  kit: SoundId,
  at: number,
) {
  const [one, two] = [at, at + BETWEEN_KICKS].map((time) => ({
    ...drumNote(kit, 'kick', time),
    velocity: SOFT_KICK_VELOCITY,
  })) as [SoundNote, SoundNote];
  const both = await render([one, two]);
  const first = await render([one]);
  const second = await render([two]);

  return { first, difference: minus(minus(both, first), second) };
}

function kitOf(id: SoundId): SoundInfo {
  const found = SYNTH_KITS.find((kit) => kit.id === id);

  if (found === undefined) throw new Error(`No kit ${id}`);

  return found;
}

/** A full hit of one drum, on a note one sixteenth long at 120 BPM unless `length` says. */
export function drumNote(kit: SoundId, drum: Drum, at = 0, length = 0.125): SoundNote {
  return {
    channel: 'drums',
    sound: kit,
    pitch: DRUM_KEYS[drum],
    velocity: STRENGTH_VELOCITIES.loud,
    time: seconds(at),
    duration: seconds(length),
    articulation: 'sustain',
    envelope: kitOf(kit).envelope,
  };
}

/** A bar of the Funk beat under each of two chords. */
export function funkNotes(kit: SoundId, tempo: Bpm): SoundNote[] {
  const chords = scaleChords(noteName('C'), 'major', 'seventh').slice(0, 2);
  const sound = kitOf(kit);
  const { events } = arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'close', voiceLeading: false, range: sound.range }),
    meter: DEFAULT_METER,
    chordPart: null,
    arp: null,
    drums: { sound, settings: { ...DEFAULT_DRUMS, beat: 'funk' } },
  });
  const step = secondsPerStep(tempo);

  return events.map((event) => ({
    ...drumNote(kit, 'kick', event.start * step, event.length * step),
    pitch: event.pitch,
    velocity: event.velocity,
  }));
}

/** All seven drums, loud, on every step of two bars. */
export function everyDrumNotes(kit: SoundId, tempo: Bpm): SoundNote[] {
  const step = secondsPerStep(tempo);
  const steps = Array.from({ length: 2 * stepsPerBar(DEFAULT_METER) }, (_, at) => at);

  return steps.flatMap((at) => DRUMS.map((drum) => drumNote(kit, drum, at * step, step)));
}

/** Something asked of the engine while the notes sound. */
export interface EngineCall {
  readonly at: number;
  readonly call: (engine: SoundEngine, time: Seconds) => void;
}

/** As the player stops: what is to come is taken back, and what sounds is released. */
export function stopAll(engine: SoundEngine, time: Seconds): void {
  engine.cancelFrom(time);
  engine.releaseAll(time);
}

/** Renders the notes, with the call made at its time. */
export async function renderCalled(
  context: OfflineAudioContext,
  notes: readonly SoundNote[],
  { at, call }: EngineCall,
): Promise<Float32Array> {
  const engine = engineOn(context);

  for (const sound of new Set(notes.map((note) => note.sound))) await engine.load(sound);

  notes.forEach((note) => {
    engine.play(note);
  });

  const called = context
    .suspend(at)
    .then(() => {
      call(engine, seconds(context.currentTime));
    })
    .finally(() => context.resume());
  const samples = await samplesOf(context);

  await called;
  engine.dispose();

  return samples;
}

/** How long the first open hat's note is: it ends long before the hit has died away. */
const HAT_NOTE_SECONDS = 0.1;

/**
 * An open hat at `at` rendered twice: left to ring by a note that outlasts it, and ended by a
 * short one, whose `end` is given.
 */
export async function openHats(
  render: (notes: readonly SoundNote[]) => Promise<Float32Array>,
  kit: SoundId,
  at: number,
) {
  const ringing = await render([drumNote(kit, 'open', at, 1)]);
  const ended = await render([drumNote(kit, 'open', at, HAT_NOTE_SECONDS)]);

  return { ringing, ended, end: at + HAT_NOTE_SECONDS };
}

/** How long an open hat takes to fade where it ends. */
const HAT_FADE_SECONDS = 0.012;

/**
 * The samples as they are when they fade out from `from`, evenly and to silence, over the time
 * an open hat takes.
 */
export function fadedFrom(samples: Float32Array, from: number): Float32Array {
  return samples.map((sample, i) => {
    const gone = Math.max(0, i / SAMPLE_RATE - from) / HAT_FADE_SECONDS;

    return sample * Math.max(0, 1 - gone);
  });
}

/** How much later the limiter puts out what comes in: it looks ahead. */
export async function limiterDelay(context: OfflineAudioContext): Promise<number> {
  const limiter = createLimiter(context, context.destination);
  const step = new ConstantSourceNode(context, { offset: 0.5 });

  step.connect(limiter.input);
  step.start();

  const samples = await samplesOf(context);

  limiter.dispose();

  return samples.findIndex((sample) => sample !== 0) / SAMPLE_RATE;
}
