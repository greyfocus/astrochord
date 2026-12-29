import { EXPLAIN_SUMMARY } from './explorer-copy.js';
import { YOUR_LOOPS } from './loops-copy.js';
import { EXPORT_LABEL } from './print-copy.js';
import type { ChordTab } from './reveal.svelte.js';

/** The heading of each thing that opens. */
export const DETAIL_TITLES = {
  key: 'Key and tempo',
  progression: EXPLAIN_SUMMARY,
  presets: 'Presets',
  menu: 'Menu',
  loops: YOUR_LOOPS,
  export: EXPORT_LABEL,
} as const;

export const PROGRESSION_EMPTY = 'Add chords to see why they work together.';

export const CLEAR_LABEL = 'Clear';

export const CLOSE_SHEET_LABEL = 'Close sheet';

export const CLOSE_PANE_LABEL = 'Close pane';

export const CLOSE_PANEL_LABEL = 'Close panel';

export const EXPAND_LABEL = 'Expand sheet';

export const SHRINK_LABEL = 'Shrink sheet';

export const TABS_LABEL = 'About this chord';

export const TAB_LABELS: Readonly<Record<ChordTab, string>> = {
  next: 'Where next',
  built: "How it's built",
  why: "Why it's here",
};

export const MOVE_EARLIER_LABEL = '◂ Move';

export const MOVE_LATER_LABEL = 'Move ▸';

export const REMOVE_LABEL = 'Remove';

/** Why it's here, when there is no other chord to move from or to. */
export const ONE_CHORD_WHY = 'Add another chord to see how this one leads on.';

/** Which bar of the loop a chord is, its index counted from 0. */
export const barOf = (index: number, count: number): string =>
  `Bar ${String(index + 1)} of ${String(count)}`;
