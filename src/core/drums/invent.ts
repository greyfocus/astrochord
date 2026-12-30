/**
 * Invent: a bar of drums made up from a seed (the spec's section 4.1). The draw keeps every
 * rule but one by itself; a bar that strikes where a written beat does is drawn again from the
 * same generator.
 */
import { euclid } from '$core/arpeggio';
import { pick, seededRandom, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { beatLength, step, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { writtenBar } from './bar';
import type { DrumBar, DrumRow } from './bar';
import { BEAT_IDS } from './beats';
import { DRUMS } from './drums';
import type { Drum } from './drums';

/** What the draws share: the bar's cells, one to a step, and how many make a beat. */
interface Grid {
  readonly cells: readonly number[];
  readonly beat: number;
}

const SECOND_QUARTER = step(4);
const THIRD_QUARTER = step(8);
const FOURTH_QUARTER = step(12);
const SECOND_DOTTED_QUARTER = step(6);

const BACKBEATS: Readonly<Record<Meter, readonly number[]>> = {
  '4/4': [SECOND_QUARTER, FOURTH_QUARTER],
  '3/4': [THIRD_QUARTER],
  '6/8': [SECOND_DOTTED_QUARTER],
};
/** The backbeat of a 4/4 bar in half time. */
const HALF_TIME: readonly number[] = [THIRD_QUARTER];
const HALF_TIME_CHANCE = 0.25;

/** The snare half the time, else the clap or the rim. */
const BACKBEAT_DRUMS: readonly Drum[] = ['snare', 'snare', 'clap', 'rim'];

/** How many kicks follow the one on step 1. */
const FEWEST_LATER_KICKS = 1;
const MOST_LATER_KICKS = 3;
/** How likely a later kick is to fall on an eighth note, and on a sixteenth between. */
const EIGHTH_WEIGHT = 3;
const BETWEEN_WEIGHT = 1;

const SOFT_SNARES = [0, 1, 2] as const;

/** A Euclidean rhythm of the hats takes twice the share of each other rhythm. */
const HAT_RHYTHMS = ['eighths', 'sixteenths', 'off-beats', 'euclidean', 'euclidean'] as const;
const SHORT_BAR_HITS = { fewest: 5, most: 7 };
/** The odd numbers of hits a Euclidean rhythm of the hats may have. */
const EUCLIDEAN_HITS = {
  '4/4': { fewest: 5, most: 11 },
  '3/4': SHORT_BAR_HITS,
  '6/8': SHORT_BAR_HITS,
} as const satisfies Record<Meter, object>;
const RIDE_CHANCE = 0.2;
const OPEN_CHANCE = 0.5;

/** An eighth note that does not start a beat. */
const isOffBeat = (at: number, { beat }: Grid): boolean => at % 2 === 0 && at % beat !== 0;

/** One and the same cell, or two side by side, the bar's end and start counting as such. */
function touches(a: number, b: number, cells: number): boolean {
  const gap = Math.abs(a - b);

  return gap <= 1 || gap === cells - 1;
}

/** Step 1, then more, none on the backbeat or next to another. */
function drawKicks(random: Random, { cells }: Grid, back: readonly number[]): readonly number[] {
  const spread = MOST_LATER_KICKS - FEWEST_LATER_KICKS + 1;
  const later = FEWEST_LATER_KICKS + Math.floor(random() * spread);
  const kicks = [0];

  while (kicks.length <= later) {
    const free = cells.filter(
      (at) => !back.includes(at) && !kicks.some((kick) => touches(kick, at, cells.length)),
    );

    kicks.push(weightedPick(random, free, (at) => (at % 2 === 0 ? EIGHTH_WEIGHT : BETWEEN_WEIGHT)));
  }

  return kicks;
}

/** Up to two of the even-numbered steps without a kick. */
function drawSoftSnares(random: Random, { cells }: Grid, kicks: readonly number[]) {
  const count = pick(random, SOFT_SNARES);
  let free = cells.filter((at) => at % 2 === 1 && !kicks.includes(at));
  const drawn: number[] = [];

  while (drawn.length < count) {
    const at = pick(random, free);

    drawn.push(at);
    free = free.filter((other) => other !== at);
  }

  return drawn;
}

function euclideanHats(random: Random, meter: Meter): readonly boolean[] {
  const { fewest, most } = EUCLIDEAN_HITS[meter];
  const odd = Array.from({ length: (most - fewest) / 2 + 1 }, (_, i) => fewest + 2 * i);

  return euclid(pick(random, odd), stepsPerBar(meter), 0);
}

/** Which cells the hats strike. */
function drawHats(random: Random, meter: Meter, grid: Grid): readonly boolean[] {
  const rhythm = pick(random, HAT_RHYTHMS);

  switch (rhythm) {
    case 'eighths':
      return grid.cells.map((at) => at % 2 === 0);
    case 'sixteenths':
      return grid.cells.map(() => true);
    case 'off-beats':
      return grid.cells.map((at) => isOffBeat(at, grid));
    case 'euclidean':
      return euclideanHats(random, meter);
  }
}

/** Normal on a beat and soft between; all normal when none is on a beat. */
function hatRow(struck: readonly boolean[], { beat }: Grid): DrumRow {
  const onBeats = struck.some((on, at) => on && at % beat === 0);

  return struck.map((on, at) => {
    if (!on) return null;

    return !onBeats || at % beat === 0 ? 'normal' : 'soft';
  });
}

/** The hats, on the closed hat or the ride, and half the time one open hat. */
function hatRows(random: Random, meter: Meter, grid: Grid): DrumBar['rows'] {
  const hats = hatRow(drawHats(random, meter, grid), grid);
  const top = random() < RIDE_CHANCE ? 'ride' : 'closed';

  if (random() >= OPEN_CHANCE) return { [top]: hats };

  const opened = pick(
    random,
    grid.cells.filter((at) => isOffBeat(at, grid)),
  );

  return {
    // A closed hat gives way to the open one; the ride plays on.
    [top]: top === 'ride' ? hats : hats.map((hat, at) => (at === opened ? null : hat)),
    open: grid.cells.map((at) => (at === opened ? 'normal' : null)),
  };
}

/** One draw, which may turn out to strike where a written beat does. */
export function drawBar(random: Random, meter: Meter): DrumBar {
  const cells = stepsPerBar(meter);
  const grid = { cells: Array.from({ length: cells }, (_, at) => at), beat: beatLength(meter) };
  const halved = meter === '4/4' && random() < HALF_TIME_CHANCE;
  const back = halved ? HALF_TIME : BACKBEATS[meter];
  const drum = pick(random, BACKBEAT_DRUMS);
  const kicks = drawKicks(random, grid, back);
  const soft = drum === 'snare' ? drawSoftSnares(random, grid, kicks) : [];
  const kickRow: DrumRow = grid.cells.map((at) => {
    if (!kicks.includes(at)) return null;

    return at === 0 ? 'loud' : 'normal';
  });
  const backRow: DrumRow = grid.cells.map((at) => {
    if (back.includes(at)) return 'loud';

    return soft.includes(at) ? 'soft' : null;
  });

  return { cells, rows: { ...hatRows(random, meter, grid), [drum]: backRow, kick: kickRow } };
}

const drawn = (bar: DrumBar): string =>
  JSON.stringify([bar.cells, DRUMS.map((drum) => bar.rows[drum] ?? null)]);

/** Which drum strikes in which cell, strengths left aside. */
const places = (bar: DrumBar): string =>
  drawn(bar).replaceAll('loud', 'hit').replaceAll('normal', 'hit').replaceAll('soft', 'hit');

const writtenIn = (meter: Meter): ReadonlySet<string> =>
  new Set(BEAT_IDS.flatMap((id) => (id === 'invent' ? [] : [places(writtenBar(id, meter))])));

/** Every written beat of each meter. A bar that strikes where one does sounds like it. */
const WRITTEN: Readonly<Record<Meter, ReadonlySet<string>>> = {
  '4/4': writtenIn('4/4'),
  '3/4': writtenIn('3/4'),
  '6/8': writtenIn('6/8'),
};

/** The bar the seed invents for this meter. */
export function inventedBar(seed: number, meter: Meter): DrumBar {
  const random = seededRandom(seed);
  let bar = drawBar(random, meter);

  while (WRITTEN[meter].has(places(bar))) bar = drawBar(random, meter);

  return bar;
}

/** Whether two seeds invent the same bar in this meter. */
export function sameInventedBar(a: number, b: number, meter: Meter): boolean {
  return drawn(inventedBar(a, meter)) === drawn(inventedBar(b, meter));
}
