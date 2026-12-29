<!-- Your loops: the save button, what was just done, the kept loops and how to keep them safe. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { afterFrame } from './after-frame.js';
  import BackupRow from './BackupRow.svelte';
  import LoopRow from './LoopRow.svelte';
  import type { LoopShelf } from './loop-shelf.svelte.js';
  import {
    ADD_CHORD_FIRST,
    DAMAGED_LIST,
    deletedLine,
    KEPT_HINT,
    NEWER_LIST,
    NO_LOOPS,
    savedAs,
    SAVE_LOOP_LABEL,
    unreadableLine,
  } from './loops-copy.js';
  import { UNDO_TEXT } from './preset-copy.js';
  import { keyed, loopKey } from './reveal.svelte.js';

  interface Props {
    shelf: LoopShelf;
    /** Whether the loop has no chord, so that there is nothing to save. */
    empty: boolean;
    /** Takes the focus when what had it turns out to be gone. */
    onfocusheading: () => void;
  }

  const { shelf, empty, onfocusheading }: Props = $props();
  const id = $props.id();

  const NOT_READY = { newer: NEWER_LIST, damaged: DAMAGED_LIST };

  /** A status region that arrives with its text is not read: each is filled a frame later. */
  let mounted = $state(false);
  let undoButton = $state<HTMLButtonElement>();
  let notice = $state<HTMLElement>();
  /** What the notice's region holds now. */
  let words = $state('');

  const saved = $derived.by(() => {
    if (empty) return ADD_CHORD_FIRST;

    return shelf.current === null ? '' : savedAs(shelf.current.name);
  });

  const unready = $derived(mounted && shelf.status !== 'ready' ? NOT_READY[shelf.status] : '');

  $effect(() => {
    const frame = requestAnimationFrame(() => {
      mounted = true;
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  });

  /** A new one each time something is said, even the same words again. */
  const saying = $derived({ times: shelf.timesSaid, words: shelf.notice ?? '' });

  /**
   * The region is emptied and filled once that has been drawn, on arriving and at each saying,
   * so that the same words are announced again.
   */
  $effect(() => {
    const next = saying.words;

    words = '';

    return afterFrame(() => {
      words = next;
    });
  });

  async function focusLoop(loop: string): Promise<void> {
    await tick();
    keyed(loopKey(loop))?.focus();
  }

  /** The notice is at the top, which a short screen may have scrolled away. */
  async function showNotice(): Promise<void> {
    await tick();
    // Queued after the region's own filling, so that there are words to bring into view.
    await new Promise<void>((resolve) => void afterFrame(resolve));
    await tick();
    notice?.scrollIntoView({ block: 'nearest' });
  }

  async function save(): Promise<void> {
    const loop = shelf.save();

    if (loop !== null) return focusLoop(loop);

    if (shelf.canSave) return showNotice();

    // A newer list has come: the button is disabled, and cannot keep the focus.
    await tick();
    onfocusheading();
  }

  function putBack(): void {
    const loop = shelf.putBack();

    void (loop === null ? showNotice() : focusLoop(loop));
  }

  /** A change that failed may have found the loop deleted elsewhere, and its row with it. */
  async function failed(loop: string): Promise<void> {
    if (shelf.loops.some(({ id }) => id === loop)) return showNotice();

    await tick();
    onfocusheading();
  }

  function rename(loop: string, name: string): boolean {
    const done = shelf.rename(loop, name);

    if (!done) void failed(loop);

    return done;
  }

  /** The button that was pressed goes with its row: the Undo takes its focus. */
  async function remove(loop: string): Promise<void> {
    if (!shelf.delete(loop)) {
      await failed(loop);

      return;
    }

    await tick();
    undoButton?.focus();
  }
</script>

<div class="loops">
  <div>
    <div class="save">
      <button type="button" class="choice" disabled={!shelf.canSave} onclick={() => void save()}>
        {SAVE_LOOP_LABEL}
      </button>
      <p role="status">{mounted ? saved : ''}</p>
    </div>
    <p bind:this={notice} class="notice" role="status">{words}</p>
    <!-- Here from the start, so that a list that stops being ready while open is announced. -->
    <p class="unready" role="status">{unready}</p>
  </div>
  {#if shelf.deleted !== null}
    <div class="deleted">
      <p id="{id}-deleted">{deletedLine(shelf.deleted)}</p>
      <button
        bind:this={undoButton}
        type="button"
        class="choice"
        aria-describedby="{id}-deleted"
        onclick={putBack}
      >
        {UNDO_TEXT}
      </button>
    </div>
  {/if}
  {#if shelf.status === 'ready' && shelf.loops.length === 0}
    <p>{NO_LOOPS}</p>
  {/if}
  {#if shelf.loops.length > 0}
    <ul>
      {#each shelf.loops as loop (loop.id)}
        <LoopRow
          {loop}
          openNow={shelf.openNow.includes(loop.id)}
          draft={shelf.draftOf(loop.id)}
          ondraft={(name: string | null) => {
            shelf.setDraft(loop.id, name);
          }}
          onopen={() => {
            shelf.open(loop.id);
          }}
          onrename={(name: string) => rename(loop.id, name)}
          ondelete={() => void remove(loop.id)}
        />
      {/each}
    </ul>
  {/if}
  {#if shelf.unreadable > 0}
    <p>{unreadableLine(shelf.unreadable)}</p>
  {/if}
  <p class="hint">{KEPT_HINT}</p>
  <BackupRow {shelf} onsaid={() => void showNotice()} {onfocusheading} />
</div>

<style>
  .loops {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
  }

  .save,
  .deleted {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s);
  }

  /* Short, it stands beside the button; long, it takes a line of its own. */
  .save p {
    flex: 1 1 auto;
  }

  .deleted p {
    flex: 1;
    min-width: 10rem;
  }

  /* Empty, they take no room, and stay there for what they will say. */
  .notice:not(:empty),
  .unready:not(:empty) {
    margin-top: var(--space-s);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
