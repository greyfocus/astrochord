/** Invent over several bars: an idea, the idea with a new ending, a contrast and that return. */
import type { Random } from '$core/random';

import { bounce } from './orders';
import { drawMove, inventRiff } from './riff';
import type { Riff } from './riff';
import type { ArpBars } from './types';

/** The most notes an ending draws; a longer second half repeats them. */
const MOST_DRAWN = 8;

/** How many tones higher than the idea the contrast starts. */
const CONTRAST_RISE = 2;

const TRIAD_TONES = 3;
const SEVENTH_TONES = 4;

/** The chord sizes on which a new ending must be heard to differ. */
const HEARD_ON_TONES = [TRIAD_TONES, SEVENTH_TONES];

/** The positions repeated until there are `notes` of them. */
function filled(positions: Riff, notes: number): Riff {
  const times = Math.ceil(notes / positions.length);

  return Array.from({ length: times }, () => positions)
    .flat()
    .slice(0, notes);
}

/** Whether, on each chord size, the bar plays another tone than the idea in some place. */
function soundsNew(bar: Riff, idea: Riff): boolean {
  return HEARD_ON_TONES.every((count) => {
    const tones = (riff: Riff) => riff.map((position) => bounce(position, count)).join();

    return tones(bar) !== tones(idea);
  });
}

/** The moves from each note to the next, the first note's being none. */
const movesOf = (riff: Riff): string =>
  riff.map((position, i) => position - (riff[i - 1] ?? position)).join();

function drawUntil(draw: () => Riff, accept: (bar: Riff) => boolean): Riff {
  let bar = draw();

  while (!accept(bar)) bar = draw();

  return bar;
}

/** The first half of the idea's bar, then new notes carrying on from it. */
function newEnding(random: Random, idea: Riff): Riff {
  const kept = idea.slice(0, Math.ceil(idea.length / 2));
  const rest = idea.length - kept.length;

  // One note has no second half to draw.
  if (rest === 0) return idea;

  return drawUntil(
    () => {
      let at = kept.at(-1) ?? 0;
      const drawn = Array.from(
        { length: Math.min(rest, MOST_DRAWN) },
        () => (at += drawMove(random)),
      );

      return [...kept, ...filled(drawn, rest)];
    },
    (bar) => soundsNew(bar, idea),
  );
}

/**
 * Another riff, higher up, that is not the idea moved. It always sounds new: the idea starts on
 * the first tone, and `CONTRAST_RISE` puts the contrast on the third.
 */
function contrast(random: Random, idea: Riff): Riff {
  const notes = idea.length;

  return drawUntil(
    () =>
      filled(
        inventRiff(random, notes).map((position) => position + CONTRAST_RISE),
        notes,
      ),
    (bar) => notes === 1 || movesOf(bar) !== movesOf(idea),
  );
}

/**
 * The riff of a whole group of bars; `notes` is how many play in each. One bar is the riff
 * itself, which `riffTone` repeats; longer groups give every note its position.
 */
export function inventPhrase(random: Random, notes: number, bars: ArpBars): Riff {
  const riff = inventRiff(random, notes);

  if (bars === 1) return riff;

  const idea = filled(riff, notes);
  const ending = newEnding(random, idea);
  const opening = [...idea, ...ending];

  return bars === 2 ? opening : [...opening, ...contrast(random, idea), ...ending];
}
