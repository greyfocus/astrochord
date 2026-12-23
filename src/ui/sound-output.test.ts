// What the engine puts out, rendered offline and measured (the bass line spec, section 7). It is here
// because the component project runs in a browser, and ui may import the engine.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { arrangePreview, arrangeProgression } from '$core/arrangement';
import type { NoteEvent } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { PatternId } from '$core/rhythm';
import { velocity, type SoundId, type SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords, type Midi } from '$core/theory';
import { DEFAULT_METER, bpm, seconds, secondsPerStep, stepsPerBar } from '$core/time';
import type { Bpm } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { Channel, SoundEngine, SoundNote } from '$playback/player';
import { ELECTRIC_PIANO, ROUND_BASS, SOFT_PAD, SYNTH_SOUNDS } from '$playback/synth-catalogue';
import { createLimiter, createSynthEngine } from '$playback/synth-sounds';

const SAMPLE_RATE = 44100;
const E0 = midi(28);
const C3 = midi(60);
/** About the lowest a phone's own speaker gives. */
const SMALL_SPEAKER_HZ = 200;
const DB_PER_DECADE = 20;

// The engine disposes of a voice by the wall clock, which would drop notes before they are
// rendered. So its timers never fire here.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

function offline(length: number): OfflineAudioContext {
  return new OfflineAudioContext(1, Math.ceil(length * SAMPLE_RATE), SAMPLE_RATE);
}

async function samplesOf(context: OfflineAudioContext): Promise<Float32Array> {
  const rendered = await context.startRendering();

  return rendered.getChannelData(0);
}

function between(samples: Float32Array, from: number, to = Infinity): Float32Array {
  return samples.subarray(from * SAMPLE_RATE, Math.min(samples.length, to * SAMPLE_RATE));
}

function peak(samples: Float32Array): number {
  return samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
}

function rms(samples: Float32Array): number {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

/** Renders what the engine makes of the notes, sent to `output` or else to the destination. */
async function rendered(
  length: number,
  notes: readonly SoundNote[],
  output?: (context: OfflineAudioContext) => AudioNode,
): Promise<Float32Array> {
  const context = offline(length);
  const engine: SoundEngine = createSynthEngine({
    // The engine only needs what every context has; its type names the one the app gives it.
    context: context as unknown as AudioContext,
    output: output?.(context) ?? context.destination,
  });

  for (const sound of new Set(notes.map((note) => note.sound))) await engine.load(sound);

  notes.forEach((note) => {
    engine.play(note);
  });

  const samples = await samplesOf(context);

  engine.dispose();

  return samples;
}

function single(sound: SoundId, pitch: Midi, length: number): SoundNote {
  return {
    channel: 'preview',
    sound,
    pitch,
    velocity: velocity(0.8),
    time: seconds(0),
    duration: seconds(length),
    articulation: 'sustain',
  };
}

function smallSpeaker(context: OfflineAudioContext): AudioNode {
  const highPass = () =>
    new BiquadFilterNode(context, { type: 'highpass', frequency: SMALL_SPEAKER_HZ });
  const first = highPass();

  first.connect(highPass()).connect(context.destination);

  return first;
}

test('E0 can be heard on a small speaker', async () => {
  const length = 0.8;
  const bass = await rendered(length, [single(ROUND_BASS, E0, length)], smallSpeaker);
  const piano = await rendered(length, [single(ELECTRIC_PIANO, C3, length)], smallSpeaker);

  expect(rms(piano)).toBeGreaterThan(0.01);
  expect(DB_PER_DECADE * Math.log10(rms(bass) / rms(piano))).toBeGreaterThanOrEqual(-6);
});

test('the Round bass stops soon', async () => {
  const length = 0.5;
  const samples = await rendered(1.2, [single(ROUND_BASS, E0, length)]);

  expect(peak(between(samples, 0, length))).toBeGreaterThan(0.1);
  expect(peak(between(samples, length + 0.3))).toBeLessThan(0.001);
});

test('the limiter leaves quiet sound alone', async () => {
  const context = offline(1);
  const limiter = createLimiter(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: 440 });

  tone.connect(new GainNode(context, { gain: 0.5 })).connect(limiter.input);
  tone.start();

  const settled = between(await samplesOf(context), 0.5);

  limiter.dispose();

  expect(peak(settled)).toBeGreaterThan(0.5 * 0.98);
  expect(peak(settled)).toBeLessThan(0.5 * 1.02);
});

test('a disposed limiter lets nothing through', async () => {
  const context = offline(0.1);
  const limiter = createLimiter(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: 440 });

  tone.connect(limiter.input);
  tone.start();
  limiter.dispose();

  expect(peak(await samplesOf(context))).toBe(0);
});

interface Loop {
  readonly name: string;
  readonly tempo: Bpm;
  readonly chords: SoundId;
  readonly pattern: PatternId;
  readonly arp: SoundId;
  readonly settings: ArpSettings;
}

const LOOPS: readonly Loop[] = [
  {
    name: 'Soft pad for chords and arpeggio',
    tempo: bpm(60),
    chords: SOFT_PAD,
    pattern: 'block',
    arp: SOFT_PAD,
    settings: { ...DEFAULT_ARP, rate: '1/4', octaves: 3, gate: 'long' },
  },
];

function soundOf(id: SoundId): SoundInfo {
  const found = SYNTH_SOUNDS.find((sound) => sound.id === id);

  if (found === undefined) throw new Error(`No sound ${id}`);

  return found;
}

function notesAt(
  events: readonly NoteEvent[],
  tempo: Bpm,
  offset: number,
  channel?: Channel,
): SoundNote[] {
  const stepLength = secondsPerStep(tempo);

  return events.map((event) => ({
    channel: channel ?? event.part,
    sound: event.sound,
    pitch: event.pitch,
    velocity: event.velocity,
    time: seconds(offset + event.step * stepLength),
    duration: seconds(event.length * stepLength),
    articulation: event.articulation,
  }));
}

/** Two Spread sevenths, a bar each, with each chord also tapped half way through its bar. */
function notesOfLoop(loop: Loop): { notes: SoundNote[]; length: number } {
  const meter = DEFAULT_METER;
  const sound = soundOf(loop.chords);
  const sevenths = scaleChords(noteName('C'), 'major', 'seventh');
  const chords = sevenths.filter((chord) => chord.degree === 1 || chord.degree === 5);
  const voicings = voiceProgression(chords, {
    style: 'spread',
    voiceLeading: true,
    range: sound.range,
  });
  const sequence = arrangeProgression({
    chords,
    voicings,
    meter,
    chordPart: { sound, pattern: loop.pattern },
    arp: { sound: soundOf(loop.arp), settings: loop.settings, seed: 1 },
  });
  const bar = stepsPerBar(meter) * secondsPerStep(loop.tempo);
  const taps = voicings.flatMap((notes, index) =>
    notesAt(
      arrangePreview({ notes, sound, meter }).events,
      loop.tempo,
      (index + 0.5) * bar,
      'preview',
    ),
  );

  return {
    notes: [...notesAt(sequence.events, loop.tempo, 0), ...taps],
    length: sequence.length * secondsPerStep(loop.tempo),
  };
}

describe('no loop goes past full scale', () => {
  test.each(LOOPS)('$name', async (loop) => {
    const { notes, length } = notesOfLoop(loop);
    const samples = await rendered(length + 1, notes);

    expect(peak(samples)).toBeGreaterThan(0.3);
    expect(peak(samples)).toBeLessThan(0.95);
  });
});
