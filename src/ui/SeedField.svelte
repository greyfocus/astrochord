<script lang="ts">
  import { isSeed } from '$core/random';

  import { SEED_ERROR, SEED_HINT, SEED_LABEL } from './part-copy.js';

  interface Props {
    seed: number;
    /** Called with each valid seed the user types. */
    onchange: (seed: number) => void;
  }

  const { seed, onchange }: Props = $props();
  const id = $props.id();

  interface Draft {
    text: string;
    seed: number;
  }

  const WHOLE_NUMBER = /^\d+$/;

  // The last text typed and the seed in force when it was typed. It only shows while that
  // seed is still the current one, so a roll replaces it and `007` stays as typed.
  let draft = $state<Draft | null>(null);

  const current = $derived(draft?.seed === seed ? draft : null);
  const shown = $derived(current?.text ?? String(seed));
  const invalid = $derived(current !== null && !isValid(current.text));

  function isValid(text: string): boolean {
    return WHOLE_NUMBER.test(text) && isSeed(Number(text));
  }

  function type(text: string): void {
    if (isValid(text)) {
      draft = { text, seed: Number(text) };
      onchange(Number(text));
    } else {
      draft = { text, seed };
    }
  }
</script>

<div class="field">
  <label for={id}>{SEED_LABEL}</label>
  <input
    {id}
    type="text"
    inputmode="numeric"
    autocomplete="off"
    value={shown}
    aria-invalid={invalid ? 'true' : undefined}
    aria-describedby={invalid ? `${id}-hint ${id}-error` : `${id}-hint`}
    oninput={(event) => {
      type(event.currentTarget.value);
    }}
  />
  <p class="hint" id="{id}-hint">{SEED_HINT}</p>
  {#if invalid}
    <p class="error" id="{id}-error">{SEED_ERROR}</p>
  {/if}
</div>

<style>
  input {
    box-sizing: border-box;
    min-height: var(--touch-target);
    padding: var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: var(--body-text);
  }

  input[aria-invalid='true'] {
    border-color: var(--error);
  }

  .error {
    margin: 0;
    font-size: var(--small-text);
    color: var(--error);
  }
</style>
