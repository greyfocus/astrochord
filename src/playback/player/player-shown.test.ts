import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { Part, Sequence } from '$core/arrangement';
import { PATTERN_IDS } from '$core/rhythm';
import type { PatternId } from '$core/rhythm';
import { barNotes, gridCells, soundingAt } from '$core/readout';
import type { BarNote } from '$core/readout';
import type { SoundInfo } from '$core/sound';
import { noteName, scaleChords } from '$core/theory';
import { DEFAULT_TEMPO, position, seconds, stepsPerBar } from '$core/time';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';
import type { VoicingStyle } from '$core/voicing';
import { TEST_SOUND, TEST_SOUND_2, rig } from '$playback/fake-engine';

const STEP = 0.15625;
const FIRST_STEP_AT = 10.05;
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

function timeOf(at: number): number {
  return FIRST_STEP_AT + at * STEP;
}

function sequenceOf(style: VoicingStyle, pattern: PatternId, arpSound: SoundInfo): Sequence {
  return arrangeProgression({
    chords: PROGRESSION,
    voicings: voiceProgression(PROGRESSION, {
      style,
      voiceLeading: true,
      range: TEST_SOUND.range,
    }),
    meter: METER,
    chordPart: { sound: TEST_SOUND, pattern },
    arp: { sound: arpSound, settings: ARP, seed: ARP_SEED },
  });
}

/** One note as "sound pitch start length", whether it comes from the sequence or the engine. */
function key(sound: string, pitch: number, start: number, length: number): string {
  return [sound, pitch, start.toFixed(DECIMALS), length.toFixed(DECIMALS)].join(' ');
}

interface Received {
  readonly sound: string;
  readonly pitch: number;
  readonly at: number;
  readonly length: number;
}

/** Plays one loop and returns what the engine received, with a way to ask what sounds. */
function playLoop(sequence: Sequence) {
  const { player, engine, tickThrough, at } = rig();
  const loopEnd = timeOf(sequence.length);

  at(10);
  player.play(sequence, DEFAULT_TEMPO);
  tickThrough(FIRST_TICK, loopEnd);

  const received: Received[] = engine.played
    .filter((n) => n.time < loopEnd - EPSILON)
    .map((n) => ({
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

interface Group {
  readonly parts: readonly Part[];
  readonly sound: SoundInfo;
}

/** The distinct notes the parts list for one bar, lowest first. */
function listedIn(sequence: Sequence, parts: readonly Part[], bar: number): BarNote[] {
  const byPitch = new Map<number, BarNote>();

  for (const part of parts) {
    for (const note of barNotes(sequence, part, METER)[bar] ?? []) byPitch.set(note.pitch, note);
  }

  return [...byPitch.values()].sort((a, b) => a.pitch - b.pitch);
}

/** One bar of one sound: the note list and every grid cell match what the engine started. */
function expectBar(sequence: Sequence, group: Group, mine: readonly Received[], bar: number): void {
  const size = stepsPerBar(METER);
  const inBar = mine.filter((n) => Math.floor(Math.round(n.at) / size) === bar);
  const listed = listedIn(sequence, group.parts, bar);
  const nameOf = new Map<number, string>(listed.map((n) => [n.pitch, n.name]));

  expect(listed.map((n) => n.pitch)).toEqual([...new Set(sorted(inBar.map((n) => n.pitch)))]);

  for (let index = 0; index < size; index += 1) {
    const shown = group.parts
      .flatMap((part) => gridCells(sequence, part, bar, METER)[index]?.names ?? [])
      .map(String)
      .sort();
    const played = inBar
      .filter((n) => Math.round(n.at) === bar * size + index)
      .map((n) => nameOf.get(n.pitch))
      .sort();

    expect(shown).toEqual(played);
  }
}

/** The note list and the grid read the sequence, so they match what the engine started. */
function expectViews(sequence: Sequence, received: readonly Received[], groups: Group[]): void {
  const bars = sequence.length / stepsPerBar(METER);

  for (const group of groups) {
    const mine = received.filter((n) => n.sound === group.sound.id);

    for (let bar = 0; bar < bars; bar += 1) expectBar(sequence, group, mine, bar);
  }
}

function check(sequence: Sequence, groups: Group[]): void {
  const { engine, received } = playLoop(sequence);

  expect(received.map((n) => key(n.sound, n.pitch, n.at, n.length)).sort()).toEqual(
    sequence.events.map((e) => key(e.sound, e.pitch, e.step, e.length)).sort(),
  );
  expectViews(sequence, received, groups);

  for (const sampled of SAMPLED_STEPS) {
    const shown = soundingAt(sequence, position(sampled + HALF_STEP)).map((e) => e.pitch);

    expect(sorted(shown)).toEqual(engine.soundingAt(seconds(timeOf(sampled + HALF_STEP))));
  }
}

describe('what the views show is what the player plays', () => {
  for (const style of VOICING_STYLES) {
    for (const pattern of PATTERN_IDS) {
      it(`${style}, ${pattern}, the arpeggio in its own sound`, () => {
        check(sequenceOf(style, pattern, TEST_SOUND_2), [
          { parts: ['chords'], sound: TEST_SOUND },
          { parts: ['arp'], sound: TEST_SOUND_2 },
        ]);
      });

      it(`${style}, ${pattern}, the arpeggio in the chord sound, damped`, () => {
        check(sequenceOf(style, pattern, TEST_SOUND), [
          { parts: ['chords', 'arp'], sound: TEST_SOUND },
        ]);
      });
    }
  }
});
