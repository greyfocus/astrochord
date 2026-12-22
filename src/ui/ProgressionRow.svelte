<!--
  The progression's title with Explain, a tile per chord and the + tile. It has no box of its
  own: its parts are placed on the stage's grid, a column per bar.
-->
<script lang="ts">
  import type { Chord } from '$core/harmony';
  import { displayName } from '$core/theory';

  import { chordLabel } from './chord-label.js';
  import { PLUS_KEY, tileKey } from './reveal.svelte.js';
  import {
    EMPTY_ROW_NOTE,
    EXPLAIN_BUTTON_LABEL,
    PLUS_TILE_LABEL,
    PROGRESSION_TITLE,
    TILE_HINT,
  } from './stage-copy.js';

  const SEPARATOR = ' · ';

  interface Props {
    chords: readonly Chord[];
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The index of the chord whose card is open, or null. */
    selected: number | null;
    full: boolean;
    showHint: boolean;
    /** Said beside the title; empty when it shows elsewhere. */
    position: string;
    /** Whether Explain's card is open. */
    explaining: boolean;
    onopen: (index: number, opener: HTMLElement) => void;
    onexplain: (opener: HTMLElement) => void;
    onplus: () => void;
  }

  const {
    chords,
    current,
    selected,
    full,
    showHint,
    position,
    explaining,
    onopen,
    onexplain,
    onplus,
  }: Props = $props();
</script>

<div class="title">
  <h2 id="progression-title" tabindex="-1">{PROGRESSION_TITLE}</h2>
  <button
    type="button"
    class="choice explain"
    data-focus-key="explain"
    aria-label={EXPLAIN_BUTTON_LABEL}
    aria-expanded={explaining}
    onclick={(event) => {
      onexplain(event.currentTarget);
    }}
  >
    ⓘ
  </button>
  {#if position !== ''}<p class="position">{position}</p>{/if}
</div>
{#if chords.length > 0}
  <ol style:grid-column="1 / span {chords.length}">
    {#each chords as chord, index (index)}
      <li aria-current={current === index ? 'true' : undefined}>
        <button
          type="button"
          class="tile"
          class:current={current === index}
          data-focus-key={tileKey(index)}
          aria-label="{chordLabel(chord)}, chord {index + 1}"
          aria-expanded={selected === index}
          data-function={chord.harmonicFunction}
          data-borrowed={chord.ref.borrowed ? '' : undefined}
          onclick={(event) => {
            onopen(index, event.currentTarget);
          }}
        >
          <!-- One run of text, "C · I", shown on two lines. -->
          <span>{displayName(chord.symbol)}</span><span class="dot">{SEPARATOR}</span><span
            class="numeral"
          >
            {displayName(chord.roman)}
          </span>
        </button>
      </li>
    {/each}
  </ol>
{/if}
{#if !full}
  <button
    type="button"
    class="choice plus"
    data-focus-key={PLUS_KEY}
    aria-label={PLUS_TILE_LABEL}
    onclick={onplus}
  >
    +
  </button>
{/if}
{#if chords.length === 0}
  <p class="hint">{EMPTY_ROW_NOTE}</p>
{:else if showHint}
  <p class="hint">{TILE_HINT}</p>
{/if}

<style>
  /* The title and hints stay in view while a long row scrolls sideways under them. */
  .title,
  p {
    grid-column: 1 / -1;
    justify-self: start;
    position: sticky;
    left: 0;
    margin: 0;
  }

  .title {
    display: flex;
    align-items: center;
    gap: var(--space-s);
  }

  h2 {
    margin: 0;
  }

  /*
   * A short window has room over a sheet for the tiles and a lane only. The heading stays, unseen,
   * for where focus goes when nothing else can take it.
   */
  :global(main.short) .title {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  :global(main.short) .explain,
  :global(main.short) .hint {
    display: none;
  }

  :global(main.short) .tile {
    padding-block: 0;
  }

  .explain[aria-expanded='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  ol {
    display: grid;
    grid-template-columns: subgrid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
  }

  .tile {
    /* Holds the hidden dot, which would otherwise widen the page from a scrolled tile. */
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-target);
    min-height: var(--touch-target);
    padding: var(--space-xs);
    border: var(--control-border);
    border-left: var(--function-border) solid var(--function);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    font: inherit;
    white-space: nowrap;
  }

  .dot {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .numeral {
    font-size: var(--small-text);
    color: var(--muted);
  }

  .tile.current {
    border-top-color: var(--accent);
    border-right-color: var(--accent);
    border-bottom-color: var(--accent);
    background: var(--accent-bg);
  }

  .tile[aria-expanded='true'] {
    outline: var(--marker-width) solid var(--selected);
  }

  /* After the selected outline: focus shows on an open tile too. */
  .tile:focus-visible {
    outline: calc(2 * var(--marker-width)) double var(--text);
  }

  .tile[data-borrowed] {
    border-style: dashed;
  }

  .plus {
    padding: 0;
  }
</style>
