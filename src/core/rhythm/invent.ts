/**
 * Invent: a broken pattern of one bar made up from a seed. It is drawn whole, and drawn again
 * from the same generator until it keeps the rules the draw itself does not ensure.
 */
import { pick, seededRandom, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { velocity } from '$core/sound';
import type { Velocity } from '$core/sound';
import { beatLength, step, stepCount, stepsPerBar } from '$core/time';
import type { Meter, Step, StepCount } from '$core/time';

import { BASS, FIRST_STRIKE, MOST_NOTES, SECOND, TOP, UPPER } from './hits';
import { PATTERN_TABLE } from './table';
import type { Hit, HitVoices } from './types';
import { playedBy } from './voices';

/** The default seed of the invented rhythm. */
export const CHORD_SEED = 1;

const SHORT_BAR_STRIKES = { fewest: 4, most: 6 };
/** How many strikes a bar has. */
const STRIKE_COUNTS = {
  '4/4': { fewest: 5, most: 8 },
  '3/4': SHORT_BAR_STRIKES,
  '6/8': SHORT_BAR_STRIKES,
} as const satisfies Record<Meter, object>;

/** How likely a later strike is to start on an eighth note, and on a sixteenth between. */
const EIGHTH_WEIGHT = 3;
const BETWEEN_WEIGHT = 1;

const OUTER: HitVoices = 'outer';
const LATER_VOICES: readonly HitVoices[] = [BASS, SECOND, TOP, UPPER, OUTER];
const SEVERAL: ReadonlySet<HitVoices> = new Set([UPPER, OUTER]);

const LOW_FIRST_CHANCE = 0.7;
const CUT_CHANCE = 0.4;
const CUT_LENGTHS = [1, 2] as const;
/** A strike of several notes may be cut only when it has more room than this. */
const CUT_ROOM = 2;
const LONGEST = 6;

const ON_BEAT = velocity(0.7);
const OFF_BEAT = velocity(0.6);

/** Every whole number from one to the other. */
const between = ({ fewest, most }: { fewest: number; most: number }): readonly number[] =>
  Array.from({ length: most - fewest + 1 }, (_, i) => fewest + i);

/** How many notes a voicing may have. */
const SIZES = between({ fewest: 3, most: MOST_NOTES });

/** What hits do with a voicing of this size, to compare: each note's start and length. */
function sounds(hits: readonly Hit[], size: number): string {
  const voicing = Array.from({ length: size }, (_, note) => note);

  return hits
    .flatMap((hit) =>
      playedBy(voicing, hit.voices).map(
        (note) => `${String(hit.step)}:${String(hit.length)}:${String(note)}`,
      ),
    )
    .sort()
    .join();
}

const writtenIn = (meter: Meter): ReadonlySet<string> =>
  new Set(
    Object.values(PATTERN_TABLE).flatMap((row) =>
      SIZES.map((size) => sounds(row.hits[meter], size)),
    ),
  );

/** Every written rhythm of each meter, with every size of voicing. */
const WRITTEN: Readonly<Record<Meter, ReadonlySet<string>>> = {
  '4/4': writtenIn('4/4'),
  '3/4': writtenIn('3/4'),
  '6/8': writtenIn('6/8'),
};

/** Step 1, then the others of the bar, drawn without repeats, in order. */
function drawStarts(random: Random, meter: Meter): readonly Step[] {
  const count = pick(random, between(STRIKE_COUNTS[meter]));
  let free = Array.from({ length: stepsPerBar(meter) - 1 }, (_, i) => step(i + 1));
  const starts = [step(0)];

  while (starts.length < count) {
    const drawn = weightedPick(random, free, (at) =>
      at % 2 === 0 ? EIGHTH_WEIGHT : BETWEEN_WEIGHT,
    );

    starts.push(drawn);
    free = free.filter((at) => at !== drawn);
  }

  return starts.sort((a, b) => a - b);
}

/** Low or outer, then any word but the one before. */
function drawVoices(random: Random, count: number): readonly HitVoices[] {
  const words = [random() < LOW_FIRST_CHANCE ? BASS : OUTER];

  while (words.length < count) {
    words.push(
      pick(
        random,
        LATER_VOICES.filter((word) => word !== words.at(-1)),
      ),
    );
  }

  return words;
}

/** To the next start, unless a strike of several notes with room to spare is cut short. */
function drawLength(random: Random, voices: HitVoices, room: number): StepCount {
  const cut = SEVERAL.has(voices) && room > CUT_ROOM && random() < CUT_CHANCE;

  return stepCount(cut ? pick(random, CUT_LENGTHS) : room);
}

function loudness(start: Step, meter: Meter): Velocity {
  if (start === 0) return FIRST_STRIKE;

  return start % beatLength(meter) === 0 ? ON_BEAT : OFF_BEAT;
}

function draw(random: Random, meter: Meter): readonly Hit[] {
  const starts = drawStarts(random, meter);
  const words = drawVoices(random, starts.length);

  return starts.map((start, i) => {
    const voices = words[i] ?? BASS;
    const room = (starts[i + 1] ?? stepsPerBar(meter)) - start;

    return {
      step: start,
      length: drawLength(random, voices, room),
      velocity: loudness(start, meter),
      voices,
    };
  });
}

/** Whether some strike starts off the beat and still sounds when the bar's next beat starts. */
function isSyncopated(hits: readonly Hit[], meter: Meter): boolean {
  const beat = beatLength(meter);

  return hits.some((hit) => {
    const past = hit.step % beat;
    const next = hit.step - past + beat;

    // No strike outlasts the bar, so one in the last beat never passes a next beat.
    return past !== 0 && hit.step + hit.length > next;
  });
}

/** Whether three gaps of one step between starts come in a row. */
function crowds(hits: readonly Hit[]): boolean {
  const close = hits.slice(1).map((hit, i) => hit.step - (hits[i]?.step ?? 0) === 1);

  return close.some((gap, i) => gap && close[i + 1] === true && close[i + 2] === true);
}

function keepsRules(hits: readonly Hit[], meter: Meter): boolean {
  return (
    hits.every((hit) => hit.length <= LONGEST) &&
    hits.some((hit) => !SEVERAL.has(hit.voices)) &&
    hits.some((hit) => hit.voices === UPPER) &&
    isSyncopated(hits, meter) &&
    !crowds(hits) &&
    SIZES.every((size) => !WRITTEN[meter].has(sounds(hits, size)))
  );
}

/** The hits the seed invents for this meter. */
export function inventHits(seed: number, meter: Meter): readonly Hit[] {
  const random = seededRandom(seed);
  let hits = draw(random, meter);

  while (!keepsRules(hits, meter)) hits = draw(random, meter);

  return hits;
}

/** Whether two seeds invent the same pattern in this meter. */
export function sameInvention(a: number, b: number, meter: Meter): boolean {
  return JSON.stringify(inventHits(a, meter)) === JSON.stringify(inventHits(b, meter));
}
