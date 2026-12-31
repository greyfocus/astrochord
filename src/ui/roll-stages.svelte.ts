/** When each piece of the large roll is made. */
import type { Part } from '$core/arrangement';

import { afterFrame } from './after-frame.js';

/**
 * The dialog opens first, then the drawing is made, then the list of the notes, each in its own
 * task, and another part's list comes after its drawing too: all at once, a long fast loop holds
 * up the player for longer than it hands over ahead. Made while its component is set up.
 */
export class RollStages {
  opened = $state(false);
  /** The part whose notes are listed. */
  listed = $state<Part | null>(null);

  constructor(part: () => Part) {
    $effect(() => {
      if (!this.opened) {
        return afterFrame(() => {
          this.opened = true;
        });
      }

      const next = part();

      if (this.listed === next) return;

      // Forgotten at once, so that a quick switch there and back lists it afresh too.
      this.listed = null;

      return afterFrame(() => {
        this.listed = next;
      });
    });
  }
}
