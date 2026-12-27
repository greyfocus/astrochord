import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { DEFAULT_BASS } from '$core/bass';
import { PATTERN_IDS, canStrum } from '$core/rhythm';
import type { PatternId, Strum, StrumPace } from '$core/rhythm';
import type { ScaleChord } from '$core/theory';
import { METERS, stepsPerBar } from '$core/time';
import type { VoicingStyle } from '$core/voicing';
import { voiceProgression } from '$core/voicing';

import { arrangePair, arrangePreview } from './arrange';
import { arrangedChords, degree, seventh, wide } from './arrange-fixtures';
import type { NoteEvent, Sequence } from './events';

const PACES: readonly StrumPace[] = ['fast', 'slow'];
const CHORDS = [degree(1), seventh(5)];
/** A voicing of three notes, of four and of five. */
const SIZED: readonly (readonly [ScaleChord, VoicingStyle])[] = [
  [degree(1), 'close'],
  [seventh(5), 'close'],
  [seventh(5), 'spread'],
];

function arranged(pattern: PatternId, strum: Strum, chords = CHORDS) {
  return arrangedChords(chords, { pattern, strum });
}

/** The strikes that were strummed: where each begins and how many notes it has. */
function strikes(events: readonly NoteEvent[]): [number, number][] {
  const sizes = new Map<number, number>();

  for (const { strum } of events) {
    if (strum !== undefined) sizes.set(strum.from, (sizes.get(strum.from) ?? 0) + 1);
  }

  return [...sizes].sort(([a], [b]) => a - b);
}

/** All that Strum must leave alone, with the start it moved read as where the strike begins. */
function unmoved({ events }: Sequence): string[] {
  return events
    .map((e) =>
      JSON.stringify([
        e.strum?.from ?? e.start,
        e.start + e.length,
        e.pitch,
        e.velocity,
        e.name,
        e.ringsOn,
      ]),
    )
    .sort();
}

/** Two chords that share keys, as triads and as sevenths, so that Tied rings in each. */
const PAIRS: readonly (readonly [readonly ScaleChord[], VoicingStyle])[] = [
  [[degree(1), degree(4)], 'close'],
  [[seventh(1), seventh(6)], 'close'],
  [[seventh(1), seventh(6)], 'spread'],
];

it.each(PATTERN_IDS)('moves only the starts of %s, at both paces', (pattern) => {
  for (const [chords, style] of PAIRS) {
    const off = unmoved(arrangedChords(chords, { pattern, style }));

    for (const strum of PACES) {
      expect(unmoved(arrangedChords(chords, { pattern, style, strum }))).toEqual(off);
    }
  }
});

it('voices three, four and five notes for the cases below', () => {
  const sizes = SIZED.map(
    ([chord, style]) =>
      voiceProgression([chord], { style, voiceLeading: true, range: wide.range }).flat().length,
  );

  expect(sizes).toEqual([3, 4, 5]);
});

