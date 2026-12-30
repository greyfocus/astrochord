// Studios and beats for the tests of the drums' views.
import type { BentDrum } from '$core/drums';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { DrumPartSettings } from '$state/parts';

import { C_AND_G } from './app-fixtures';
import { studioOf } from './views-fixtures';

/** Bends that, over Boom bap, give every one of the seven drums something to play. */
export const SEVEN_DRUMS: readonly BentDrum[] = [
  { drum: 'rim', hits: 3, rotate: 1 },
  { drum: 'clap', hits: 2, rotate: 4 },
  { drum: 'open', hits: 2, rotate: 2 },
  { drum: 'ride', hits: 4, rotate: 0 },
];

export function drumsStudio(settings: Partial<DrumPartSettings> = {}, meter: Meter = '4/4') {
  return studioOf(C_AND_G, { drums: { ...DEFAULT_PARTS.drums, on: true, ...settings } }, { meter });
}
