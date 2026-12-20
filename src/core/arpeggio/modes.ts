import type { Random } from '$core/random';

import type { ArpMode } from './types';
import {
  bounce,
  converge,
  diverge,
  downUp,
  pairs,
  pinky,
  stairs,
  threes,
  upDownEnds,
} from './orders';

/** The tones the Alberti pattern uses, counted from the lowest. */
const ALBERTI_TONES = 3;
const ALBERTI_PERIOD = 4;

/** How many tones the skip pattern jumps over. */
const SKIP_JUMP = 2;

type ModeFn = (count: number, note: number, random: Random) => number;

function alberti(count: number, note: number): number {
  const place = note % ALBERTI_PERIOD;
  const tone = place % 2 === 0 ? place / 2 : ALBERTI_TONES - 1;

  return Math.min(tone, count - 1);
}

function pedal(count: number, note: number): number {
  if (count === 1 || note % 2 === 0) return 0;

  return 1 + (((note - 1) / 2) % (count - 1));
}

function skip(count: number, note: number): number {
  const pair = Math.floor(note / 2);

  return (note % 2 === 0 ? pair : pair + SKIP_JUMP) % count;
}

const MODES: Record<ArpMode, ModeFn> = {
  up: (count, note) => note % count,
  down: (count, note) => count - 1 - (note % count),
  'up-down': (count, note) => bounce(note, count),
  'down-up': downUp,
  'up-down-ends': upDownEnds,
  converge,
  diverge,
  random: (count, _note, random) => Math.floor(random() * count),
  alberti,
  pedal,
  skip,
  pairs,
  stairs,
  threes,
  pinky,
};

/**
 * The index of the tone a mode plays for a note. `note` is the note's place among the
 * bar's notes, counted from 0, which is not its step once steps may be silent.
 */
export function toneIndex(mode: ArpMode, count: number, note: number, random: Random): number {
  return MODES[mode](count, note, random);
}
