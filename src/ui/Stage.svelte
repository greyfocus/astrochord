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
  import { loadedPreset, UNDO_TEXT } from './preset-copy.js';
  import ProgressionRow from './ProgressionRow.svelte';
  import { keyed, tileKey } from './reveal.svelte.js';
  import type { Reveal } from './reveal.svelte.js';
  import { rowChange } from './row-change.js';
  import { shownBar } from './shown-bar.js';
  import { LANE_HINT, positionLabel, TILE_HINT } from './stage-copy.js';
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

  /** The columns of an empty stage: three tiles' width for what to start from. */
  const START_TILES = 3;

  const bars = $derived(studio.chords.length);
  const full = $derived(isFull(studio.progression));
  const columns = $derived.by(() => {
    const tiles = `repeat(${String(bars || START_TILES)}, minmax(var(--touch-target), 1fr))`;

    return full || bars === 0 ? tiles : `${tiles} var(--touch-target)`;
  });

  /** The only lane to show over a sheet: the one the open detail concerns, if any. */
  const pinned = $derived.by((): Part | null => {
    const { detail } = reveal;

    if (detail?.kind === 'part') return detail.part;

    return detail?.kind === 'chord' || detail?.kind === 'progression' ? 'chords' : null;
  });
  const on = $derived<Record<Part, boolean>>({ chords: true, arp: studio.parts.arp.on });

  /** The preset just loaded, until the next change of the progression, settings or parts. */
  const loaded = $derived(
    reveal.loaded !== null &&
      studio.undoPoint === reveal.loaded.point &&
      studio.settings === reveal.loaded.settings &&
      studio.parts === reveal.loaded.parts
      ? reveal.loaded.preset
      : null,
  );
  /** Each hint until what it names is tapped; none over a loaded preset or behind a sheet. */
  const hint = $derived.by(() => {
    if (covered || loaded !== null) return '';

    const hints = [reveal.tileTapped ? '' : TILE_HINT, reveal.laneTapped ? '' : LANE_HINT];

    return hints.filter((each) => each !== '').join(' ');
  });

  let scroller = $state<HTMLElement>();
  /** What shows of a long row, padding included: the message line is as wide as that. */
  let viewWidth = $state(0);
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
    // The chords, not only the progression: a new scale renames them, which moves their tiles.
    const count = studio.chords.length;
    const change = rowChange(chordsBefore, now);

    chordsBefore = now;

    if (change === 'appended') bringIntoView(count - 1);
    else if (change === 'replaced') scroller?.scrollTo({ left: 0 });
    else
      untrack(() => {
        bringIntoView(studio.selected ?? conductor.currentBar);
      });
  });
  $effect(() => {
    bringIntoView(studio.selected);
  });
  $effect(() => {
    bringIntoView(conductor.currentBar);
  });

  /** Undo's own line goes with it, and so does the empty row's button: the heading takes focus. */
  function undoLoad(): void {
    actions.undo();
    reveal.focusProgression();
  }

  async function roll(): Promise<void> {
    actions.rollProgression();
    await tick();
    reveal.focusProgression();
  }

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
  <div class="scroll" bind:this={scroller} bind:clientWidth={viewWidth}>
    <div class="grid" style:grid-template-columns={columns} style:--view-width="{viewWidth}px">
      <ProgressionRow
        chords={studio.chords}
        current={conductor.currentBar}
        selected={studio.selected}
        {full}
        explaining={reveal.isOpen({ kind: 'progression' })}
        onopen={actions.openChord}
        onexplain={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'progression' }, opener);
        }}
        choosingPreset={reveal.isOpen({ kind: 'presets' })}
        onpreset={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'presets' }, opener);
        }}
        onroll={roll}
        onplus={toChords}
      />
      <!--
        One line of constant height, so that nothing under it moves as its text comes and goes.
        Always on the page, so that its status region is there before it has anything to say.
        A short window over a sheet keeps it only beside the presets that loaded one.
      -->
      <div
        class="message"
        class:visually-hidden={bars === 0 || (covered && loaded === null)}
        class:aside={covered && reveal.detail?.kind !== 'presets'}
      >
        <p role="status">{loaded === null ? '' : loadedPreset(loaded.name)}</p>
        {#if loaded !== null}
          <button type="button" class="choice" onclick={undoLoad}>{UNDO_TEXT}</button>
        {:else if bars > 0 && hint !== ''}
          <p>{hint}</p>
        {/if}
        <!-- A loaded preset's line leaves it no room at 1024 wide. -->
        {#if wide && bars > 0 && loaded === null}
          <p class="position">{positionLabel(conductor.currentBar, studio.chords)}</p>
        {/if}
      </div>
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
  {#if !wide && !covered}
    <!--
      With no chord the row is unseen but keeps its place, open or shut, so that the first chord
      moves nothing under the stage.
    -->
    <div class:unseen={bars === 0}>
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
    </div>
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
    --tile-height: 3rem;
    display: grid;
    gap: var(--stage-gap, var(--space-s)) var(--column-gap);
    min-width: max-content;
  }

  /*
   * In view while a long row scrolls, and as wide as what shows of it. Not a container query
   * unit: with one, WebKit lays the page out half-updated when a sheet closes, and scrolls it.
   */
  .message:not(.visually-hidden) {
    grid-column: 1 / -1;
    position: sticky;
    left: 0;
    display: flex;
    align-items: center;
    width: calc(var(--view-width) - 2 * var(--space-xs));
    height: var(--touch-target);
    font-size: var(--small-text);
    line-height: 1.25;
  }

  .message p {
    min-width: 0;
    margin: 0;
  }

  .message button {
    flex-shrink: 0;
    margin-left: var(--space-s);
  }

  .message .position {
    flex-shrink: 0;
    margin-left: auto;
    padding-left: var(--space-s);
    white-space: nowrap;
  }

  .unseen {
    visibility: hidden;
  }

  :global(main.short) .message.aside {
    display: none;
  }
</style>
