/** The large roll's tied notes: one long note, named again at each bar line it crosses. */
import { expect, test } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';

import { NEAR, box, mount, shownIn } from './roll-fixtures';
import { SHORT, openRoll } from './roll-moves-fixtures';

const BAR_STEPS = 16;
const BARS = 16;

interface Written {
  readonly at: number;
  readonly long: number;
  readonly pitch: number;
  readonly name: string;
  readonly ringsOn?: readonly string[];
}

function sequenceOf(bars: number, notes: readonly Written[]): Sequence {
  const events = notes.map(({ at, long, pitch, name, ringsOn }) => ({
    start: position(at),
    length: duration(long),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    ringsOn: ringsOn?.map((later) => pitchName(noteName(later), midi(pitch))),
    part: 'chords',
  }));

  return { length: stepCount(bars * BAR_STEPS), events: events as unknown as NoteEvent[] };
}

test('a tied note is one note, named at each bar line in that bar’s spelling', async () => {
  const held = { at: 4, long: 44, pitch: 68, name: 'G#', ringsOn: ['Ab', 'G#'] };
  const roll = await mount({ part: 'chords', sequence: sequenceOf(3, [held]), width: 1440 });
  const step = roll.sizes().sw;
  const start = box(roll.one('[data-note]')).left - 4 * step;
  const names = (selector: string) =>
    roll.all(`${selector} .name`).map((name) => ({
      text: name.textContent,
      // Within a few pixels of the place, which the name is set a little into.
      at: Math.floor((box(name).left - start) / step),
    }));
  const expected = [
    { text: 'G♯3', at: 4 },
    { text: 'A♭3', at: 16 },
    { text: 'G♯3', at: 32 },
  ];

  expect(roll.all('[data-note]')).toHaveLength(1);
  // Under the note, and inside it.
  expect(names('.slot > .place')).toEqual(expected);
  expect(names('[data-note]')).toEqual(expected);

  for (const frame of roll.all('.name-box')) {
    expect(shownIn(frame.querySelector('.name') as Element, frame)).toBe(true);
  }
});

const ONE_CHORD = {
  part: 'chords',
  parts: { chords: { ...DEFAULT_PARTS.chords, pattern: 'tied' } },
  degrees: Array.from({ length: BARS }, () => 1 as const),
} as const;

const LATE_BAR = 11;

test('opened late in a long loop of one chord, a phone shows its notes and their names', async () => {
  const roll = await mount({ ...ONE_CHORD, opensAt: LATE_BAR });
  const view = () => ({
    left: box(roll.one('.key')).right,
    right: box(roll.scroller).left + roll.scroller.clientWidth,
  });
  const bar = () => box(roll.one(`[data-bar="${String(LATE_BAR)}"]`));
  const namesAtBar = () =>
    roll
      .all('.slot > .place .name')
      .filter((name) => Math.abs(box(name).left - bar().left) < roll.sizes().sw);

  await expect.poll(() => Math.abs(bar().left - view().left)).toBeLessThanOrEqual(NEAR);
  expect(roll.all('[data-note]')).toHaveLength(3);
  await expect.poll(() => namesAtBar().map((name) => name.textContent)).toEqual(['C3', 'E3', 'G3']);

  for (const name of namesAtBar()) {
    expect(shownIn(name, name.closest('.name-box') as Element)).toBe(true);
    expect(box(name).right).toBeLessThanOrEqual(view().right);
  }

  for (const note of roll.all('[data-note]')) {
    expect(box(note).left).toBeLessThan(view().left);
    expect(box(note).right).toBeGreaterThan(view().right);
  }
});

/** A middle note in bar 1, a high one ringing from bar 2 into bar 3, and a low one in bar 4. */
const RINGING = sequenceOf(4, [
  { at: 0, long: 1, pitch: 60, name: 'C' },
  { at: BAR_STEPS, long: 2 * BAR_STEPS, pitch: 84, name: 'C', ringsOn: ['C'] },
  { at: 3 * BAR_STEPS, long: 1, pitch: 36, name: 'C' },
]);
const RINGING_ONLY = 2;

const high = (roll: Awaited<ReturnType<typeof openRoll>>) =>
  roll.one('[data-pitch="84"][data-note]');

test('turning to a bar with only ringing notes scrolls to them', async () => {
  const roll = await openRoll({ part: 'chords', sequence: RINGING, ...SHORT });

  await roll.rerender({ current: RINGING_ONLY });
  await expect.poll(() => roll.whole(RINGING_ONLY + 1)).toBe(true);
  await expect.poll(() => box(high(roll)).top).toBeGreaterThanOrEqual(roll.down().top - NEAR);
  expect(box(high(roll)).bottom).toBeLessThanOrEqual(roll.down().bottom + NEAR);
});

test('the fades count the ringing notes', async () => {
  const roll = await openRoll({
    part: 'chords',
    sequence: RINGING,
    opensAt: RINGING_ONLY,
    ...SHORT,
  });

  await roll.scrollTo({ top: roll.scroller.scrollHeight });
  await expect.poll(() => roll.fades()).toEqual(['above']);
});
