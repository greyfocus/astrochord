<!-- One kept loop: its name, or the field that renames it, what is in it and what to do with it. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { PARTS } from '$core/arrangement';
  import { resolveChords } from '$core/harmony';
  import { cleanName } from '$core/names';
  import { displayName } from '$core/theory';
  import type { KeptLoop } from '$state/loops';
  import { keyOf } from '$state/settings';

  import {
    CANCEL_LABEL,
    DELETE_LABEL,
    loopLine,
    newNameFor,
    OPEN_LABEL,
    OPEN_NOW_LABEL,
    RENAME_LABEL,
    SAVE_NAME_LABEL,
  } from './loops-copy.js';
  import { LANE_NAMES } from './part-copy.js';
  import { loopKey } from './reveal.svelte.js';
  import { composing } from './shortcuts.js';

  interface Props {
    loop: KeptLoop;
    /** Whether it equals the working loop. */
    openNow: boolean;
    /** What is in the field while renaming, else null. */
    draft: string | null;
    /** Starts renaming or takes what is typed; null cancels. */
    ondraft: (name: string | null) => void;
    onopen: () => void;
    /** Whether the name was saved. */
    onrename: (name: string) => boolean;
    ondelete: () => void;
  }

  const { loop, openNow, draft, ondraft, onopen, onrename, ondelete }: Props = $props();

  let renameButton = $state<HTMLButtonElement>();
  /** Set by Rename alone: a field built anew, as a tablet turns, must not take the focus. */
  let asked = false;

  const clean = $derived(draft === null ? null : cleanName(draft));
  const key = $derived(keyOf(loop.content.settings));
  const chords = $derived(
    resolveChords(key, loop.content.progression)
      .map(({ symbol }) => displayName(symbol))
      .join(' · '),
  );
  const summary = $derived.by(() => {
    const on = PARTS.filter((part) => loop.content.parts[part].on).map((part) => LANE_NAMES[part]);
    const line = loopLine(loop.content.settings, key);

    return on.length === 0 ? line : `${line} · ${on.join(', ')}`;
  });
  const openLabel = $derived(openNow ? OPEN_NOW_LABEL : OPEN_LABEL);

  /** A button's name ends with the loop's, to tell it from the other rows'. */
  const named = (label: string): string => `${label} ${loop.name}`;

  function selected(input: HTMLInputElement): void {
    if (!asked) return;

    asked = false;
    input.focus();
    input.select();
  }

  async function endRename(): Promise<void> {
    ondraft(null);
    await tick();
    renameButton?.focus();
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();

    // Where the name could not be saved, what was typed stays.
    if (clean !== null && onrename(clean)) void endRename();
  }

  /** Cancels, unless an input method takes the key to drop what it is composing. */
  function escape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || composing(event)) return;

    event.preventDefault();
    void endRename();
  }
</script>

<li>
  {#if draft === null}
    <h3 tabindex="-1" data-focus-key={loopKey(loop.id)}>{loop.name}</h3>
  {:else}
    <!-- Escape from any of its controls cancels. -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <form onsubmit={submit} onkeydown={escape}>
      <input
        type="text"
        autocomplete="off"
        aria-label={newNameFor(loop.name)}
        value={draft}
        oninput={(event) => {
          ondraft(event.currentTarget.value);
        }}
        {@attach selected}
      />
      <button
        type="submit"
        class="choice"
        disabled={clean === null}
        aria-label={named(SAVE_NAME_LABEL)}
      >
        {SAVE_NAME_LABEL}
      </button>
      <button
        type="button"
        class="choice"
        aria-label={named(CANCEL_LABEL)}
        onclick={() => void endRename()}
      >
        {CANCEL_LABEL}
      </button>
    </form>
  {/if}
  <p class="chords">{chords}</p>
  <p class="summary">{summary}</p>
  {#if draft === null}
    <div class="actions">
      <!-- Not disabled, which would drop its focus as the loop opens. -->
      <button
        type="button"
        class="choice"
        aria-disabled={openNow}
        aria-label={named(openLabel)}
        onclick={() => {
          if (!openNow) onopen();
        }}
      >
        {openLabel}
      </button>
      <button
        bind:this={renameButton}
        type="button"
        class="choice"
        aria-label={named(RENAME_LABEL)}
        onclick={() => {
          asked = true;
          ondraft(loop.name);
        }}
      >
        {RENAME_LABEL}
      </button>
      <button type="button" class="choice" aria-label={named(DELETE_LABEL)} onclick={ondelete}>
        {DELETE_LABEL}
      </button>
    </div>
  {/if}
</li>

<style>
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    padding: var(--space-s);
    border: var(--control-border);
    border-radius: var(--radius);
  }

  h3,
  p {
    margin: 0;
  }

  h3 {
    font-size: var(--body-text);
    overflow-wrap: anywhere;
  }

  .chords {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .summary {
    font-size: var(--small-text);
    color: var(--muted);
  }

  .actions,
  form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  /* The buttons stand apart from the text beside them. */
  .actions {
    margin-top: var(--space-xs);
  }

  form {
    margin-bottom: var(--space-xs);
  }

  input {
    box-sizing: border-box;
    width: 100%;
    min-height: var(--touch-target);
    padding: var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: var(--body-text);
  }

  /* Closer than elsewhere, so that the three stand in one line on the narrowest phone. */
  .actions button {
    padding-inline: var(--space-s);
  }

  button[aria-disabled='true'] {
    opacity: var(--disabled-opacity);
  }
</style>
