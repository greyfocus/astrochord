<!--
  The stage: the progression on a grid with a column per bar, so that what shows under the
  tiles shares their time axis. A long row scrolls sideways here, never the page.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import type { Conductor } from './conductor.svelte.js';
  import ProgressionRow from './ProgressionRow.svelte';
  import { keyed, tileKey } from './reveal.svelte.js';
  import type { Reveal } from './reveal.svelte.js';
  import { FULL_NOTE, positionLabel } from './stage-copy.js';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
    /** Whether a sheet covers the page: the stage then shows only the row. */
    covered: boolean;
  }

  const { studio, conductor, actions, reveal, wide, covered }: Props = $props();

  const bars = $derived(studio.chords.length);
  const full = $derived(isFull(studio.progression));
  const columns = $derived.by(() => {
    // With no bar there is only the + tile; the second column widens the grid for the note under it.
    if (bars === 0) return 'var(--touch-target) minmax(0, 1fr)';

    const tiles = `repeat(${String(bars)}, minmax(var(--touch-target), 1fr))`;

    return full ? tiles : `${tiles} var(--touch-target)`;
  });

  let scroller = $state<HTMLElement>();
  let barsBefore = untrack(() => bars);

  /** Scrolls the row sideways, never the page, until this chord's tile is in view. */
  function bringIntoView(index: number | null): void {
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

  // One effect each, so only what changed is brought in: a chord added at the end,
  // the open card's chord (moved or added from it), the playing one.
  $effect(() => {
    if (bars === barsBefore + 1) bringIntoView(bars - 1);

    barsBefore = bars;
  });
  $effect(() => {
    bringIntoView(studio.selected);
  });
  $effect(() => {
    bringIntoView(conductor.currentBar);
  });

  /** To the chord buttons: compact scrolls to them, wide, where they show, focuses the first. */
  async function toChords(): Promise<void> {
    const buttons = document.getElementById('chord-buttons');

    if (wide) {
      buttons?.querySelector<HTMLElement>('button[data-function]')?.focus();

      return;
    }

    actions.closeDetail();
    await tick();
    // Not at all when they are in view already, so the progression stays.
    buttons?.scrollIntoView({ block: 'nearest' });
  }
</script>

<section aria-labelledby="progression-title">
  <div class="scroll" bind:this={scroller}>
    <div class="grid" style:grid-template-columns={columns}>
      <ProgressionRow
        chords={studio.chords}
        current={conductor.currentBar}
        selected={studio.selected}
        {full}
        showHint={!covered && !reveal.tileTapped}
        explaining={reveal.isOpen({ kind: 'progression' })}
        onopen={actions.openChord}
        onexplain={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'progression' }, opener);
        }}
        onplus={toChords}
      />
    </div>
  </div>
  {#if wide && bars > 0}
    <p class="position">{positionLabel(conductor.currentBar, studio.chords)}</p>
  {/if}
  {#if full && !covered}
    <p class="hint">{FULL_NOTE}</p>
  {/if}
</section>

<style>
  .scroll {
    overflow-x: auto;
    /* Room for focus and selection outlines, which the scrolling would cut off. */
    padding: var(--space-xs);
    margin: calc(-1 * var(--space-xs));
  }

  /* As wide as its widest tile needs, in every column, so the columns stay equal. */
  .grid {
    display: grid;
    gap: var(--space-s) var(--space-xs);
    min-width: max-content;
  }

  .position {
    margin: var(--space-s) 0 0;
  }
</style>
