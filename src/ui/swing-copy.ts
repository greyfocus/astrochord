/** What the controls and views say of a swing, word for word from the drum part spec's section 10. */
import { NO_SWING } from '$core/swing';
import type { Swing } from '$core/swing';
import { stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

export const SWING_LABEL = 'Swing';

export const SWING_HINT =
  'Swing plays every second sixteenth note late, in all parts. 54% is a slight push, 66% a full bounce. A part without such notes sounds the same.';

/** `Off` or `58%`, as the controls offer a swing. */
export const swingOption = (swing: Swing): string =>
  swing === NO_SWING ? 'Off' : `${String(swing)}%`;

const SAME_SWING = 'set the same swing.';

/** `Swing 58%` */
export const swingName = (swing: Swing): string => `Swing ${String(swing)}%`;

/** Under a step grid of `cells` to a bar, which shows straight steps. */
export function gridSwingLine(swing: Swing, cells: StepCount, meter: Meter): string {
  // Two cells to a step are the grid of an arpeggio in 1/32 notes.
  const late =
    cells === stepsPerBar(meter) * 2
      ? 'the second half of each eighth note plays late'
      : 'the even steps play late';

  return `${swingName(swing)}: ${late}. Enter the notes as shown and ${SAME_SWING}`;
}

/** Under the large roll's heading and beside a part's name on paper, where notes stand late. */
export const rollSwingLine = (swing: Swing): string =>
  `${swingName(swing)}: enter these on a straight grid and ${SAME_SWING}`;

/** Before a list of notes, which counts them without swing. */
export const listSwingLine = (swing: Swing): string => `${swingName(swing)}.`;
