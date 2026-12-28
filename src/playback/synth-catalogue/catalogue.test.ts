import { describe, expect, it } from 'vitest';
import { NAMED_SHAPES, envelopeOf, isEnvelope, sameShape } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { arpTones } from '$core/arpeggio';
import { palette } from '$core/harmony';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES, tonicOf } from '$core/theory';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';
import { ELECTRIC_PIANO, PLUCK, ROUND_BASS, SOFT_PAD, SYNTH_CATALOGUE, SYNTH_SOUNDS } from '.';

const ARP_OCTAVES_MOST = 3;
/**
 * The exhaustive checks below walk every key, scale and chord kind. On CI, with coverage,
 * they take from 2 to over 5 seconds, so Vitest's 5-second default fails them by chance.
 */
const EXHAUSTIVE_TIMEOUT_MS = 30_000;

/** The palette of each key, scale and chord kind, diatonic chords then borrowed ones. */
function palettes() {
  return SCALE_NAMES.flatMap((scale) =>
    PITCH_CLASSES.flatMap((pc) =>
      CHORD_KINDS.map((kind) => {
        const { diatonic, borrowed } = palette({ tonic: tonicOf(pc, scale), scale }, kind);

        return [...diatonic, ...borrowed];
      }),
    ),
  );
}

function voicingOptions(range: SoundInfo['range']) {
  return VOICING_STYLES.flatMap((style) =>
    [true, false].map((voiceLeading) => ({ style, voiceLeading, range })),
  );
}

function expectWithin(
  voicings: ReturnType<typeof voiceProgression>,
  count: number,
  range: SoundInfo['range'],
): void {
  expect(voicings).toHaveLength(count);

  for (const voiced of voicings) {
    const notes = voiced.map((n) => n.pitch);

    expect(notes.length).toBeGreaterThan(0);
    expect(Math.min(...notes)).toBeGreaterThanOrEqual(range.low);
    expect(Math.max(...notes)).toBeLessThanOrEqual(range.high);
  }
}

const sources = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const TONE_SPECIFIER = /['"]tone(\/|['"])/;

describe('SYNTH_SOUNDS', () => {
  it('lists the electric piano, soft pad, pluck and round bass, in that order', () => {
    expect(SYNTH_SOUNDS.map((s) => [s.id, s.name, s.range.low, s.range.high])).toEqual([
      ['electric-piano', 'Electric piano', 36, 96],
      ['soft-pad', 'Soft pad', 36, 84],
      ['pluck', 'Pluck', 48, 96],
      ['round-bass', 'Round bass', 28, 84],
    ]);
    expect([ELECTRIC_PIANO, SOFT_PAD, PLUCK, ROUND_BASS]).toEqual(SYNTH_SOUNDS.map((s) => s.id));
  });

  it('has no pedal, no download and no credit, and only sustains', () => {
    for (const sound of SYNTH_SOUNDS) {
      expect(sound.articulations).toEqual(['sustain']);
      expect(sound.hasPedal).toBe(false);
      expect(sound.downloadBytes).toBe(0);
      expect(sound.character).toMatch(/\S.*\.$/);
      expect(sound.credit).toBeNull();
    }
  });

  it('puts each sound in the family it is good at', () => {
    expect(SYNTH_SOUNDS.map((s) => [s.id, s.family])).toEqual([
      ['electric-piano', 'keys'],
      ['soft-pad', 'pad'],
      ['pluck', 'pluck'],
      ['round-bass', 'bass'],
    ]);
  });

  it('says how each sound was made to start and fade', () => {
    expect(
      SYNTH_SOUNDS.map(({ envelope }) => [
        envelope.attack,
        envelope.decay,
        envelope.sustain,
        envelope.release,
      ]),
    ).toEqual([
      [0.005, 0.8, 0.35, 1.2],
      [0.6, 0.4, 0.35, 1.5],
      [0.002, 0.25, 0, 0.15],
      [0.008, 0.4, 0.5, 0.12],
    ]);
  });

  it.each(SYNTH_SOUNDS)('gives $name a different envelope in every named shape', ({ envelope }) => {
    const shaped = NAMED_SHAPES.map((shape) => envelopeOf(shape, envelope));

    expect(shaped.every(isEnvelope)).toBe(true);
    expect(shaped[0]).toEqual(envelope);

    for (const [i, one] of shaped.entries()) {
      expect(shaped.findIndex((other) => sameShape(one, other))).toBe(i);
    }
  });

  it('says what the round bass is for', () => {
    expect(SYNTH_SOUNDS.at(-1)?.character).toBe('Round and warm, for bass lines.');
  });

  it('has a default sound for each part and a fallback', () => {
    const ids = SYNTH_SOUNDS.map((s) => s.id);

    expect(SYNTH_CATALOGUE.sounds).toBe(SYNTH_SOUNDS);
    expect(SYNTH_CATALOGUE.defaults).toEqual({
      chords: ELECTRIC_PIANO,
      arp: PLUCK,
      bass: ROUND_BASS,
    });
    expect(SYNTH_CATALOGUE.fallback).toBe(ELECTRIC_PIANO);
    expect(ids).toContain(SYNTH_CATALOGUE.defaults.chords);
    expect(ids).toContain(SYNTH_CATALOGUE.defaults.arp);
    expect(ids).toContain(SYNTH_CATALOGUE.fallback);
  });

  it('imports nothing from Tone.js', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(1);

    for (const [file, text] of Object.entries(sources)) {
      expect(text, file).not.toMatch(TONE_SPECIFIER);
    }
  });

  it.each(SYNTH_SOUNDS.map((s) => [s.id, s] as const))(
    '%s fits every palette chord of every key and scale, arpeggiated',
    (_id, sound) => {
      for (const chord of palettes().flat()) {
        const tones = arpTones(chord, ARP_OCTAVES_MOST, sound.range).map((n) => n.pitch);

        expect(tones.length, chord.symbol).toBeGreaterThan(0);
        expect(Math.min(...tones), chord.symbol).toBeGreaterThanOrEqual(sound.range.low);
        expect(Math.max(...tones), chord.symbol).toBeLessThanOrEqual(sound.range.high);
      }
    },

    EXHAUSTIVE_TIMEOUT_MS,
  );

  it.each(SYNTH_SOUNDS.map((s) => [s.id, s] as const))(
    '%s fits every palette voiced as a progression, forwards and reversed, with and without leading',
    (_id, sound) => {
      for (const chords of palettes()) {
        for (const options of voicingOptions(sound.range)) {
          for (const order of [chords, [...chords].reverse()]) {
            expectWithin(voiceProgression(order, options), order.length, sound.range);
          }
        }
      }
    },

    EXHAUSTIVE_TIMEOUT_MS,
  );
});
