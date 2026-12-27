/** Every rhythm's row: the held ones are written here, the other groups beside it. */
import { velocity } from '$core/sound';
import { step, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { BROKEN_ROWS } from './broken';
import { RUN_ROWS } from './broken-runs';
import { ALL, BASS, UPPER, everyMeter } from './hits';
import type { WrittenPatternId } from './patterns';
import { STAB_ROWS } from './stabs';
import type { Hit, PatternRow } from './types';

/** How hard the block pattern strikes; the tapped-chord preview strikes the same. */
export const BLOCK_VELOCITY = velocity(0.8);

function block(meter: Meter): readonly Hit[] {
  return [{ step: step(0), length: stepsPerBar(meter), velocity: BLOCK_VELOCITY, voices: ALL }];
}

const BALLAD_BASS_VELOCITY = velocity(0.8);
const BALLAD_PAD_VELOCITY = velocity(0.65);
const BALLAD_LIFT = velocity(0.5);
const BALLAD_FALL = velocity(0.6);
const BALLAD_FALL_SIX_EIGHT = velocity(0.55);

function bassHeld(meter: Meter): Hit {
  return {
    step: step(0),
    length: stepsPerBar(meter),
    velocity: BALLAD_BASS_VELOCITY,
    voices: BASS,
  };
}

const PAD: Hit = {
  step: step(0),
  length: stepCount(6),
  velocity: BALLAD_PAD_VELOCITY,
  voices: UPPER,
};

/** The bass held all bar, with the upper notes in a slow rise and fall. */
const BALLAD: PatternRow['hits'] = {
  '4/4': [
    bassHeld('4/4'),
    PAD,
    { ...PAD, step: step(6), length: stepCount(2), velocity: BALLAD_LIFT },
    { ...PAD, step: step(8), length: stepCount(8), velocity: BALLAD_FALL },
  ],
  '3/4': [
    bassHeld('3/4'),
    { ...PAD, length: stepCount(8) },
    { ...PAD, step: step(8), length: stepCount(4), velocity: BALLAD_LIFT },
  ],
  '6/8': [bassHeld('6/8'), PAD, { ...PAD, step: step(6), velocity: BALLAD_FALL_SIX_EIGHT }],
};

export const PATTERN_TABLE: Readonly<Record<WrittenPatternId, PatternRow>> = {
  block: { name: 'Block', hits: everyMeter(block) },
  // Block's hits: the chord part joins the notes two bars share.
  tied: { name: 'Tied', hits: everyMeter(block) },
  ballad: { name: 'Ballad', hits: BALLAD },
  ...STAB_ROWS,
  ...BROKEN_ROWS,
  ...RUN_ROWS,
};
