import { vi } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { seededRandom } from '$core/random';
import { midi, noteName, pitchName } from '$core/theory';
import type { Degree } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

/** A studio over C major triads with these degrees and parts, as the page would derive it. */
export function studioOf(
  degrees: readonly Degree[],
  parts: Partial<Parts> = {},
  settings: Partial<SavedState['settings']> = {},
): Studio {
  return new Studio(
    {
      ...DEFAULT_STATE,
      settings: { ...DEFAULT_STATE.settings, ...settings },
      progression: degrees.map((degree) => ({ degree, borrowed: false, seventh: false })),
      parts: { ...DEFAULT_PARTS, ...parts },
    },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
}

/** F♯5, as wide a name as a note has. */
const WIDE_PITCH = midi(90);

/** A hand-made arpeggio bar with an accented F♯5 in each of its `cells`. */
export function everyCell(cells: number, meter: Meter): Sequence {
  const size = stepsPerBar(meter);
  const events = Array.from({ length: cells }, (_, slot) => ({
    start: position((slot * size) / cells),
    length: duration(size / cells),
    pitch: WIDE_PITCH,
    name: pitchName(noteName('F#'), WIDE_PITCH),
    velocity: 0.8,
    part: 'arp',
  }));

  return { length: stepCount(size), events: events as unknown as NoteEvent[] };
}
