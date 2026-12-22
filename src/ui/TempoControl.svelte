<script lang="ts">
  import { FASTEST_TEMPO, SLOWEST_TEMPO, TEMPO_STEP, bpm } from '$core/time';
  import type { Bpm } from '$core/time';

  const SLOWER_LABEL = 'Slower';
  const FASTER_LABEL = 'Faster';

  interface Props {
    tempo: Bpm;
    /** Whether to explain BPM under the slider. */
    hint?: boolean;
    onchange: (tempo: Bpm) => void;
  }

  const { tempo, hint = true, onchange }: Props = $props();
  const id = $props.id();

  // The value shown while the slider is dragged; the tempo changes when it is let go.
  let dragged: number | null = $state(null);
  const shown = $derived(dragged ?? tempo);
  let slider = $state<HTMLInputElement>();

  /** A step by button. One that reaches a limit disables its button, so focus moves on first. */
  function press(next: Bpm): void {
    if (next <= SLOWEST_TEMPO || next >= FASTEST_TEMPO) slider?.focus();

    onchange(next);
  }
</script>

<div class="row">
  <label for={id}>Tempo</label>
  <output for={id}>{shown} BPM</output>
</div>
<div class="slide">
  <button
    type="button"
    class="choice"
    aria-label={SLOWER_LABEL}
    disabled={tempo <= SLOWEST_TEMPO}
    onclick={() => {
      press(bpm(tempo - TEMPO_STEP));
    }}
  >
    −
  </button>
  <input
    bind:this={slider}
    {id}
    type="range"
    min={SLOWEST_TEMPO}
    max={FASTEST_TEMPO}
    step={TEMPO_STEP}
    value={tempo}
    oninput={(event) => {
      dragged = Number(event.currentTarget.value);
    }}
    onchange={(event) => {
      dragged = null;
      onchange(bpm(Number(event.currentTarget.value)));
    }}
  />
  <button
    type="button"
    class="choice"
    aria-label={FASTER_LABEL}
    disabled={tempo >= FASTEST_TEMPO}
    onclick={() => {
      press(bpm(tempo + TEMPO_STEP));
    }}
  >
    +
  </button>
</div>
{#if hint}<p class="hint">BPM is beats per minute: how fast the music goes.</p>{/if}

<style>
  .row {
    display: flex;
    justify-content: space-between;
    font-size: var(--small-text);
    color: var(--muted);
  }

  .slide {
    display: flex;
    align-items: center;
    gap: var(--space-s);
    /* The same space under its label as the fields beside it have. */
    margin-top: var(--space-xs);
  }

  input {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    min-height: var(--touch-target);
    margin: 0;
    accent-color: var(--accent);
  }
</style>
