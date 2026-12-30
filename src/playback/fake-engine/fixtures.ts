import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { arrangePreview, arrangeProgression } from '$core/arrangement';
import type { Sequence } from '$core/arrangement';
import type { DrumSettings } from '$core/drums';
import { midi, noteName, pitchName, scaleChords } from '$core/theory';
import type { Degree, Midi, ScaleChord } from '$core/theory';
import { soundId, velocity } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import type { PatternId, Strum } from '$core/rhythm';
import {
  DEFAULT_METER,
  MS_PER_SECOND,
  STEPS_PER_QUARTER,
  duration,
  position,
  seconds,
  stepCount,
  stepsPerBar,
} from '$core/time';
import type { Meter } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { VoicedNote } from '$core/voicing';
import { Player, TICK_INTERVAL_MS } from '$playback/player';

import {
  ManualClock,
  ManualTicker,
  TEST_BASS,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
} from './doubles';
import { FakeSoundEngine } from './fake-engine';

const byDegree = Object.fromEntries(
  scaleChords(noteName('C'), 'major', 'triad').map((triad) => [triad.degree, triad]),
) as Record<Degree, ScaleChord>;

function chordOf(degree: Degree): ScaleChord {
  return byDegree[degree];
}

/** The chords voiced close, each on its own (no voice leading), as the player tests pin them. */
function voiced(chords: readonly ScaleChord[]): readonly (readonly VoicedNote[])[] {
  return voiceProgression(chords, {
    style: 'close',
    voiceLeading: false,
    range: TEST_SOUND.range,
  });
}

/** A loop of one block chord per bar, in the given meter. */
export function loopIn(meter: Meter, ...degrees: Degree[]): Sequence {
  const chords = degrees.map(chordOf);

  return arrangeProgression({
    chords,
    voicings: voiced(chords),
    meter,
    chordPart: { sound: TEST_SOUND, pattern: 'block' },
    arp: null,
  });
}

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

function sharpName(pitch: number): string {
  const name = SHARP_NAMES[pitch % SHARP_NAMES.length];

  if (name === undefined) throw new RangeError(`No note name for pitch ${String(pitch)}`);

  return name;
}

/** Notes of a hand-picked voicing, spelled with sharps. */
function voicingOf(pitches: readonly number[]): readonly VoicedNote[] {
  return pitches.map((pitch) => ({ name: noteName(sharpName(pitch)), pitch: midi(pitch) }));
}

/** What a loop of one bar per chord is made of; the chord part plays `block` unless told. */
export interface PartsLoop {
  readonly degrees: readonly Degree[];
  readonly arp: ArpSettings | null;
  readonly chordSound?: SoundInfo;
  readonly arpSound?: SoundInfo;
  readonly chordPattern?: PatternId;
  readonly strum?: Strum;
  /** 4/4 unless told. */
  readonly meter?: Meter;
  /** The pitches of every bar's voicing, instead of the close voicing. */
  readonly pitches?: readonly number[];
  /** Arranges with no chord part. */
  readonly chordsOff?: boolean;
  /** The drums in `drumKit`, by default the test kit; without them none play. */
  readonly drums?: DrumSettings;
  readonly drumKit?: SoundInfo;
}

/** The chord part in `chordSound`, with any arpeggio over it in `arpSound`. */
export function loopWithArp(options: PartsLoop): Sequence {
  const chords = options.degrees.map(chordOf);
  const custom = options.pitches === undefined ? null : voicingOf(options.pitches);

  return arrangeProgression({
    chords,
    voicings: custom === null ? voiced(chords) : chords.map(() => custom),
    meter: options.meter ?? DEFAULT_METER,
    chordPart:
      options.chordsOff === true
        ? null
        : {
            sound: options.chordSound ?? TEST_SOUND,
            pattern: options.chordPattern ?? 'block',
            strum: options.strum ?? 'off',
          },
    arp:
      options.arp === null
        ? null
        : { sound: options.arpSound ?? TEST_SOUND_2, settings: options.arp, seed: ARP_SEED },
    drums: drumPartOf(options),
  });
}

function drumPartOf({ drums, drumKit = TEST_KIT }: PartsLoop) {
  return drums === undefined ? null : { sound: drumKit, settings: drums };
}

