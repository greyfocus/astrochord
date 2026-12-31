import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, SoundCatalogue } from '$core/arrangement';
import { resolveChords } from '$core/harmony';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import type { LoopContent } from '$state/records';
import { DEFAULT_SETTINGS, keyOf } from '$state/settings';
import type { Settings } from '$state/settings';

import { arrangeLoop, sequenceOf, voicingsOf } from './index';

function sound(id: string, low: number, high: number): SoundInfo {
  return {
    id: soundId(id),
    name: id,
    character: id,
    family: 'keys',
    range: { low: midi(low), high: midi(high) },
    envelope: { attack: seconds(0), decay: seconds(0), sustain: 1, release: seconds(0) },
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    credit: null,
  };
}

const KEYS = sound('keys', 36, 96);
const SOUNDS = {
  chords: KEYS,
  arp: sound('pluck', 48, 96),
  bass: sound('low', 28, 60),
  drums: { ...sound('kit', 36, 51), family: 'lofi-kit' as const },
};

const CATALOGUE: SoundCatalogue = {
  sounds: Object.values(SOUNDS),
  defaults: {
    chords: KEYS.id,
    arp: SOUNDS.arp.id,
    bass: SOUNDS.bass.id,
    drums: SOUNDS.drums.id,
  },
  fallback: KEYS.id,
};

const ALL_ON = {
  ...DEFAULT_PARTS,
  arp: { ...DEFAULT_PARTS.arp, on: true },
  bass: { ...DEFAULT_PARTS.bass, on: true },
};

const LOOP: LoopContent = {
  settings: DEFAULT_SETTINGS,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  parts: ALL_ON,
};

const KEY = keyOf(DEFAULT_SETTINGS);
const CHORDS = resolveChords(KEY, LOOP.progression);

describe('voicingsOf', () => {
  it('voices as the part says, within the range of its sound', () => {
    const spread = { ...DEFAULT_PARTS.chords, voicing: 'spread' as const };
    const [close] = voicingsOf(CHORDS, DEFAULT_PARTS.chords, KEYS);
    const [wide] = voicingsOf(CHORDS, spread, KEYS);

    expect(wide?.length).toBe((close?.length ?? 0) + 1);
  });
});

describe('sequenceOf', () => {
  const partsIn = (parts: typeof ALL_ON) => {
    const { events } = sequenceOf({
      key: KEY,
      chords: CHORDS,
      voicings: voicingsOf(CHORDS, parts.chords, KEYS),
      meter: DEFAULT_SETTINGS.meter,
      swing: DEFAULT_SETTINGS.swing,
      parts,
      sounds: SOUNDS,
    });

    return [...new Set(events.map((event) => event.part))].sort();
  };

  it('plays every part that is on', () => {
    expect(partsIn(ALL_ON)).toEqual(['arp', 'bass', 'chords']);
  });

  it.each(['chords', 'arp', 'bass'] as const)('gives no events to %s when it is off', (part) => {
    const parts = { ...ALL_ON, [part]: { ...ALL_ON[part], on: false } };

    expect(partsIn(parts)).not.toContain(part);
  });
});

describe('arrangeLoop', () => {
  it('gives the key and chords of the settings, and the sounds the parts name', () => {
    const { key, chords, sequence } = arrangeLoop(LOOP, CATALOGUE);

    expect(key).toEqual(KEY);
    expect(chords).toEqual(CHORDS);
    expect([...new Set(sequence.events.map((event) => event.sound))].sort()).toEqual([
      'keys',
      'low',
      'pluck',
    ]);
  });
});

const EVERY_PART: Parts = {
  ...DEFAULT_PARTS,
  arp: { ...DEFAULT_PARTS.arp, on: true, rate: '1/16' },
  bass: { ...DEFAULT_PARTS.bass, on: true, rhythm: 'push' },
  drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'funk' },
};

