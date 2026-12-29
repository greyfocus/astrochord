import { tick, untrack } from 'svelte';

import type { Reveal } from './reveal.svelte.js';

/**
 * A change of layout builds some controls anew: focus on one of them moves to its counterpart.
 * Called while a component is set up.
 */
export function keepFocus(wide: () => boolean, reveal: () => Reveal): void {
  let builtWide = untrack(wide);

  $effect.pre(() => {
    if (wide() === builtWide) return;

    builtWide = wide();

    const focused = document.activeElement;

    // The detail looks after focus inside it.
    if (!(focused instanceof HTMLElement) || focused === document.body) return;

    if (focused.closest('[data-pane="right"]') !== null) return;

    void tick().then(() => {
      if (!focused.isConnected) reveal().refocus(focused);
    });
  });
}
