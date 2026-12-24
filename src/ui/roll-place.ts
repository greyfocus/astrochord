/**
 * Which bars of the large roll are in view, where it is to scroll to show notes, and which of its
 * edges have notes beyond them. All in pixels from the start of the drawing.
 */
import type { InView } from './row-view.js';

export interface Stretch {
  readonly from: number;
  readonly to: number;
}

/** Browsers snap scroll places to whole pixels, while sizes are fractional. */
const TOLERANCE = 1;

/** How much of a bar is between the keyboard and the right edge. */
export function barView(view: Stretch, barWidth: number, bar: number): InView {
  const left = bar * barWidth;
  const inside = Math.min(left + barWidth, view.to) - Math.max(left, view.from);

  if (barWidth - inside <= TOLERANCE) return 'whole';

  return inside > TOLERANCE ? 'part' : 'none';
}

/** The first bar of which any is in view, unless what shows of it is within the tolerance. */
export function firstBarOf(view: Stretch, barWidth: number): number {
  return Math.floor((view.from + TOLERANCE) / barWidth);
}

/** The playing bar if any of it shows, else the first whole one, else the first that shows. */
export function shownBarOf(view: Stretch, barWidth: number, playing: number | null): number {
  if (playing !== null && barView(view, barWidth, playing) !== 'none') return playing;

  const whole = Math.max(0, Math.ceil((view.from - TOLERANCE) / barWidth));

  if (barView(view, barWidth, whole) === 'whole') return whole;

  return firstBarOf(view, barWidth);
}

/**
 * Where the view is to start so that the notes are clear of the fades, by the shortest move; a
 * fade is no wider than what goes on past its edge. Notes that fit the view but not its clear part
 * are all in it, under both fades alike; taller ones end at its bottom.
 */
export function scrollFor(view: Stretch, notes: Stretch, content: number, fade: number): number {
  const height = view.to - view.from;
  const top = view.from + Math.min(fade, view.from);
  const bottom = view.to - Math.min(fade, content - view.to);

  if (notes.from >= top - TOLERANCE && notes.to <= bottom + TOLERANCE) return view.from;

  const spare = height - (notes.to - notes.from);
  /** How far from the edges the notes are to stand: a whole fade, or what there is room for. */
  const margin = spare < 0 ? fade : Math.min(fade, spare / 2);
  /** The least and the most that leave the notes so. */
  const least = notes.to + margin - height;
  const most = notes.from - margin;
  const to = least > most ? least : Math.min(most, Math.max(least, view.from));

  return Math.max(0, Math.min(to, content - height));
}

/** Whether any of the notes goes on past the view's top, and past its bottom. */
export function beyond(
  view: Stretch,
  notes: readonly Stretch[],
): { readonly above: boolean; readonly below: boolean } {
  return {
    above: notes.some((note) => note.from < view.from - TOLERANCE),
    below: notes.some((note) => note.to > view.to + TOLERANCE),
  };
}
