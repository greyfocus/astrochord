<!--
  The stage: the progression and a lane per part on one grid with a column per bar, so that the
  lanes share the tiles' time axis. A long row scrolls sideways here, never the page.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import { PARTS } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import type { Conductor } from './conductor.svelte.js';
  import Keyboard from './Keyboard.svelte';
  import Lane from './Lane.svelte';
  import MoreRow from './MoreRow.svelte';
  import ProgressionRow from './ProgressionRow.svelte';
  import { keyed, tileKey } from './reveal.svelte.js';
  import type { Reveal } from './reveal.svelte.js';
  import { rowChange } from './row-change.js';
  import { shownBar } from './shown-bar.js';
  import { FULL_NOTE, LANE_HINT, positionLabel } from './stage-copy.js';
  import type { Studio } from './studio.svelte.js';
  import { KEYBOARD_TITLE } from './views-copy.js';

  interface Props {
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
    /** Whether a sheet covers the page: the stage then shows the row and one lane at most. */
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

  /** The only lane to show over a sheet: the one the open detail concerns, if any. */
  const pinned = $derived.by((): Part | null => {
    const { detail } = reveal;

    if (detail?.kind === 'part') return detail.part;

    return detail?.kind === 'chord' || detail?.kind === 'progression' ? 'chords' : null;
  });
  const on = $derived<Record<Part, boolean>>({ chords: true, arp: studio.parts.arp.on });

  let scroller = $state<HTMLElement>();
  let chordsBefore = untrack(() => studio.progression);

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
    const now = studio.progression;
    const change = rowChange(chordsBefore, now);

    if (change === 'appended') bringIntoView(now.length - 1);
    else if (change === 'replaced') scroller?.scrollTo({ left: 0 });

    chordsBefore = now;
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
        position={wide ? positionLabel(conductor.currentBar, studio.chords) : ''}
        explaining={reveal.isOpen({ kind: 'progression' })}
        onopen={actions.openChord}
        onexplain={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'progression' }, opener);
        }}
        onplus={toChords}
      />
      {#if full && !covered}
        <p class="hint">{FULL_NOTE}</p>
      {/if}
      <!-- One hint at a time: the chord's first. -->
      {#if bars > 0 && !covered && reveal.tileTapped && !reveal.laneTapped}
        <p class="hint">{LANE_HINT}</p>
      {/if}
      {#each PARTS as part (part)}
        <Lane
          {part}
          sequence={studio.sequence}
          meter={studio.settings.meter}
          position={conductor.position}
          on={on[part]}
          notice={studio.soundNoticeOf[part]}
          expanded={reveal.isOpen({ kind: 'part', part })}
          hidden={covered && pinned !== part}
          onopen={(opener: HTMLElement) => {
            actions.openLane(part, opener);
          }}
        />
      {/each}
    </div>
  </div>
  {#if !wide && !covered && bars > 0}
    <MoreRow
      label={KEYBOARD_TITLE}
      open={studio.keyboardOpen}
      ontoggle={() => {
        studio.setKeyboardOpen(!studio.keyboardOpen);
      }}
    >
      <Keyboard
        sequence={studio.sequence}
        meter={studio.settings.meter}
        bar={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
        position={conductor.position}
        titled={false}
      />
    </MoreRow>
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  .scroll {
    overflow-x: auto;
    /* Room for focus and selection outlines, which the scrolling would cut off. */
    padding: var(--space-xs);
    margin: calc(-1 * var(--space-xs));
  }

  /* As wide as its widest tile needs, in every column, so the columns stay equal. */
  .grid {
    --column-gap: var(--space-xs);
    display: grid;
    gap: var(--space-s) var(--column-gap);
    min-width: max-content;
  }

  /* Every pixel over the sheet counts. */
  :global(main.short) .grid {
    row-gap: var(--space-xs);
  }

  /* The lines between the row and the lanes stay in view while a long row scrolls. */
  p {
    grid-column: 1 / -1;
    justify-self: start;
    position: sticky;
    left: 0;
    margin: 0;
  }
</style>
