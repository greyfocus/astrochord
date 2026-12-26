// The loud loops and fast notes that the sound output test renders (the bass line spec, section 7,
// and the longer arpeggios spec, section 5).
import { arrangePreview, arrangeProgression } from '$core/arrangement';
import type { NoteEvent } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpRate, ArpSettings } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { BassSettings } from '$core/bass';
import type { PatternId } from '$core/rhythm';
import type { SoundId, SoundInfo } from '$core/sound';
import { noteName, scaleChords } from '$core/theory';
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
  readonly arp: SoundId;
  readonly settings: ArpSettings;
  readonly bass: BassSettings;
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

// The bass spec, section 7. The bass plays the Round bass in every one of them.
export const LOOPS: readonly Loop[] = [
  { name: 'the default sounds', chords: ELECTRIC_PIANO, arp: PLUCK, ...FAST },
  { name: 'Soft pad for chords and arpeggio', chords: SOFT_PAD, arp: SOFT_PAD, ...SLOW },
  { name: 'Round bass everywhere, fast', chords: ROUND_BASS, arp: ROUND_BASS, ...FAST },
  { name: 'Round bass everywhere, slow', chords: ROUND_BASS, arp: ROUND_BASS, ...SLOW },
  ...DENSE,
];

/** The degree of the dominant, the loop's second chord. */
const DOMINANT = 5;

/** How far into its bar each chord is tapped, as a part of the bar. */
const TAP_AT = 0.5;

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
    time: seconds(offset + event.start * stepLength),
    duration: seconds(event.length * stepLength),
    articulation: event.articulation,
  }));
}

/** Two Spread sevenths, a bar each, with each chord also tapped half way through its bar. */
export function notesOfLoop(loop: Loop): { notes: SoundNote[]; length: number } {
  const meter = DEFAULT_METER;
  const sound = soundOf(loop.chords);
  const sevenths = scaleChords(noteName('C'), 'major', 'seventh');
  const chords = sevenths.filter((chord) => chord.degree === 1 || chord.degree === DOMINANT);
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
    bass: {
      sound: soundOf(ROUND_BASS),
      settings: loop.bass,
      seed: BASS_SEED,
      key: { tonic: noteName('C'), scale: 'major' },
    },
  });
  const bar = stepsPerBar(meter) * secondsPerStep(loop.tempo);
  const taps = voicings.flatMap((notes, index) =>
    notesAt(
      arrangePreview({ notes, sound, meter }).events,
      loop.tempo,
      (index + TAP_AT) * bar,
      'preview',
    ),
  );

  return {
    notes: [...notesAt(sequence.events, loop.tempo, 0), ...taps],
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
