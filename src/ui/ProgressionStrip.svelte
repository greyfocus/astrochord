<script lang="ts">
  import type { Chord } from '$core/harmony';

  import { chordLabel } from './chord-label.js';

  interface Props {
    chords: readonly Chord[];
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The index of the chord chosen for moving or removing, or null. */
    selected: number | null;
    full: boolean;
    onselect: (index: number | null) => void;
    onremove: (index: number) => void;
    onmove: (from: number, to: number) => void;
    onclear: () => void;
  }

  const { chords, current, selected, full, onselect, onremove, onmove, onclear }: Props = $props();
  const chosen = $derived(selected === null ? undefined : chords[selected]);
</script>

<section aria-labelledby="progression-title">
  <h2 id="progression-title" tabindex="-1">Your progression</h2>
  {#if chords.length === 0}
    <p class="note">Tap a chord to start.</p>
  {:else}
    <ol>
      {#each chords as chord, index (index)}
        <li aria-current={current === index ? 'true' : undefined}>
          <button
            type="button"
            class="chip"
            class:current={current === index}
            aria-label="{chordLabel(chord)}, chord {index + 1}"
            aria-pressed={selected === index}
            data-function={chord.harmonicFunction}
            data-borrowed={chord.ref.borrowed ? '' : undefined}
            onclick={() => {
              onselect(selected === index ? null : index);
            }}
          >
            {chordLabel(chord)}
          </button>
        </li>
      {/each}
    </ol>
    <p class="hint">
      Tap a chord in your progression to move or remove it, or to explore where it can go next.
    </p>
    {#if selected !== null && chosen !== undefined}
      <div class="actions">
        <button
          type="button"
          aria-label="Move {chordLabel(chosen)} earlier"
          disabled={selected === 0}
          onclick={() => {
            onmove(selected, selected - 1);
          }}
        >
          Move earlier
        </button>
        <button
          type="button"
          aria-label="Move {chordLabel(chosen)} later"
          disabled={selected === chords.length - 1}
          onclick={() => {
            onmove(selected, selected + 1);
          }}
        >
          Move later
        </button>
        <button
          type="button"
          aria-label="Remove {chordLabel(chosen)}, chord {selected + 1}"
          onclick={() => {
            onremove(selected);
          }}
        >
          Remove
        </button>
      </div>
    {/if}
    <button type="button" class="clear" onclick={onclear}>Clear</button>
  {/if}
  {#if full}
    <p class="note">Eight chords is the most.</p>
  {/if}
</section>

<style>
  .note {
    margin: var(--space-s) 0;
    font-size: var(--small-text);
    color: var(--muted);
  }

  ol,
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    margin: 0 0 var(--space-m);
    padding: 0;
    list-style: none;
  }

  button {
    min-width: var(--touch-target);
    min-height: var(--touch-target);
    padding: var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    font: inherit;
  }

  button:disabled {
    opacity: var(--disabled-opacity);
  }

  .chip.current {
    border-top-color: var(--accent);
    border-right-color: var(--accent);
    border-bottom-color: var(--accent);
    background: var(--accent-bg);
  }

  .chip[aria-pressed='true'] {
    outline: var(--marker-width) solid var(--selected);
  }

  button[data-function] {
    border-left: var(--function-border) solid var(--function);
  }

  button[data-borrowed] {
    border-style: dashed;
  }
</style>
