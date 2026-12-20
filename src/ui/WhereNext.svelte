<script lang="ts">
  import { MOVE_GROUPS } from '$core/harmony';
  import type { Chord, ChordRef, Key, Move, MoveGroup } from '$core/harmony';

  import { chordLabel } from './chord-label.js';
  import ChordKeyboard from './ChordKeyboard.svelte';
  import {
    GROUP_TEXT,
    NO_SUGGESTIONS,
    WHERE_NEXT_HINT,
    addLabel,
    hearLabel,
    reasonOf,
  } from './explorer-copy.js';
  import { PAIR_LEGEND, pairKeys, suggestionKey } from './pair.js';
  import type { PairView } from './pair.js';

  interface Props {
    key: Key;
    /** The explored chord. */
    from: Chord;
    next: Readonly<Record<MoveGroup, readonly Move[]>>;
    full: boolean;
    /** The pair last heard, or null; it shows under the suggestion it names. */
    pair: PairView | null;
    onadd: (ref: ChordRef) => void;
    onhear: (to: Chord) => void;
  }

  /** Ties each group's title to its list. */
  const id = $props.id();

  const { key, from, next, full, pair, onadd, onhear }: Props = $props();
</script>

{#snippet pairBlock(view: PairView)}
  {@const shown = pairKeys(view.voicings)}
  <div class="pair">
    <p class="caption">{view.caption}</p>
    <ChordKeyboard pitches={shown.pitches} marks={shown.marks} label={shown.label} />
    <ul class="legend">
      {#each PAIR_LEGEND as { role, title } (role)}
        <li><span class="swatch" data-role={role}></span>{title}</li>
      {/each}
    </ul>
  </div>
{/snippet}

<p class="hint">{WHERE_NEXT_HINT}</p>
{#each MOVE_GROUPS as group (group)}
  <p class="group" id="{id}-{group}">{GROUP_TEXT[group]}</p>
  {#if next[group].length === 0}
    <p class="hint">{NO_SUGGESTIONS}</p>
  {:else}
    <ul class="suggestions" aria-labelledby="{id}-{group}">
      {#each next[group] as move (suggestionKey(move.to))}
        <li>
          <div class="buttons">
            <button
              type="button"
              class="choice"
              aria-label={addLabel(from, move.to)}
              disabled={full}
              onclick={() => {
                onadd(move.to.ref);
              }}
            >
              {chordLabel(move.to)}
            </button>
            <button
              type="button"
              class="choice"
              aria-label={hearLabel(from, move.to)}
              onclick={() => {
                onhear(move.to);
              }}
            >
              Hear the pair
            </button>
          </div>
          <p class="hint">{reasonOf(key, move)}</p>
          {#if pair?.toKey === suggestionKey(move.to)}{@render pairBlock(pair)}{/if}
        </li>
      {/each}
    </ul>
  {/if}
{/each}

<style>
  .group {
    margin: var(--space-s) 0 0;
    font-size: var(--body-text);
    font-weight: bold;
  }

  .suggestions,
  .legend {
    display: flex;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .suggestions {
    flex-direction: column;
    gap: var(--space-s);
  }

  .legend {
    flex-wrap: wrap;
    gap: var(--space-m);
    font-size: var(--small-text);
    color: var(--muted);
  }

  .legend li {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  .pair {
    margin-top: var(--space-s);
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  .caption {
    margin: 0;
  }

  .swatch {
    box-sizing: border-box;
    width: var(--swatch-size);
    height: var(--swatch-size);
    border: var(--marker-width) solid transparent;
    border-radius: var(--space-xs);
  }

  .swatch[data-role='arrive'] {
    background: var(--pair-arrive);
  }

  .swatch[data-role='stay'] {
    border-color: var(--white-key);
    background: var(--pair-stay);
  }

  .swatch[data-role='leave'] {
    border-color: var(--pair-leave);
  }
</style>
