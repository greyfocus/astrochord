import { describe, expect, it } from 'vitest';

import { PLAIN_NAME } from '$core/names';
import { level, soundId } from '$core/sound';
import { bpm, seconds } from '$core/time';
import { noteName, pitchClass } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import { recordOf } from '$state/saved';
import type { Fields } from '$state/saved';
import { DEFAULT_SETTINGS } from '$state/settings';

import { nameIn, readRecord } from './index';
import type { LoopContent } from './index';

/** A loop with no field at its default. */
const CONTENT: LoopContent = {
  settings: {
    tonic: pitchClass(noteName('D')),
    scale: 'dorian',
    meter: '3/4',
    tempo: bpm(77),
    chordKind: 'seventh',
    swing: 62,
  },
  progression: [
    { degree: 2, borrowed: false, seventh: true },
    { degree: 5, borrowed: true, seventh: false },
  ],
  parts: {
    chords: {
      on: false,
      voicing: 'spread',
      voiceLeading: false,
      pattern: 'ballad',
      strum: 'slow',
      sound: soundId('pluck'),
      seed: 9,
    },
    drums: {
      on: true,
      beat: 'invent',
      seed: 21,
      sound: soundId('dusty-kit'),
      bent: [{ drum: 'kick', hits: 5, rotate: 2 }],
    },
    arp: {
      on: true,
      mode: 'alberti',
      rate: '1/16',
      octaves: 3,
      gate: 'long',
      hits: 3,
      rotate: 2,
      bars: 4,
      lift: true,
      sound: soundId('soft-pad'),
      seed: 123,
    },
    bass: {
      on: true,
      pattern: 'walking',
      rhythm: 'push',
      outsideNotes: false,
      sound: soundId('round-bass'),
      seed: 7,
    },
    levels: { chords: level(50), arp: level(0), bass: level(5), drums: level(35) },
    shapes: {
      chords: 'soft',
      arp: { attack: seconds(0.0021), decay: seconds(0.7), sustain: 0, release: seconds(3) },
      bass: 'long-tail',
    },
  },
};

const RECORD = JSON.parse(JSON.stringify(recordOf(CONTENT))) as Fields;
const CHORD = { degree: 1, borrowed: false, seventh: false };
const BARE = { version: 1, progression: [CHORD] };
/** Sixteen chords are the most a progression holds. */
const TOO_MANY = 17;

/** The record with one part's fields changed. */
function withPart(part: string, fields: Fields): Fields {
  const parts = RECORD.parts as Record<string, Fields>;

  return { ...RECORD, parts: { ...parts, [part]: { ...parts[part], ...fields } } };
}

function contentIn(record: unknown): LoopContent {
  const reading = readRecord(record);

  if (reading.status !== 'read') throw new Error(`not read: ${reading.status}`);

  return reading.content;
}

