import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { PARTS, arrangeProgression } from '$core/arrangement';
import type { Part, Sequence } from '$core/arrangement';
import { PATTERN_IDS } from '$core/rhythm';
import type { PatternId, Strum } from '$core/rhythm';
import { barNotes, gridCells, soundingAt } from '$core/readout';
import type { BarNote } from '$core/readout';
import type { SoundInfo } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { noteName, scaleChords } from '$core/theory';
import { DEFAULT_TEMPO, position, seconds, stepsPerBar } from '$core/time';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';
import type { VoicingStyle } from '$core/voicing';
import { FIRST_STEP_AT, STEP, TEST_SOUND, TEST_SOUND_2, rig, t } from '$playback/fake-engine';

const FIRST_TICK = 10.025;
const METER = '4/4';
const EPSILON = 1e-6;
const HALF_STEP = 0.5;
const SAMPLED_STEPS = [1, 7, 15, 16, 21, 32, 47, 63];
const DECIMALS = 6;
const ARP: ArpSettings = { ...DEFAULT_ARP, rate: '1/16', octaves: 3, gate: 'short' };
const SEVENTHS = scaleChords(noteName('C'), 'major', 'seventh');
const PROGRESSION = [1, 6, 2, 5].map((degree) => {
  const chord = SEVENTHS.find((c) => c.degree === degree);

  if (chord === undefined) throw new Error('No such chord');

  return chord;
});

function sequenceOf(
  style: VoicingStyle,
  pattern: PatternId,
  arpSound: SoundInfo,
  strum: Strum = 'off',
): Sequence {
  return arrangeProgression({
    chords: PROGRESSION,
    voicings: voiceProgression(PROGRESSION, {
      style,
      voiceLeading: true,
      range: TEST_SOUND.range,
    }),
    meter: METER,
    chordPart: { sound: TEST_SOUND, pattern, strum },
    arp: { sound: arpSound, settings: ARP, seed: ARP_SEED },
  });
}

/** One note as "sound pitch start length", whether it comes from the sequence or the engine. */
function key(sound: string, pitch: number, start: number, length: number): string {
  return [sound, pitch, start.toFixed(DECIMALS), length.toFixed(DECIMALS)].join(' ');
}

interface Received {
  readonly channel: string;
  readonly sound: string;
  readonly pitch: number;
  readonly at: number;
  readonly length: number;
}

/** Plays one loop and returns what the engine received, with a way to ask what sounds. */
function playLoop(sequence: Sequence) {
  const { player, engine, tickThrough, at } = rig();
  const loopEnd = t(sequence.length);

  at(10);
  player.play(sequence, DEFAULT_TEMPO, NO_SWING);
  tickThrough(FIRST_TICK, loopEnd);

  const received: Received[] = engine.played
    .filter((n) => n.time < loopEnd - EPSILON)
    .map((n) => ({
      channel: n.channel,
      sound: n.sound,
      pitch: n.pitch,
      at: (n.time - FIRST_STEP_AT) / STEP,
      length: n.duration / STEP,
    }));

  return { engine, received };
}

function sorted(pitches: readonly number[]): number[] {
  return [...pitches].sort((a, b) => a - b);
}

/** The distinct pitches of notes, lowest first. */
const pitchesOf = (notes: readonly { readonly pitch: number }[]) => [
  ...new Set(sorted(notes.map((n) => n.pitch))),
];

/** The square a started note is shown in: where its strike begins, when it was strummed. */
function squareOf(sequence: Sequence, note: Received): number {
  const event = sequence.events.find(
    (e) =>
      e.part === note.channel && e.pitch === note.pitch && Math.abs(e.start - note.at) < EPSILON,
  );

  return Math.round(event?.strum?.from ?? note.at);
}

/** One bar of one part: the note list and every grid cell match what the engine started. */
function expectBar(sequence: Sequence, part: Part, mine: readonly Received[], bar: number): void {
  const size = stepsPerBar(METER);
  const inBar = mine.filter((n) => Math.floor(squareOf(sequence, n) / size) === bar);
  const sounding = mine.filter(
    (n) => n.at < (bar + 1) * size - EPSILON && n.at + n.length > bar * size + EPSILON,
  );
  const listed: readonly BarNote[] = barNotes(sequence, part, METER)[bar] ?? [];
  const nameOf = new Map<number, string>(listed.map((n) => [n.pitch, n.name]));

  expect(pitchesOf(listed.filter((n) => !n.tied))).toEqual(pitchesOf(inBar));
  expect(pitchesOf(listed)).toEqual(pitchesOf(sounding));

  for (let index = 0; index < size; index += 1) {
    const shown = (
      gridCells({ sequence, part, bar, meter: METER }, stepsPerBar(METER))[index]?.names ?? []
    )
      .map(String)
      .sort();
    const played = inBar
      .filter((n) => squareOf(sequence, n) === bar * size + index)
      .map((n) => nameOf.get(n.pitch))
      .sort();

    expect(shown).toEqual(played);
  }
}

/** The note list and the grid read the sequence, so they match what the engine started. */
function expectViews(sequence: Sequence, received: readonly Received[]): void {
  const bars = sequence.length / stepsPerBar(METER);

  for (const part of PARTS) {
    const mine = received.filter((n) => n.channel === part);

    for (let bar = 0; bar < bars; bar += 1) expectBar(sequence, part, mine, bar);
  }
}

function check(sequence: Sequence): void {
  const { engine, received } = playLoop(sequence);

  expect(received.map((n) => key(n.sound, n.pitch, n.at, n.length)).sort()).toEqual(
    sequence.events.map((e) => key(e.sound, e.pitch, e.start, e.length)).sort(),
  );
  expectViews(sequence, received);

  for (const sampled of SAMPLED_STEPS) {
    const shown = soundingAt(sequence, position(sampled + HALF_STEP)).map((e) => e.pitch);

    expect(sorted(shown)).toEqual(engine.soundingAt(seconds(t(sampled + HALF_STEP))));
  }
}

describe('what the views show is what the player plays', () => {
  for (const style of VOICING_STYLES) {
    for (const pattern of PATTERN_IDS) {
      it(`${style}, ${pattern}, the arpeggio in its own sound`, () => {
        check(sequenceOf(style, pattern, TEST_SOUND_2));
      });

      it(`${style}, ${pattern}, the arpeggio in the chord sound`, () => {
        check(sequenceOf(style, pattern, TEST_SOUND));
      });
    }

    for (const pattern of ['pulse', 'tied'] as const) {
      for (const strum of ['fast', 'slow'] as const) {
        it(`${style}, ${pattern}, strummed ${strum}`, () => {
          check(sequenceOf(style, pattern, TEST_SOUND_2, strum));
        });
      }
    }
  }
});
