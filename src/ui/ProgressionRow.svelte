<!--
  The progression's title with Explain and the + button, and a tile per chord; with no chord,
  what to start from instead. It has no box of its own: its parts are placed on the stage's
  grid, a column per bar.
-->
<script lang="ts">
  import type { Chord } from '$core/harmony';
  import { displayName } from '$core/theory';

  import { chordLabel } from './chord-label.js';
  import { EXPLAIN_KEY, PLUS_KEY, tileKey } from './reveal.svelte.js';
  import { EXPLAIN_BUTTON_LABEL, PLUS_LABEL, PROGRESSION_TITLE } from './stage-copy.js';
  import StartHere from './StartHere.svelte';

  const SEPARATOR = ' · ';

  interface Props {
    chords: readonly Chord[];
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The index of the chord whose card is open, or null. */
    selected: number | null;
    full: boolean;
    /** Whether a part's panel covers it. */
    inert: boolean;
    /** Whether Explain's card is open. */
    explaining: boolean;
    /** Whether the presets are open. */
    choosingPreset: boolean;
    onpreset: (opener: HTMLElement) => void;
    onidea: () => void;
    onopen: (index: number, opener: HTMLElement) => void;
    onexplain: (opener: HTMLElement) => void;
    onplus: () => void;
  }

  const {
    chords,
    current,
    selected,
    full,
    inert,
    explaining,
    choosingPreset,
    onpreset,
    onidea,
    onopen,
    onexplain,
    onplus,
  }: Props = $props();
</script>

<div class="title" {inert}>
  <h2 id="progression-title" tabindex="-1">{PROGRESSION_TITLE}</h2>
  <button
    type="button"
    class="choice opens plain"
    data-focus-key={EXPLAIN_KEY}
    aria-label={EXPLAIN_BUTTON_LABEL}
    aria-expanded={explaining}
    onclick={(event) => {
      onexplain(event.currentTarget);
    }}
  >
    ⓘ
  </button>
  {#if chords.length > 0 && !full}
    <button
      type="button"
      class="choice plain plus"
      data-focus-key={PLUS_KEY}
      aria-label={PLUS_LABEL}
      onclick={onplus}
    >
      +
    </button>
  {/if}
</div>
{#if chords.length === 0}
  <StartHere {inert} {choosingPreset} {onpreset} {onidea} />
{:else}
  <ol {inert} style:grid-column="1 / span {chords.length}">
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
          <span>{displayName(chord.symbol)}</span><span class="visually-hidden">
            {SEPARATOR}
          </span><span class="numeral">
            {displayName(chord.roman)}
          </span>
        </button>
      </li>
    {/each}
  </ol>
{/if}

<style>
  /*
   * The title stays in view, over the fades, while a long row scrolls sideways under it, as wide
   * as what shows.
   */
  .title {
    grid-column: 1 / -1;
    position: sticky;
    left: 0;
    z-index: 1;
    width: calc(var(--view-width) - 2 * var(--space-xs));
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

  /* At the end of the line, so that the tiles and the lanes have the whole width. */
  .plus {
    margin-left: auto;
  }

  :global(main.short) .title button {
    display: none;
  }

  :global(main.short) .tile {
    min-height: var(--touch-target);
    padding-block: 0;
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
    min-height: var(--tile-height);
    padding: var(--space-xs);
    border: var(--control-border);
    border-left: var(--function-border) solid var(--function);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    font: inherit;
    white-space: nowrap;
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
    /* The function colour stays whole; dashes would break it up in WebKit. */
    border-left-style: solid;
  }

  .plus {
    padding: 0;
    font-size: 1.5rem;
    /* Its sign ends where the last tile does. */
    text-align: right;
  }
</style>
