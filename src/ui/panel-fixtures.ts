/** Where a part's panel stands on compact screens, for its tests. */
import { expect } from 'vitest';
import type { Part } from '$core/arrangement';

export const panel = () => document.querySelector('.part-panel') as HTMLElement;
export const boxOf = (part: Part) =>
  (document.querySelector(`.lane[data-part="${part}"]`) as Element).getBoundingClientRect();
export const bar = () => (document.querySelector('.bottom') as Element).getBoundingClientRect();
export const opener = (part: Part, side: 'sound' | 'lane' = 'sound') =>
  document.querySelector(`[data-focus-key="${side}-${part}"]`) as HTMLElement;

/** Once nothing on the page moves. */
export async function still(): Promise<void> {
  await expect.poll(() => document.querySelector('.part-panel:is(.opening, [inert])')).toBeNull();
}

/** Where all that stays in the page stands in it, whatever its scroll. */
export const places = () =>
  [...document.querySelectorAll('.top, .title, .tile, .message, .lane, .keys, #chord-buttons')].map(
    (each) => Number((each.getBoundingClientRect().top + window.scrollY).toFixed(1)),
  );
