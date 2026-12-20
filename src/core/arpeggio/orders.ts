/** How many tones each step of the stairs order climbs through. */
const STAIRS_GROUP = 3;

/** The threes order plays groups of 3 + 3 + 2 notes, so it repeats every 8 notes. */
const THREES_GROUP = 3;
const THREES_PERIOD = 8;

/** The triangle 0 1 .. n - 1 .. 1, so the ends are played once; negative places fold back. */
export function bounce(place: number, count: number): number {
  const period = Math.max(1, 2 * count - 2);
  const folded = ((place % period) + period) % period;

  return folded < count ? folded : period - folded;
}

/** Down then up, the ends played once. */
export function downUp(count: number, note: number): number {
  return count - 1 - bounce(note, count);
}

/** Up then down, the lowest and highest tones played twice. */
export function upDownEnds(count: number, note: number): number {
  const period = 2 * count;
  const place = note % period;

  return place < count ? place : period - 1 - place;
}

/** Lowest, highest, next lowest, next highest, meeting in the middle. */
export function converge(count: number, note: number): number {
  const place = note % count;

  return place % 2 === 0 ? place / 2 : count - 1 - (place - 1) / 2;
}

/** Converge backwards: from the middle outwards. */
export function diverge(count: number, note: number): number {
  return converge(count, count - 1 - (note % count));
}

/** The highest tone between each of the others, rising. */
export function pinky(count: number, note: number): number {
  if (count === 1) return 0;

  return note % 2 === 1 ? count - 1 : (note / 2) % (count - 1);
}

/** Up in overlapping pairs, wrapping at the top. */
export function pairs(count: number, note: number): number {
  return (Math.floor(note / 2) + (note % 2)) % count;
}

/** Up in overlapping threes, wrapping at the top. */
export function stairs(count: number, note: number): number {
  return (Math.floor(note / STAIRS_GROUP) + (note % STAIRS_GROUP)) % count;
}

/** The lowest three tones in groups of 3 + 3 + 2; with two tones, tone 1 stands in for tone 2. */
export function threes(count: number, note: number): number {
  const place = note % THREES_PERIOD;
  const group = Math.floor(place / THREES_GROUP);

  return Math.min(place - group * THREES_GROUP, count - 1);
}
