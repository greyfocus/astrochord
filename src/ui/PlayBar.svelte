<!-- Play or Stop, where the loop is, and what the sound is doing. -->
<script lang="ts">
  import { PLAY_HINT } from './stage-copy.js';

  interface Props {
    playing: boolean;
    disabled: boolean;
    /** Empty when there is nothing to say, or the position shows elsewhere. */
    position: string;
    status: string;
    /** Keeps what the sound is doing for screen readers only, where there is no room for it. */
    quiet?: boolean;
    /**
     * Says why Play is disabled beside it, where the position goes, so that a bar at the foot of
     * the page keeps its height when the first chord enables Play.
     */
    hintBeside?: boolean;
    ontoggle: () => void;
  }

  const {
    playing,
    disabled,
    position,
    status,
    quiet = false,
    hintBeside = false,
    ontoggle,
  }: Props = $props();
</script>

<div class="play">
  <button type="button" class="choice" data-focus-key="play" {disabled} onclick={ontoggle}>
    {playing ? 'Stop' : 'Play'}
  </button>
  {#if position !== ''}<p class="position">{position}</p>{/if}
  {#if disabled && hintBeside}<p class="hint">{PLAY_HINT}</p>{/if}
  <div class="messages">
    {#if disabled && !hintBeside}<p class="hint">{PLAY_HINT}</p>{/if}
    <p class="hint" class:quiet role="status">{status}</p>
  </div>
</div>

<style>
  .play {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-m);
  }

  button.choice {
    min-width: 7rem;
    border-color: var(--accent);
    background: var(--accent-bg);
  }

  button:disabled {
    border-color: var(--border);
  }

  p {
    margin: 0;
  }

  .messages {
    flex-basis: 100%;
  }

  .quiet {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
