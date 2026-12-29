<!-- Play or Stop, where the loop is, and what the sound is doing. -->
<script lang="ts">
  import { PLAY_KEY } from './reveal.svelte.js';
  import { BACK_LABEL, PLAY_HINT } from './stage-copy.js';

  interface Props {
    playing: boolean;
    disabled: boolean;
    /** Empty when there is nothing to say, or the position shows elsewhere. */
    position: string;
    status: string;
    /** Keeps what the sound is doing for screen readers only, when it asks for nothing. */
    quiet: boolean;
    /**
     * Says why Play is disabled beside it, where the position goes, so that a bar at the foot of
     * the page keeps its height when the first chord enables Play. A status that asks for something
     * takes the same place, so that it does not move Play as it is tapped.
     */
    hintBeside?: boolean;
    ontoggle: () => void;
    /** Closes the panel over the page: a button within a thumb's reach. */
    onclose?: (() => void) | undefined;
  }

  const {
    playing,
    disabled,
    position,
    status,
    quiet,
    hintBeside = false,
    ontoggle,
    onclose,
  }: Props = $props();
</script>

<div class="play" class:closable={onclose !== undefined}>
  <button type="button" class="choice go" data-focus-key={PLAY_KEY} {disabled} onclick={ontoggle}>
    {playing ? 'Stop' : 'Play'}
  </button>
  {#if position !== '' && (quiet || !hintBeside)}<p class="position">{position}</p>{/if}
  {#if disabled && hintBeside && quiet}<p class="hint">{PLAY_HINT}</p>{/if}
  <div class="messages">
    {#if disabled && quiet && !hintBeside}<p class="hint">{PLAY_HINT}</p>{/if}
    <p class="hint" class:visually-hidden={quiet} role="status">{status}</p>
  </div>
  {#if onclose !== undefined}
    <button type="button" class="choice close" aria-label={BACK_LABEL} onclick={onclose}>✕</button>
  {/if}
</div>

<style>
  .play {
    display: flex;
    align-items: center;
    column-gap: var(--space-m);
  }

  button.go {
    /* Large text can make the words beside it taller: they grow upwards, and it stays put. */
    align-self: flex-end;
    min-width: 7rem;
    border-color: var(--accent);
    background: var(--accent);
    color: var(--ink);
    font-weight: bold;
  }

  button.go:disabled {
    border-color: var(--border);
    background: var(--surface);
    color: var(--text);
  }

  p {
    margin: 0;
  }

  .messages {
    flex: 1;
    min-width: 0;
  }

  /* Three lines of it are no taller than the button, on the narrowest phones. */
  .messages p {
    font-size: 0.8rem;
    line-height: 1.1;
  }

  .close {
    flex-shrink: 0;
    align-self: flex-end;
  }

  /* On the narrowest phones the words beside the button must not make the bar taller. */
  @media (max-width: 22.5rem) {
    .closable {
      column-gap: var(--space-s);
    }

    .closable p {
      font-size: 0.7rem;
      line-height: 1.1;
    }
  }
</style>
