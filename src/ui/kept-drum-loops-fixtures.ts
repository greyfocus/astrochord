/**
 * Loops with drums, kept as `kept-loops-fixtures.ts` keeps the others, under its rule: do not write
 * the notes anew to make a test pass. A drum hit's line ends in how loud it is: 1, 0.78 or 0.42
 * for loud, normal and soft.
 */
import type { KeptLoop } from './kept-loops-fixtures';

export const KEPT_DRUM_LOOPS: readonly KeptLoop[] = [
  {
    name: 'C major in 4/4: every part, Boom bap on the Dusty kit',
    record: `{
      "version": 1, "tonic": 0, "scale": "major", "meter": "4/4", "tempo": 84,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 4, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "close", "voiceLeading": true, "pattern": "block",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "up", "rate": "1/8", "octaves": 1, "gate": "normal",
          "hits": "all", "rotate": 0, "bars": 1, "lift": true, "sound": "pluck", "seed": 1 },
        "bass": { "on": true, "pattern": "root", "rhythm": "held", "outsideNotes": true,
          "sound": "round-bass", "seed": 1 },
        "drums": { "on": true, "beat": "boom-bap", "seed": 1, "sound": "dusty-kit", "bent": [] },
        "levels": { "chords": 100, "arp": 80, "bass": 90, "drums": 90 }
      }
    }`,
    notes: [
      'chords 1: C3 0+16 E3 0+16 G3 0+16',
      'arp 1: C4 0+1 E4 2+1 G4 4+1 C4 6+1 E4 8+1 G4 10+1 C4 12+1 E4 14+1',
      'bass 1: C1 0+16',
      'drums 1: C1 0+1*1 F#1 0+1*0.78 F#1 2+1*0.78 D1 4+1*1 F#1 4+1*0.78 F#1 6+1*0.78 C1 7+1*0.78 F#1 8+1*0.78 D1 9+1*0.42 C1 10+1*0.78 F#1 10+1*0.78 D1 12+1*1 F#1 12+1*0.78 F#1 14+1*0.78',
      'chords 2: C3 0+16 F3 0+16 A3 0+16',
      'arp 2: F4 0+1 A4 2+1 C5 4+1 F4 6+1 A4 8+1 C5 10+1 F4 12+1 A4 14+1',
      'bass 2: F0 0+16',
      'drums 2: C1 0+1*1 F#1 0+1*0.78 F#1 2+1*0.78 D1 4+1*1 F#1 4+1*0.78 F#1 6+1*0.78 C1 7+1*0.78 F#1 8+1*0.78 D1 9+1*0.42 C1 10+1*0.78 F#1 10+1*0.78 D1 12+1*1 F#1 12+1*0.78 F#1 14+1*0.78',
    ],
  },
  {
    name: 'A minor in 3/4: Shuffle beside a triplet arpeggio',
    record: `{
      "version": 1, "tonic": 9, "scale": "minor", "meter": "3/4", "tempo": 108,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 5, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "close", "voiceLeading": true, "pattern": "block",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "up", "rate": "1/8T", "octaves": 1, "gate": "normal",
          "hits": "all", "rotate": 0, "bars": 1, "lift": true, "sound": "pluck", "seed": 1 },
        "drums": { "on": true, "beat": "shuffle", "seed": 1, "sound": "room-kit", "bent": [] },
        "levels": { "chords": 100, "arp": 80, "bass": 100, "drums": 100 }
      }
    }`,
    notes: [
      'chords 1: A3 0+12 C4 0+12 E4 0+12',
      'arp 1: A4 0+0.6667 C5 1.3333+0.6667 E5 2.6667+0.6667 A4 4+0.6667 C5 5.3333+0.6667 E5 6.6667+0.6667 A4 8+0.6667 C5 9.3333+0.6667 E5 10.6667+0.6667',
      'drums 1: C1 0+1.3333*1 F#1 0+1.3333*0.78 F#1 2.6667+1.3333*0.42 D1 4+1.3333*1 F#1 4+1.3333*0.78 F#1 6.6667+1.3333*0.42 D1 8+1.3333*1 F#1 8+1.3333*0.78 C1 10.6667+1.3333*0.78 F#1 10.6667+1.3333*0.42',
      'chords 2: G3 0+12 B3 0+12 E4 0+12',
      'arp 2: E4 0+0.6667 G4 1.3333+0.6667 B4 2.6667+0.6667 E4 4+0.6667 G4 5.3333+0.6667 B4 6.6667+0.6667 E4 8+0.6667 G4 9.3333+0.6667 B4 10.6667+0.6667',
      'drums 2: C1 0+1.3333*1 F#1 0+1.3333*0.78 F#1 2.6667+1.3333*0.42 D1 4+1.3333*1 F#1 4+1.3333*0.78 F#1 6.6667+1.3333*0.42 D1 8+1.3333*1 F#1 8+1.3333*0.78 C1 10.6667+1.3333*0.78 F#1 10.6667+1.3333*0.42',
    ],
  },
  {
    name: 'E minor in 4/4: Rock beat with the kick at 5 of 16, rotated, and no snare',
    record: `{
      "version": 1, "tonic": 4, "scale": "minor", "meter": "4/4", "tempo": 120,
      "chordKind": "triad",
      "progression": [{ "degree": 1, "borrowed": false, "seventh": false }],
      "parts": {
        "chords": { "on": false, "voicing": "close", "voiceLeading": true, "pattern": "block",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "drums": { "on": true, "beat": "rock", "seed": 1, "sound": "machine-kit",
          "bent": [{ "drum": "kick", "hits": 5, "rotate": 2 },
            { "drum": "snare", "hits": 0, "rotate": 0 }] },
        "levels": { "chords": 100, "arp": 100, "bass": 100, "drums": 100 }
      }
    }`,
    notes: [
      'drums 1: F#1 0+1*0.78 C1 2+1*0.78 F#1 2+1*0.42 F#1 4+1*0.78 C1 6+1*0.78 F#1 6+1*0.42 F#1 8+1*0.78 C1 9+1*0.78 F#1 10+1*0.42 C1 12+1*1 F#1 12+1*0.78 F#1 14+1*0.42 C1 15+1*0.78',
    ],
  },
  {
    name: 'D dorian in 6/8: an invented beat, seed 7',
    record: `{
      "version": 1, "tonic": 2, "scale": "dorian", "meter": "6/8", "tempo": 92,
      "chordKind": "triad",
      "progression": [{ "degree": 1, "borrowed": false, "seventh": false }],
      "parts": {
        "chords": { "on": false, "voicing": "close", "voiceLeading": true, "pattern": "block",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "drums": { "on": true, "beat": "invent", "seed": 7, "sound": "room-kit", "bent": [] },
        "levels": { "chords": 100, "arp": 100, "bass": 100, "drums": 100 }
      }
    }`,
    notes: [
      'drums 1: C1 0+1*1 F#1 2+1*0.78 F#1 4+1*0.78 D1 5+1*0.42 D1 6+1*1 D1 7+1*0.42 F#1 8+1*0.78 C1 10+1*0.78 F#1 10+1*0.78',
    ],
  },
  {
    name: 'C major in 4/4: every part with a swing of 58%, Boom-chick and Push straight',
    record: `{
      "version": 1, "tonic": 0, "scale": "major", "meter": "4/4", "tempo": 84, "swing": 58,
      "chordKind": "triad",
      "progression": [
        { "degree": 1, "borrowed": false, "seventh": false },
        { "degree": 4, "borrowed": false, "seventh": false }
      ],
      "parts": {
        "chords": { "on": true, "voicing": "close", "voiceLeading": true, "pattern": "boom-chick",
          "strum": "off", "sound": "electric-piano", "seed": 1 },
        "arp": { "on": true, "mode": "up", "rate": "1/16", "octaves": 1, "gate": "normal",
          "hits": "all", "rotate": 0, "bars": 1, "lift": true, "sound": "pluck", "seed": 1 },
        "bass": { "on": true, "pattern": "root", "rhythm": "push", "outsideNotes": true,
          "sound": "round-bass", "seed": 1 },
        "drums": { "on": true, "beat": "boom-bap", "seed": 1, "sound": "dusty-kit", "bent": [] },
        "levels": { "chords": 100, "arp": 80, "bass": 90, "drums": 90 }
      }
    }`,
    notes: [
      'chords 1: C3 0+4 E3 4+2 G3 4+2 C3 8+4 E3 12+2 G3 12+2',
      'arp 1: C4 0+0.58 E4 1.16+0.42 G4 2+0.58 C4 3.16+0.42 E4 4+0.58 G4 5.16+0.42 C4 6+0.58 E4 7.16+0.42 G4 8+0.58 C4 9.16+0.42 E4 10+0.58 G4 11.16+0.42 C4 12+0.58 E4 13.16+0.42 G4 14+0.58 C4 15.16+0.42',
      'bass 1: C1 0+6 C1 6+6 C1 12+4',
      'drums 1: C1 0+1.16*1 F#1 0+1.16*0.78 F#1 2+1.16*0.78 D1 4+1.16*1 F#1 4+1.16*0.78 F#1 6+1.16*0.78 C1 7.16+0.84*0.78 F#1 8+1.16*0.78 D1 9.16+0.84*0.42 C1 10+1.16*0.78 F#1 10+1.16*0.78 D1 12+1.16*1 F#1 12+1.16*0.78 F#1 14+1.16*0.78',
      'chords 2: C3 0+4 F3 4+2 A3 4+2 C3 8+4 F3 12+2 A3 12+2',
      'arp 2: F4 0+0.58 A4 1.16+0.42 C5 2+0.58 F4 3.16+0.42 A4 4+0.58 C5 5.16+0.42 F4 6+0.58 A4 7.16+0.42 C5 8+0.58 F4 9.16+0.42 A4 10+0.58 C5 11.16+0.42 F4 12+0.58 A4 13.16+0.42 C5 14+0.58 F4 15.16+0.42',
      'bass 2: F0 0+6 F0 6+6 F0 12+4',
      'drums 2: C1 0+1.16*1 F#1 0+1.16*0.78 F#1 2+1.16*0.78 D1 4+1.16*1 F#1 4+1.16*0.78 F#1 6+1.16*0.78 C1 7.16+0.84*0.78 F#1 8+1.16*0.78 D1 9.16+0.84*0.42 C1 10+1.16*0.78 F#1 10+1.16*0.78 D1 12+1.16*1 F#1 12+1.16*0.78 F#1 14+1.16*0.78',
    ],
  },
];
