import type { Progression } from '$state/progression';

import { afterFrame } from './after-frame.js';
import { rowChange } from './row-change.js';

/**
 * Part of what the page shows, drawn a frame late when other chords replace the progression: until
 * then it stays as it was. Nearly all of the page then changes, too much for the task that also
 * draws an idea and starts it in the player: that task would hold up the notes to come. Replaced is
 * what `rowChange` calls so, a new scale that makes a borrowed chord its own included. Any other
 * edit of the chords is drawn at once and ends the wait. One that leaves the chords alone is drawn
 * at once too, but at the end of the wait if it comes during one.
 */
export class HeldView<T extends object> {
  readonly shown: T;
  private held: T | null = $state.raw(null);

  /** Whether what is shown is still of the chords before: a tap on it would mean those. */
  get holding(): boolean {
    return this.held !== null;
  }

  /** Made as a component is: it ends with it. `now` is read again whenever what it reads changes. */
  constructor(progression: () => Progression, now: () => T) {
    this.shown = $derived(this.held ?? now());

    let chords: Progression = [];
    let last: T | null = null;

    // Before the page is updated, so that what is held is never drawn anew in the same task.
    $effect.pre(() => {
      const replaced = rowChange(chords, progression()) === 'replaced';

      chords = progression();
      this.held = replaced ? last : null;

      return replaced
        ? afterFrame(() => {
            this.held = null;
          })
        : undefined;
    });
    $effect(() => {
      last = this.shown;
    });
  }
}
