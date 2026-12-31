/**
 * Loops as users have kept them, and the notes they gave when they were kept. If a test fails on
 * these notes, saved loops would sound different: do not write the notes anew to make it pass.
 * ADR 0034 says what may change them; anything else that is to sound different is a new option,
 * sound or field.
 */
import { PARTS } from '$core/arrangement';
import type { Sequence } from '$core/arrangement';
import { stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

/** Enough to tell any two places apart, without the last digits of a fraction. */
const DECIMALS = 4;

/**
 * One line for each bar and part that has notes: `chords 1: C3 0+15 E3 0.5+14.5`. A drum hit says
 * how loud it is too: `drums 1: C1 0+1*0.78`.
 */
export function linesOf({ events, length }: Sequence, meter: Meter): readonly string[] {
  const bar = stepsPerBar(meter);
  const short = (value: number) => String(Number(value.toFixed(DECIMALS)));

  return Array.from({ length: length / bar }, (_, index) =>
    PARTS.map((part) => {
      const notes = events
        .filter((note) => note.part === part && Math.floor(note.start / bar) === index)
        .map((note) => {
          const place = `${note.name} ${short(note.start - index * bar)}+${short(note.length)}`;

          return part === 'drums' ? `${place}*${short(note.velocity)}` : place;
        });

      return notes.length === 0 ? '' : `${part} ${String(index + 1)}: ${notes.join(' ')}`;
    }),
  )
    .flat()
    .filter((line) => line !== '');
}

export interface KeptLoop {
  readonly name: string;
  readonly record: string;
  readonly notes: readonly string[];
}

export const KEPT_LOOPS: readonly KeptLoop[] = [
  {
    name: 'C major in 4/4: spread and slow strum, Random, Walking with outside notes, borrowed iv7',
    record: `{
      "version": 1, "tonic": 0, "scale": "major", "meter": "4/4", "tempo": 96,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 4, "borrowed": true, "seventh": true },
        { "degree": 6, "borrowed": false, "seventh": false },
        { "degree": 5, "borrowed": false, "seventh": true }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "spread", "voiceLeading": true, "pattern": "ballad",
          "strum": "slow", "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "random", "rate": "1/8", "octaves": 2, "gate": "normal",
          "hits": "all", "rotate": 0, "bars": 1, "lift": true, "sound": "pluck", "seed": 37 },
        "bass": { "on": true, "pattern": "walking", "rhythm": "beat", "outsideNotes": true,
          "sound": "round-bass", "seed": 5 },
        "levels": { "chords": 100, "arp": 80, "bass": 90 }
      }
    }`,
    notes: [
      'chords 1: C2 0+16 C3 0.5+5.5 E3 1+5 G3 1.5+4.5 C3 6+2 E3 6.5+1.5 G3 7+1 C3 8+8 E3 8.5+7.5 G3 9+7',
      'arp 1: C5 0+1 G5 2+1 C4 4+1 E5 6+1 E4 8+1 C5 10+1 E4 12+1 G5 14+1',
      'bass 1: C1 0+4 B0 4+4 C1 8+4 Gb0 12+4',
      'chords 2: F1 0+16 C3 0.5+5.5 Eb3 1+5 F3 1.5+4.5 Ab3 2+4 C3 6+2 Eb3 6.125+1.875 F3 6.25+1.75 Ab3 6.375+1.625 C3 8+8 Eb3 8.5+7.5 F3 9+7 Ab3 9.5+6.5',
      'arp 2: Ab4 0+1 C5 2+1 F3 4+1 C5 6+1 C5 8+1 C4 10+1 Eb4 12+1 Ab3 14+1',
      'bass 2: F0 0+4 G0 4+4 C1 8+4 Ab0 12+4',
      'chords 3: A1 0+16 C3 0.5+5.5 E3 1+5 A3 1.5+4.5 C3 6+2 E3 6.5+1.5 A3 7+1 C3 8+8 E3 8.5+7.5 A3 9+7',
      'arp 3: A3 0+1 C5 2+1 A4 4+1 A3 6+1 E5 8+1 A4 10+1 A3 12+1 C4 14+1',
      'bass 3: A0 0+4 E0 4+4 A0 8+4 Ab0 12+4',
      'chords 4: G1 0+16 B2 0.5+5.5 D3 1+5 F3 1.5+4.5 G3 2+4 B2 6+2 D3 6.125+1.875 F3 6.25+1.75 G3 6.375+1.625 B2 8+8 D3 8.5+7.5 F3 9+7 G3 9.5+6.5',
      'arp 4: B4 0+1 D5 2+1 G3 4+1 B4 6+1 D4 8+1 D5 10+1 B4 12+1 B3 14+1',
      'bass 4: G0 0+4 F0 4+4 G0 8+4 Db1 12+4',
    ],
  },
  {
    name: 'A minor in 3/4: spread and fast strum, Invent over four bars, Push',
    record: `{
      "version": 1, "tonic": 9, "scale": "minor", "meter": "3/4", "tempo": 120,
      "chordKind": "seventh",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": true },
        { "degree": 6, "borrowed": false, "seventh": true },
        { "degree": 3, "borrowed": false, "seventh": false },
        { "degree": 7, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "spread", "voiceLeading": false, "pattern": "pulse",
          "strum": "fast", "sound": "soft-pad", "seed": 1 },
        "arp": { "on": true, "mode": "invent", "rate": "1/8", "octaves": 2, "gate": "long",
          "hits": "all", "rotate": 0, "bars": 4, "lift": true, "sound": "pluck", "seed": 321 },
        "bass": { "on": true, "pattern": "root-fifth", "rhythm": "push", "outsideNotes": true,
          "sound": "round-bass", "seed": 1 },
        "levels": { "chords": 70, "arp": 100, "bass": 100 }
      }
    }`,
    notes: [
      'chords 1: A2 0+2 A3 0.125+1.875 C4 0.25+1.75 E4 0.375+1.625 G4 0.5+1.5 A2 2+2 A3 2.125+1.875 C4 2.25+1.75 E4 2.375+1.625 G4 2.5+1.5 A2 4+2 A3 4.125+1.875 C4 4.25+1.75 E4 4.375+1.625 G4 4.5+1.5 A2 6+2 A3 6.125+1.875 C4 6.25+1.75 E4 6.375+1.625 G4 6.5+1.5 A2 8+2 A3 8.125+1.875 C4 8.25+1.75 E4 8.375+1.625 G4 8.5+1.5 A2 10+2 A3 10.125+1.875 C4 10.25+1.75 E4 10.375+1.625 G4 10.5+1.5',
      'arp 1: A3 0+2 A3 2+2 C4 4+2 A3 6+2 E4 8+2 G4 10+2',
      'bass 1: A0 0+6 E1 6+6',
      'chords 2: F2 0+2 F3 0.125+1.875 A3 0.25+1.75 C4 0.375+1.625 E4 0.5+1.5 F2 2+2 F3 2.125+1.875 A3 2.25+1.75 C4 2.375+1.625 E4 2.5+1.5 F2 4+2 F3 4.125+1.875 A3 4.25+1.75 C4 4.375+1.625 E4 4.5+1.5 F2 6+2 F3 6.125+1.875 A3 6.25+1.75 C4 6.375+1.625 E4 6.5+1.5 F2 8+2 F3 8.125+1.875 A3 8.25+1.75 C4 8.375+1.625 E4 8.5+1.5 F2 10+2 F3 10.125+1.875 A3 10.25+1.75 C4 10.375+1.625 E4 10.5+1.5',
      'arp 2: F3 0+2 F3 2+2 A3 4+2 F3 6+2 C4 8+2 F4 10+2',
      'bass 2: F0 0+6 C1 6+6',
      'chords 3: C2 0+2 C3 0.125+1.875 E3 0.25+1.75 G3 0.375+1.625 C2 2+2 C3 2.125+1.875 E3 2.25+1.75 G3 2.375+1.625 C2 4+2 C3 4.125+1.875 E3 4.25+1.75 G3 4.375+1.625 C2 6+2 C3 6.125+1.875 E3 6.25+1.75 G3 6.375+1.625 C2 8+2 C3 8.125+1.875 E3 8.25+1.75 G3 8.375+1.625 C2 10+2 C3 10.125+1.875 E3 10.25+1.75 G3 10.375+1.625',
      'arp 3: G4 0+2 C4 2+2 E4 4+2 G4 6+2 C5 8+2 E5 10+2',
      'bass 3: C1 0+6 G1 6+6',
      'chords 4: G2 0+2 G3 0.125+1.875 B3 0.25+1.75 D4 0.375+1.625 G2 2+2 G3 2.125+1.875 B3 2.25+1.75 D4 2.375+1.625 G2 4+2 G3 4.125+1.875 B3 4.25+1.75 D4 4.375+1.625 G2 6+2 G3 6.125+1.875 B3 6.25+1.75 D4 6.375+1.625 G2 8+2 G3 8.125+1.875 B3 8.25+1.75 D4 8.375+1.625 G2 10+2 G3 10.125+1.875 B3 10.25+1.75 D4 10.375+1.625',
      'arp 4: G3 0+2 G3 2+2 B3 4+2 G3 6+2 D4 8+2 B4 10+2',
      'bass 4: G0 0+6 D1 6+6',
    ],
  },
  {
    name: 'G mixolydian in 6/8: the rhythm Invent and an arpeggio that lifts over four bars',
    record: `{
      "version": 1, "tonic": 7, "scale": "mixolydian", "meter": "6/8", "tempo": 72,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 7, "borrowed": false, "seventh": false },
        { "degree": 4, "borrowed": false, "seventh": false },
        { "degree": 1, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "open", "voiceLeading": true, "pattern": "invent",
          "strum": "off", "sound": "soft-pad", "seed": 4 },
        "arp": { "on": true, "mode": "up", "rate": "1/8", "octaves": 3, "gate": "short",
          "hits": "all", "rotate": 0, "bars": 4, "lift": true, "sound": "pluck", "seed": 1 },
        "bass": { "on": false, "pattern": "root", "rhythm": "beat", "outsideNotes": true,
          "sound": "round-bass", "seed": 1 },
        "levels": { "chords": 100, "arp": 100, "bass": 100 }
      }
    }`,
    notes: [
      'chords 1: G3 0+1 B4 0+1 D4 1+1 B4 2+2 D4 4+5 B4 4+5 G3 9+2 G3 11+1 B4 11+1',
      'arp 1: G2 0+0.5 B2 2+0.5 D3 4+0.5 G3 6+0.5 B3 8+0.5 D4 10+0.5',
      'chords 2: F3 0+1 A4 0+1 C4 1+1 A4 2+2 C4 4+5 A4 4+5 F3 9+2 F3 11+1 A4 11+1',
      'arp 2: F3 0+0.5 A3 2+0.5 C4 4+0.5 A4 6+0.5 C5 8+0.5 F5 10+0.5',
      'chords 3: E3 0+1 G4 0+1 C4 1+1 G4 2+2 C4 4+5 G4 4+5 E3 9+2 E3 11+1 G4 11+1',
      'arp 3: G3 0+0.5 C4 2+0.5 E4 4+0.5 C4 6+0.5 E4 8+0.5 G4 10+0.5',
      'chords 4: D3 0+1 G4 0+1 B3 1+1 G4 2+2 B3 4+5 G4 4+5 D3 9+2 D3 11+1 G4 11+1',
      'arp 4: G2 0+0.5 B2 2+0.5 D3 4+0.5 B3 6+0.5 D4 8+0.5 G4 10+0.5',
    ],
  },
  {
    name: 'D dorian in 4/4: 1/16T with Hits over three octaves',
    record: `{
      "version": 1, "tonic": 2, "scale": "dorian", "meter": "4/4", "tempo": 88,
      "chordKind": "seventh",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": true },
        { "degree": 4, "borrowed": false, "seventh": true }
      ],
      "parts": {
        "chords": { "on": false, "voicing": "close", "voiceLeading": true, "pattern": "block",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "up-down", "rate": "1/16T", "octaves": 3, "gate": "normal",
          "hits": 7, "rotate": 2, "bars": 1, "lift": true, "sound": "electric-piano", "seed": 1 },
        "bass": { "on": true, "pattern": "octaves", "rhythm": "offbeat", "outsideNotes": true,
          "sound": "round-bass", "seed": 1 },
        "levels": { "chords": 100, "arp": 100, "bass": 100 }
      }
    }`,
    notes: [
      'arp 1: D3 1.3333+0.3333 F3 4+0.3333 A3 6+0.3333 C4 8.6667+0.3333 D4 10.6667+0.3333 F4 13.3333+0.3333 A4 15.3333+0.3333',
      'bass 1: D1 2+2 D2 6+2 D1 10+2 D2 14+2',
      'arp 2: G2 1.3333+0.3333 B2 4+0.3333 D3 6+0.3333 F3 8.6667+0.3333 G3 10.6667+0.3333 B3 13.3333+0.3333 D4 15.3333+0.3333',
      'bass 2: G0 2+2 G1 6+2 G0 10+2 G1 14+2',
    ],
  },
  {
    name: 'E major from before Strum, Lift, levels and shapes',
    record: `{
      "version": 1, "tonic": 4, "scale": "major", "meter": "4/4", "tempo": 96,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 5, "borrowed": false, "seventh": false },
        { "degree": 6, "borrowed": false, "seventh": false },
        { "degree": 4, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "close", "voiceLeading": true, "pattern": "tied",
          "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "up", "rate": "1/8", "octaves": 2, "gate": "normal",
          "hits": "all", "rotate": 0, "bars": 2, "sound": "pluck", "seed": 1 },
        "bass": { "on": true, "pattern": "walking", "rhythm": "beat", "outsideNotes": false,
          "sound": "round-bass", "seed": 1 }
      }
    }`,
    notes: [
      'chords 1: E3 0+16 G#3 0+16 B3 0+32',
      'arp 1: E4 0+1 G#4 2+1 B4 4+1 E5 6+1 G#5 8+1 B5 10+1 E4 12+1 G#4 14+1',
      'bass 1: E0 0+4 A0 4+4 G#0 8+4 A0 12+4',
      'chords 2: D#3 0+16 F#3 0+16',
      'arp 2: F#4 0+1 B4 2+1 D#5 4+1 F#5 6+1 B3 8+1 D#4 10+1 F#4 12+1 B4 14+1',
      'bass 2: B0 0+4 D#1 4+4 F#1 8+4 B0 12+4',
      'chords 3: E3 0+32 G#3 0+16 C#4 0+32',
      'arp 3: C#4 0+1 E4 2+1 G#4 4+1 C#5 6+1 E5 8+1 G#5 10+1 C#4 12+1 E4 14+1',
      'bass 3: C#1 0+4 D#1 4+4 C#1 8+4 B0 12+4',
      'chords 4: A3 0+16',
      'arp 4: E4 0+1 A4 2+1 C#5 4+1 E5 6+1 A3 8+1 C#4 10+1 E4 12+1 A4 14+1',
      'bass 4: A0 0+4 B0 4+4 C#1 8+4 F#0 12+4',
    ],
  },
];