export function loop(...degrees: Degree[]): Sequence {
  return loopIn(DEFAULT_METER, ...degrees);
}

export function tap(degree: Degree): Sequence {
  return arrangePreview({
    notes: voiced([chordOf(degree)]).flat(),
    sound: TEST_SOUND,
    meter: DEFAULT_METER,
  });
}

export function pitchesOf(degree: Degree): readonly Midi[] {
  return tap(degree)
    .events.map((e) => e.pitch)
    .sort((a, b) => a - b);
}

const TICK_SECONDS = TICK_INTERVAL_MS / MS_PER_SECOND;

export const C = 1;
export const G = 5;
export const Am = 6;

export function rig(options: { sounds?: readonly SoundInfo[]; loaded?: boolean } = {}) {
  const engine = new FakeSoundEngine(
    options.sounds ?? [TEST_SOUND, TEST_SOUND_2, TEST_BASS, TEST_KIT],
    options,
  );
  const clock = new ManualClock();
  const ticker = new ManualTicker();
  const player = new Player({ engine, clock, ticker });

  function at(time: number): void {
    clock.time = seconds(time);
  }

  function tickAt(time: number): void {
    at(time);
    ticker.tick();
  }

  /** Ticks every tick interval from `from` to `to`, as the interval ticker would. */
  function tickThrough(from: number, to: number): void {
    const count = Math.round((to - from) / TICK_SECONDS);

    for (let i = 0; i <= count; i += 1) tickAt(from + i * TICK_SECONDS);
  }

  function sounding(time: number): readonly Midi[] {
    return engine.soundingAt(seconds(time));
  }

  return { engine, ticker, player, at, tickAt, tickThrough, sounding };
}

/** The length of a step of a loop at the default tempo, in seconds. */
export const STEP = 0.15625;

const PLAYER_TEST_START = 10;

/** When the first step of a loop started at 10 sounds. */
export const FIRST_STEP_AT = 10.05;

export const EIGHTHS: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/8', gate: 'normal' };

export const SLOW_ARP: ArpSettings = { ...DEFAULT_ARP, mode: 'down', rate: '1/4', gate: 'long' };

export const THIRD_SOUND: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-3'),
  name: 'Third test sound',
};

/** The time of a step of the loop, started at 10. */
export function t(steps: number): number {
  return FIRST_STEP_AT + steps * STEP;
}

/** A rig with its clock at 10, by default with all three test sounds. */
export function started(sounds: readonly SoundInfo[] = [TEST_SOUND, TEST_SOUND_2, THIRD_SOUND]) {
  const parts = rig({ sounds });

  parts.at(PLAYER_TEST_START);

  return parts;
}

/**
 * A loop of arpeggio events built by hand, `[start, length, pitch]` each, for places no rate
 * gives yet.
 */
export function handLoop(
  steps: number,
  ...notes: readonly (readonly [number, number, number])[]
): Sequence {
  return {
    events: notes.map(([start, length, pitch]) => ({
      start: position(start),
      length: duration(length),
      pitch: midi(pitch),
      name: pitchName(noteName(sharpName(pitch)), midi(pitch)),
      velocity: velocity(0.7),
      articulation: 'sustain',
      sound: TEST_SOUND.id,
      part: 'arp',
    })),
    length: stepCount(steps),
  };
}

/** Eighth triplets in a 4/4 bar. */
const TRIPLETS_PER_BAR = 12;

const TRIPLETS_PER_QUARTER = 3;

/**
 * A loop of one bar of eighth triplets for each pair of pitches, which take turns. Each note lasts
 * until the next begins, as a Long gate has it.
 */
export function tripletLoop(...bars: readonly (readonly [number, number])[]): Sequence {
  const startOf = (slot: number) => (slot * STEPS_PER_QUARTER) / TRIPLETS_PER_QUARTER;
  const notes = bars.flatMap((pitches, bar) =>
    Array.from({ length: TRIPLETS_PER_BAR }, (_, i) => {
      const start = startOf(bar * TRIPLETS_PER_BAR + i);
      const pitch = pitches[i % 2 === 0 ? 0 : 1];

      return [start, startOf(1), pitch] as const;
    }),
  );

  return handLoop(bars.length * stepsPerBar(DEFAULT_METER), ...notes);
}