describe('readRecord', () => {
  it('gives back a loop with every setting away from its default', () => {
    expect(readRecord(RECORD)).toStrictEqual({ status: 'read', content: CONTENT });
  });

  it('gives defaults for the fields a record does not have', () => {
    expect(contentIn(BARE)).toEqual({
      settings: DEFAULT_SETTINGS,
      progression: [CHORD],
      parts: DEFAULT_PARTS,
    });
  });

  it('reads a record from before Strum, Lift, levels and shapes as it sounded', () => {
    const { chords, arp, bass } = DEFAULT_PARTS;
    const { strum, ...oldChords } = chords;
    const { lift, ...oldArp } = arp;
    const content = contentIn({
      ...BARE,
      parts: { chords: oldChords, arp: { ...oldArp, bars: 2 }, bass },
    });

    expect(content.parts.chords.strum).toBe(strum);
    expect(lift).toBe(true);
    expect(content.parts.arp.lift).toBe(false);
    expect(content.parts.levels).toEqual(DEFAULT_PARTS.levels);
  });

  it.each([
    ['null', null],
    ['an array', [BARE]],
    ['a string', 'loop'],
    ['no version', { progression: [CHORD] }],
    ['a version that is text', { ...BARE, version: '2' }],
    ['an old version', { ...BARE, version: 0 }],
    ['no progression', { version: 1 }],
    ['an empty progression', { ...BARE, progression: [] }],
    ['a progression that is not a list', { ...BARE, progression: { length: 1 } }],
    ['a chord of degree 8', { ...BARE, progression: [{ ...CHORD, degree: 8 }] }],
    ['a chord with no seventh', { ...BARE, progression: [{ degree: 1, borrowed: false }] }],
    ['too many chords', { ...BARE, progression: Array<unknown>(TOO_MANY).fill(CHORD) }],
    ['an unknown scale', { ...RECORD, scale: 'locrian' }],
    ['a tempo too fast', { ...RECORD, tempo: 300 }],
    ['parts that are not a record', { ...BARE, parts: 3 }],
    ['an unknown rhythm', withPart('chords', { pattern: 'unheard-of' })],
    ['a switch that is text', withPart('bass', { on: 'yes' })],
    ['a sound id of the wrong shape', withPart('arp', { sound: 'No Sound' })],
    ['an unknown shape', withPart('shapes', { chords: 'loud' })],
    ['a shape out of range', withPart('shapes', { arp: { attack: 9 } })],
    [
      'a borrowed degree the scale does not borrow',
      { ...BARE, progression: [{ ...CHORD, degree: 2, borrowed: true }] },
    ],
    ['an unknown swing', { ...RECORD, swing: 55 }],
    ['a swing that is text', { ...RECORD, swing: '58' }],
    ['an unknown beat', withPart('drums', { beat: 'samba' })],
    ['an unknown drum', withPart('drums', { bent: [{ drum: 'tom', hits: 3, rotate: 0 }] })],
    ['17 hits', withPart('drums', { bent: [{ drum: 'kick', hits: 17, rotate: 0 }] })],
    ['a rotate of 16', withPart('drums', { bent: [{ drum: 'kick', hits: 3, rotate: 16 }] })],
    [
      'a drum bent twice',
      withPart('drums', {
        bent: [
          { drum: 'kick', hits: 3, rotate: 0 },
          { drum: 'kick', hits: 5, rotate: 0 },
        ],
      }),
    ],
    ['a string for a number of hits', withPart('drums', { bent: [{ drum: 'kick', hits: '3' }] })],
    ['a string for a seed of the drums', withPart('drums', { seed: '5' })],
    ['bends that are not a list', withPart('drums', { bent: 'kick' })],
  ])('calls %s damaged', (_, record) => {
    expect(readRecord(record)).toEqual({ status: 'damaged' });
  });

  it('reads a loop from before swing with it off', () => {
    const { swing, ...old } = RECORD;

    expect(swing).toBe(62);
    expect(contentIn(old).settings.swing).toBe(50);
  });

  it('reads a borrowed degree that the scale borrows', () => {
    const progression = [{ ...CHORD, degree: 4, borrowed: true }];

    expect(contentIn({ ...BARE, progression }).progression).toEqual(progression);
  });

  it('calls a later version newer', () => {
    expect(readRecord({ ...RECORD, version: 2 })).toEqual({ status: 'newer' });
  });

  it.each([
    ['a level that is text', withPart('levels', { arp: 'loud' })],
    ['a missing level', withPart('levels', { arp: undefined })],
  ])('reads %s as full', (_, record) => {
    const { levels } = contentIn(JSON.parse(JSON.stringify(record))).parts;

    expect(levels).toEqual({ chords: 50, arp: 100, bass: 5, drums: 35 });
  });

  it('reads levels that are not a record as full', () => {
    const parts = { ...(RECORD.parts as Fields), levels: 'loud' };

    expect(contentIn({ ...RECORD, parts }).parts.levels).toEqual(DEFAULT_PARTS.levels);
  });

  it('passes over fields it does not know', () => {
    const progression = CONTENT.progression.map((chord) => ({ ...chord, inversion: 1 }));
    const record = {
      ...withPart('bass', { swing: 2 }),
      progression,
      colour: 'blue',
      keyboardOpen: true,
    };

    expect(contentIn(record)).toEqual(CONTENT);
  });
});

describe('nameIn', () => {
  it('gives the name of a record', () => {
    expect(nameIn({ name: 'Slow ballad' })).toBe('Slow ballad');
  });

  it('gives the plain name when there is none', () => {
    expect(nameIn({})).toBe(PLAIN_NAME);
    expect(PLAIN_NAME).toBe('Loop');
  });

  it.each([3, null, '', '   '])('gives nothing for %o', (name) => {
    expect(nameIn({ name })).toBeNull();
  });
});
