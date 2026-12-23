/** Where a chord's tile stands in the row's scroller, and the way to scroll to it. */
import { keyed, tileKey } from './reveal.svelte.js';

export type InView = 'whole' | 'part' | 'none';

/** Browsers snap `scrollLeft` to whole pixels, while tiles have fractional widths. */
const TOLERANCE = 1;

/** Whether the row goes on past the scroller's left and right edges. */
export interface RowEdges {
  readonly before: boolean;
  readonly after: boolean;
}

/** How far the row goes on past each edge. */
function pastOf({ scrollLeft, scrollWidth, clientWidth }: HTMLElement) {
  return { left: scrollLeft, right: scrollWidth - clientWidth - scrollLeft };
}

export function edgesOf(scroller: HTMLElement): RowEdges {
  const past = pastOf(scroller);

  return { before: past.left > TOLERANCE, after: past.right > TOLERANCE };
}

/** The width of a fade, which the scroller states as its scroll padding. */
const fadeOf = (scroller: HTMLElement): number =>
  Number.parseFloat(getComputedStyle(scroller).scrollPaddingLeft);

function tileOf(index: number | null): HTMLElement | null {
  return index === null ? null : keyed(tileKey(index));
}

function placeOf(scroller: HTMLElement, tile: HTMLElement): InView {
  const view = scroller.getBoundingClientRect();
  const box = tile.getBoundingClientRect();
  const fade = fadeOf(scroller);
  const past = pastOf(scroller);
  // At an end the row has no fade, or a narrower one, so the end tiles can stand there.
  const left = view.left + Math.min(fade, past.left);
  const right = view.right - Math.min(fade, past.right);
  const inside = Math.min(box.right, right) - Math.max(box.left, left);

  if (box.width - inside <= TOLERANCE) return 'whole';

  return inside > TOLERANCE ? 'part' : 'none';
}

/** How much of the tile is in the row's clear part: what shows, less the fades. */
export function inView(scroller: HTMLElement | undefined, index: number | null): InView {
  const tile = tileOf(index);

  return scroller === undefined || tile === null ? 'none' : placeOf(scroller, tile);
}

/** Scrolls the row sideways, never the page, until the tile is whole in view. */
export function bringTileIntoView(scroller: HTMLElement, tile: HTMLElement): void {
  if (placeOf(scroller, tile) === 'whole') return;

  const view = scroller.getBoundingClientRect();
  const box = tile.getBoundingClientRect();
  const fade = fadeOf(scroller);
  // Clear of a whole fade: at the row's ends the scroller stops short of that by itself.
  const before = Math.min(box.left - view.left - fade, 0);
  const after = Math.max(box.right - view.right + fade, 0);

  // At once, with no smooth motion.
  scroller.scrollBy({ left: before + after });
}

/** The same, for the tile of the chord at this index, if there is one. */
export function bringIntoView(scroller: HTMLElement | undefined, index: number | null): void {
  const tile = tileOf(index);

  if (scroller !== undefined && tile !== null) bringTileIntoView(scroller, tile);
}
