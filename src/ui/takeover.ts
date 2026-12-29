import type { Conductor } from './conductor.svelte.js';
import type { Reveal } from './reveal.svelte.js';
import type { SoundChooser } from './sound-chooser.svelte.js';
import type { Studio } from './studio.svelte.js';

/** What every replacement of the loop does: apply it, say so on the stage and hand it over. */
export class Takeover {
  constructor(
    private readonly studio: Studio,
    private readonly conductor: Conductor,
    private readonly reveal: Reveal,
    private readonly chooser: Pick<SoundChooser, 'forgetAll'>,
  ) {}

  /** Drops the parts' downloads, applies, says `line` on the stage and hands the loop over. */
  run(apply: () => boolean, line: () => string): void {
    // A sound still loading must not replace the new loop's.
    this.chooser.forgetAll();

    if (apply()) {
      this.announce(line());
      this.conductor.loopReplaced();
    }

    this.followSelection();
  }

  /** The selected chord is the open chord card: after a change, neither stays without the other. */
  followSelection(): void {
    const { keptBar } = this.reveal;

    // A bar that no longer exists is not brought back by chords added later.
    if (keptBar !== null && keptBar >= this.studio.progression.length) this.reveal.keptBar = null;

    if (this.reveal.detail?.kind !== 'chord') this.studio.select(null);
    else if (this.studio.selected === null) this.reveal.detail = null;
  }

  /** Has the stage say this, for as long as what was just applied stays. */
  announce(text: string): void {
    const { undoPoint: point, settings, parts } = this.studio;

    this.reveal.loaded = point === null ? null : { text, point, settings, parts };
  }
}
