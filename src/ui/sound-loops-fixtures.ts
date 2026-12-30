// The loud loops and fast notes that the sound output test renders (the bass line spec, section 7,
// the longer arpeggios spec, section 5, and the chord rhythms spec, section 7).
import { arrangePreview, arrangeProgression } from '$core/arrangement';
import type { NoteEvent } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpRate, ArpSettings } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { BassSettings } from '$core/bass';
import { CHORD_SEED } from '$core/rhythm';
import type { PatternId, Strum } from '$core/rhythm';
import type { Envelope, SoundId, SoundInfo } from '$core/sound';
import { noteName, scaleChords } from '$core/theory';
import type { Degree, ScaleChord } from '$core/theory';
import { DEFAULT_METER, bpm, seconds, secondsPerStep, stepsPerBar } from '$core/time';
import type { Bpm } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { Channel, SoundNote } from '$playback/player';
import {
  ELECTRIC_PIANO,
  PLUCK,
  ROUND_BASS,
  SOFT_PAD,
  SYNTH_SOUNDS,
} from '$playback/synth-catalogue';

interface Loop {
  readonly name: string;
  readonly tempo: Bpm;
  readonly chords: SoundId;
  readonly pattern: PatternId;
  readonly strum?: Strum;
  /** Invent's seed. */
  readonly seed?: number;
  /** One bar each; absent is the tonic, then the dominant. */
  readonly chordDegrees?: readonly Degree[];
  readonly arp: SoundId;
  readonly settings: ArpSettings;
  readonly bass: BassSettings;
  /** What every note is played with; absent is its sound's own. */
  readonly envelope?: Envelope;
}

const FAST = {
  tempo: bpm(200),
  pattern: 'pulse',
  settings: { ...DEFAULT_ARP, rate: '1/16', octaves: 3, gate: 'long' },
  bass: { ...DEFAULT_BASS, pattern: 'octaves', rhythm: 'eighths' },
} as const;

const SLOW = {
  tempo: bpm(60),
  pattern: 'block',
  settings: { ...DEFAULT_ARP, rate: '1/4', gate: 'long' },
  bass: { ...DEFAULT_BASS, rhythm: 'held' },
} as const;

/** The rates that crowd a bar most: the fastest, and the faster of the triplets. */
const DENSE_RATES: readonly ArpRate[] = ['1/16T', '1/32'];

/** Every sound the arpeggio offers, playing its densest loop at each of those rates. */
const DENSE: readonly Loop[] = SYNTH_SOUNDS.flatMap(({ id, name }) =>
  DENSE_RATES.map((rate) => ({
    ...FAST,
    name: `${name} at ${rate}`,
    chords: id,
    arp: id,
    settings: { ...FAST.settings, rate },
  })),
);

/** The degree of the dominant, the loop's second chord. */
const DOMINANT = 5;

const PIANO_AND_PLUCK = { chords: ELECTRIC_PIANO, arp: PLUCK, ...FAST } as const;

/** The strums and the busiest of the new rhythms (the chord rhythms spec, section 7). */
const RHYTHMS: readonly Loop[] = [
  { name: 'Pulse with a Fast strum', ...PIANO_AND_PLUCK, strum: 'fast' },
  // Five notes on hits of two steps are too short for Slow, so this takes Fast's gap and renders as
  // the loop above; it stays because the spec names it.
  { name: 'Pulse with a Slow strum', ...PIANO_AND_PLUCK, strum: 'slow' },
  { name: 'Block with a Slow strum', ...PIANO_AND_PLUCK, pattern: 'block', strum: 'slow' },
  {
    name: 'Tied on one repeated chord in Soft pad',
    chords: SOFT_PAD,
    arp: SOFT_PAD,
    ...SLOW,
    pattern: 'tied',
    chordDegrees: [1, 1],
  },
  { name: 'Cascade', ...PIANO_AND_PLUCK, pattern: 'cascade' },
  { name: 'an Invent', ...PIANO_AND_PLUCK, pattern: 'invent', seed: CHORD_SEED },
];

// The bass spec, section 7. The bass plays the Round bass in every one of them.
export const LOOPS: readonly Loop[] = [
  { name: 'the default sounds', ...PIANO_AND_PLUCK },
  { name: 'Soft pad for chords and arpeggio', chords: SOFT_PAD, arp: SOFT_PAD, ...SLOW },
  { name: 'Round bass everywhere, fast', chords: ROUND_BASS, arp: ROUND_BASS, ...FAST },
  { name: 'Round bass everywhere, slow', chords: ROUND_BASS, arp: ROUND_BASS, ...SLOW },
  ...DENSE,
  ...RHYTHMS,
];

/** At once at full loudness, held there, and ringing for as long as a shape allows. */
const LOUDEST: Envelope = {
  attack: seconds(0.001),
  decay: seconds(3),
  sustain: 1,
  release: seconds(3),
};

/** The loops that long tails make loudest (ADR 0032); Soft pad at 1/32 is the loudest of all. */
export const LONG_LOOPS: readonly Loop[] = [
  { name: 'the default sounds', ...PIANO_AND_PLUCK },
  ...DENSE.filter(
    ({ chords, settings }) =>
      settings.rate === '1/32' && (chords === ELECTRIC_PIANO || chords === SOFT_PAD),
  ),
].map((loop) => ({ ...loop, name: `${loop.name}, held and ringing`, envelope: LOUDEST }));

