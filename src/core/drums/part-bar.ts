/** The bar the drum part plays: its beat, with the bent drums in place. */
import { euclid, fittedHits, fittedRotate } from '$core/arpeggio';
import { cellsPerBeat, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

import { writtenBar } from './bar';
import type { DrumBar } from './bar';
import { DRUMS } from './drums';
import { inventedBar } from './invent';
import type { BentDrum, DrumSettings } from './settings';

/** The beat as it is, written or invented. */
function beatBar({ beat, seed }: DrumSettings, meter: Meter): DrumBar {
  return beat === 'invent' ? inventedBar(seed, meter) : writtenBar(beat, meter);
}

/** The Euclidean rhythm on the beat's own cells, fitted to them; loud on the beats. */
function bentRow({ hits, rotate }: BentDrum, cells: StepCount, meter: Meter) {
  const beat = cellsPerBeat(cells, meter);
  const struck = euclid(fittedHits(hits, cells), cells, fittedRotate(rotate, cells));

  return struck.map((on, at) => {
    if (!on) return null;

    return at % beat === 0 ? 'loud' : 'normal';
  });
}

/** The beat, written or invented, with the bent drums in place: what the part plays in every bar. */
export function partBar(settings: DrumSettings, meter: Meter): DrumBar {
  const { cells, rows } = beatBar(settings, meter);
  const played = DRUMS.flatMap((drum) => {
    const bend = settings.bent.find((bent) => bent.drum === drum);
    const row = bend ? bentRow(bend, cells, meter) : rows[drum];

    // A drum set to None has nothing left to play, so it has no row.
    return row?.some(Boolean) ? [[drum, row] as const] : [];
  });

  return { cells, rows: Object.fromEntries(played) };
}

export function beatCells(settings: DrumSettings, meter: Meter): StepCount {
  return beatBar(settings, meter).cells;
}

/** Whether the beat is written in triplets: its cells then do not divide the bar's steps. */
export function beatInTriplets(settings: DrumSettings, meter: Meter): boolean {
  return stepsPerBar(meter) % beatCells(settings, meter) !== 0;
}