describe('the chords strummed', () => {
  it('strums Ballad’s low note and upper notes on step 1 as one strike', () => {
    const { events } = arranged('ballad', 'slow', [degree(1)]);
    const [low, second] = events;

    expect([low?.strum?.from, second?.strum?.from]).toEqual([0, 0]);
    expect(strikes(events)[0]).toEqual([0, 3]);
    expect(strikes(events).length).toBeGreaterThan(1);
  });

  it('strums only what Tied strikes in each bar, and keeps what rings on', () => {
    const chords = [degree(1), degree(6)];
    const plain = arranged('tied', 'off', chords).events;
    const { events } = arranged('tied', 'slow', chords);

    // Bar 2 strikes one note, which rings alone.
    expect(strikes(events)).toEqual([[0, 3]]);
    expect(events.map((e) => e.ringsOn)).toEqual(plain.map((e) => e.ringsOn));
    expect(events.filter((e) => e.start >= stepsPerBar('4/4')).map((e) => e.strum)).toEqual([
      undefined,
    ]);
  });

  it('strums a strike of two over a note that Tied keeps ringing', () => {
    const chords = [degree(1), degree(4)];
    const [rings] = arranged('tied', 'off', chords).events;
    const { events } = arranged('tied', 'slow', chords);
    const later = events.filter((e) => e.start >= stepsPerBar('4/4'));

    expect(rings?.ringsOn).toHaveLength(1);
    expect(events[0]).toMatchObject({ pitch: rings?.pitch, length: rings?.length });
    expect(events[0]?.ringsOn).toEqual(rings?.ringsOn);
    expect(later.map((e) => [e.start, e.strum])).toEqual([
      [16, { from: 16, pace: 'slow' }],
      [16.5, { from: 16, pace: 'slow' }],
    ]);
  });

  it('gives Push’s five notes Slow on its long hits and Fast on its short one', () => {
    const { events } = arrangedChords([seventh(5)], {
      pattern: 'push',
      style: 'spread',
      strum: 'slow',
    });
    const from = (at: number) =>
      events.filter((e) => e.strum?.from === at).map((e) => [e.start - at, e.strum?.pace]);
    const gapped = (gap: number, pace: StrumPace) =>
      Array.from({ length: 5 }, (_, n) => [n * gap, pace]);

    expect(from(0)).toEqual(gapped(0.5, 'slow'));
    expect(from(6)).toEqual(gapped(0.5, 'slow'));
    expect(from(12)).toEqual(gapped(0.125, 'fast'));
  });

  it('strums Dotted’s inner notes in a seventh and not in a triad', () => {
    const inner = 6;

    expect(strikes(arranged('dotted', 'fast', [degree(1)]).events)).toEqual([]);
    expect(strikes(arranged('dotted', 'fast', [seventh(5)]).events)).toEqual([
      [inner, 2],
      [12, 2],
    ]);
  });

  it.each(['broken', 'build-up', 'cascade'] as const)(
    'gives %s the same events at every Strum',
    (pattern) => {
      for (const pace of PACES) {
        expect(arranged(pattern, pace)).toEqual(arranged(pattern, 'off'));
      }
    },
  );

  it('ends every event inside the loop', () => {
    for (const pattern of PATTERN_IDS) {
      const { events, length } = arranged(pattern, 'slow');

      for (const event of events) expect(event.start + event.length).toBeLessThanOrEqual(length);
    }
  });

  it('leaves the arpeggio and the bass as they were', () => {
    const beside = (strum: Strum) =>
      arrangedChords(CHORDS, { strum, arp: DEFAULT_ARP, bass: DEFAULT_BASS }).events.filter(
        (e) => e.part !== 'chords',
      );

    expect(beside('slow')).toEqual(beside('off'));
  });

  it('strums neither a tapped chord nor a pair', () => {
    const voicing =
      voiceProgression([degree(1)], {
        style: 'close',
        voiceLeading: true,
        range: wide.range,
      })[0] ?? [];
    const preview = arrangePreview({ notes: voicing, sound: wide, meter: '4/4' });
    const pair = arrangePair({ first: voicing, second: voicing, sound: wide, meter: '4/4' });

    expect([...preview.events, ...pair.events].filter((e) => e.strum !== undefined)).toEqual([]);
  });
});

/** Whether any meter or size of voicing has two notes of this rhythm start together. */
function everTogether(pattern: PatternId): boolean {
  return METERS.some((meter) =>
    SIZED.some(([chord, style]) =>
      arrangedChords([chord], { pattern, meter, style, strum: 'fast' }).events.some(
        (e) => e.strum !== undefined,
      ),
    ),
  );
}

it.each(PATTERN_IDS)('says whether %s can be strummed, as it is arranged', (pattern) => {
  expect(canStrum(pattern)).toBe(everTogether(pattern));
});