function eventsOf(settings: Partial<Settings>, parts: Parts = EVERY_PART): readonly NoteEvent[] {
  const progression = [{ degree: 1, borrowed: false, seventh: false }] as const;
  const loop = { settings: { ...DEFAULT_SETTINGS, ...settings }, progression, parts };

  return arrangeLoop(loop, CATALOGUE).sequence.events;
}

const line = (what: string, start: number, length: number) =>
  `${what} ${String(Number(start.toFixed(4)))}+${String(Number(length.toFixed(4)))}`;

const linesOf = (events: readonly NoteEvent[], part: Part) =>
  events
    .filter((event) => event.part === part)
    .map((event) => line(part === 'drums' ? event.name : '', event.start, event.length));

/** At 62% the second sixteenth of a pair starts 0.24 of a step late. */
const LATE = 0.24;
const late = (at: number) => (at % 2 === 1 ? at + LATE : at);

/** A note of one straight step, from its start to its end. */
const oneStep = (what: string, at: number) => line(what, late(at), late(at + 1) - late(at));

describe('a loop with every part and a swing of 62%', () => {
  const events = eventsOf({ swing: 62 });

  it('leaves the chords and the bass, whose notes start on eighths', () => {
    expect(linesOf(events, 'chords')).toEqual([' 0+16', ' 0+16', ' 0+16']);
    expect(linesOf(events, 'bass')).toEqual([' 0+6', ' 6+6', ' 12+4']);
    expect(events.filter((event) => event.part === 'chords' && event.straight)).toEqual([]);
    expect(events.filter((event) => event.part === 'bass' && event.straight)).toEqual([]);
  });

  it('moves every second sixteenth of the arpeggio, and its end with it', () => {
    // Half a step each: a note on the pair's start ends at 0.62, one on its second at 1.62.
    const expected = Array.from({ length: 16 }, (_, at) =>
      at % 2 === 0 ? line('', at, 0.62) : line('', at + LATE, 0.38),
    );

    expect(linesOf(events, 'arp')).toEqual(expected);
  });

  it('moves the drums the same way, an open hat that fills its pair staying put', () => {
    const drums = linesOf(events, 'drums');
    const hits = (name: string, at: readonly number[]) => at.map((step) => oneStep(name, step));
    const expected = [
      ...hits('F#1', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
      ...hits('C1', [0, 2, 10, 13]),
      ...hits('D1', [4, 7, 9, 12]),
      line('A#1', 14, 2),
    ];

    expect([...drums].sort()).toEqual(expected.sort());
  });

  it('gives the very events of today when it is off', () => {
    const straight = eventsOf({ swing: 50 });

    expect(straight.filter((event) => event.straight !== undefined)).toEqual([]);
    expect(straight).toStrictEqual(eventsOf({}));
  });
});

describe('the parts in triplets', () => {
  const triplets: Parts = {
    ...EVERY_PART,
    arp: { ...EVERY_PART.arp, rate: '1/16T' },
    drums: { ...EVERY_PART.drums, beat: 'shuffle' },
  };

  const moved = (meter: Meter, parts: Parts = triplets) => {
    const events = eventsOf({ meter, swing: 66 }, parts);
    const straight = events.filter((event) => event.straight !== undefined);

    return new Set(straight.map((event) => event.part));
  };

  it.each(['4/4', '3/4'] as const)('stay where they are in %s', (meter) => {
    expect(moved(meter).has('arp')).toBe(false);
    expect(moved(meter).has('drums')).toBe(false);
    expect(eventsOf({ meter, swing: 66 }, triplets)).toEqual(eventsOf({ meter }, triplets));
  });

  it('are none in 6/8, where a saved 1/16T plays and swings as 1/16', () => {
    expect(moved('6/8').has('arp')).toBe(true);
  });

  it('are none in 6/8 for Shuffle either, whose bent hats swing there', () => {
    const bent = [{ drum: 'closed', hits: 7, rotate: 0 }] as const;
    const parts = { ...triplets, drums: { ...triplets.drums, bent } };

    expect(moved('6/8', parts).has('drums')).toBe(true);
  });
});