/**
 * The loop the kits are rendered over: it comes nearest full scale with drums on it. Measured
 * with every kit, under Funk and under every drum on every step, it reached 0.924 and 0.954;
 * no other loop went past 0.878.
 */
export function loudestLoop(): Loop {
  const found = LONG_LOOPS.find((loop) => loop.chords === SOFT_PAD);

  if (found === undefined) throw new Error('no long loop in Soft pad');

  return found;
}

/** The fastest arpeggio over two bars of block chords, all in the electric piano. */
export function fastestLoop() {
  const [sound] = SYNTH_SOUNDS.filter(({ id }) => id === ELECTRIC_PIANO);

  if (sound === undefined) throw new Error('no electric piano');

  const chords = scaleChords(noteName('C'), 'major', 'seventh').slice(0, 2);

  return arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'spread', voiceLeading: true, range: sound.range }),
    meter: DEFAULT_METER,
    chordPart: { sound, pattern: 'pulse' },
    arp: { sound, settings: { ...DEFAULT_ARP, rate: '1/32', octaves: 3, gate: 'long' }, seed: 1 },
  });
}

/** How far into its bar each chord is tapped, as a part of the bar. */
const TAP_AT = 0.5;

function soundOf(id: SoundId): SoundInfo {
  const found = SYNTH_SOUNDS.find((sound) => sound.id === id);

  if (found === undefined) throw new Error(`No sound ${id}`);

  return found;
}

/** The envelope a sound was made with. */
export function ownEnvelope(id: SoundId): Envelope {
  return soundOf(id).envelope;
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
    time: seconds(offset + event.start * stepLength),
    duration: seconds(event.length * stepLength),
    articulation: event.articulation,
    envelope: ownEnvelope(event.sound),
  }));
}

function chordOf(chords: readonly ScaleChord[], degree: Degree): ScaleChord {
  const found = chords.find((chord) => chord.degree === degree);

  if (found === undefined) throw new Error(`No chord on degree ${String(degree)}`);

  return found;
}

/** The loop's chords as Spread sevenths and everything it plays over them. */
function arrangedLoop(loop: Loop, sound: SoundInfo) {
  const meter = DEFAULT_METER;
  const sevenths = scaleChords(noteName('C'), 'major', 'seventh');
  const degrees = loop.chordDegrees ?? [1, DOMINANT];
  const chords = degrees.map((degree) => chordOf(sevenths, degree));
  const voicings = voiceProgression(chords, {
    style: 'spread',
    voiceLeading: true,
    range: sound.range,
  });
  const chordPart = {
    sound,
    pattern: loop.pattern,
    strum: loop.strum ?? 'off',
    seed: loop.seed ?? CHORD_SEED,
  };
  const sequence = arrangeProgression({
    chords,
    voicings,
    meter,
    chordPart,
    arp: { sound: soundOf(loop.arp), settings: loop.settings, seed: 1 },
    bass: {
      sound: soundOf(ROUND_BASS),
      settings: loop.bass,
      seed: BASS_SEED,
      key: { tonic: noteName('C'), scale: 'major' },
    },
  });

  return { sequence, voicings };
}

/** The loop's notes, with each chord also tapped half way through its bar. */
export function notesOfLoop(loop: Loop): { notes: SoundNote[]; length: number } {
  const meter = DEFAULT_METER;
  const sound = soundOf(loop.chords);
  const { sequence, voicings } = arrangedLoop(loop, sound);
  const bar = stepsPerBar(meter) * secondsPerStep(loop.tempo);
  const taps = voicings.flatMap((notes, index) =>
    notesAt(
      arrangePreview({ notes, sound, meter }).events,
      loop.tempo,
      (index + TAP_AT) * bar,
      'preview',
    ),
  );

  const notes = [...notesAt(sequence.events, loop.tempo, 0), ...taps];

  return {
    notes: notes.map((note) => ({ ...note, envelope: loop.envelope ?? note.envelope })),
    length: sequence.length * secondsPerStep(loop.tempo),
  };
}

/**
 * The arpeggio's notes over one bar of a C major seventh, three octaves with a short gate, at the
 * fastest tempo: one note of each pitch, timed from 0.
 */
export function shortNotes(sound: SoundId, rate: ArpRate): readonly SoundNote[] {
  const meter = DEFAULT_METER;
  const chords = scaleChords(noteName('C'), 'major', 'seventh').slice(0, 1);
  const { range } = soundOf(sound);
  const sequence = arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'close', voiceLeading: false, range }),
    meter,
    chordPart: null,
    arp: {
      sound: soundOf(sound),
      settings: { ...DEFAULT_ARP, rate, octaves: 3, gate: 'short' },
      seed: 1,
    },
  });
  const notes = notesAt(sequence.events, FAST.tempo, 0);
  const firsts = new Map(
    notes.reverse().map((note) => [note.pitch, { ...note, time: seconds(0) }]),
  );

  return [...firsts.values()].sort((a, b) => a.pitch - b.pitch);
}
