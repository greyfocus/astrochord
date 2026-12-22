import { keyed, tileKey } from './reveal.svelte.js';

/** Scrolls the row sideways, never the page, until this chord's tile is in view. */
export function bringIntoView(scroller: HTMLElement | undefined, index: number | null): void {
  const tile = index === null ? null : keyed(tileKey(index));

  if (scroller === undefined || tile === null) return;

  const view = scroller.getBoundingClientRect();
  const box = tile.getBoundingClientRect();
  // The padding holds the tile's outline.
  const room = Number.parseFloat(getComputedStyle(scroller).paddingLeft);
  const before = Math.min(box.left - view.left - room, 0);
  const after = Math.max(box.right - view.right + room, 0);

  // At once, with no smooth motion.
  scroller.scrollBy({ left: before + after });
}
