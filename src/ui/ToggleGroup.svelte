<script lang="ts">
  interface Props {
    label: string;
    options: readonly string[];
    selected: number;
    onchange: (index: number) => void;
    /** Keeps the buttons in one row while their words fit, narrower where there is little room. */
    oneRow?: boolean;
  }

  const { label, options, selected, onchange, oneRow = false }: Props = $props();
  const id = $props.id();
</script>

<div class="field">
  <span {id}>{label}</span>
  <div
    role="group"
    aria-labelledby={id}
    class:one-row={oneRow}
    style:--options={oneRow ? options.length : null}
  >
    {#each options as option, index (option)}
      <button
        type="button"
        class="choice"
        aria-pressed={index === selected}
        onclick={() => {
          onchange(index);
        }}
      >
        {option}
      </button>
    {/each}
  </div>
</div>

<style>
  [role='group'] {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    color: var(--text);
  }

  .one-row {
    gap: var(--space-xs);
  }

  /* A share of the row each, unless large text leaves a word no room: then the row wraps. */
  .one-row button {
    flex: 0 1 min(4rem, calc((100% - (var(--options) - 1) * var(--space-xs)) / var(--options)));
    min-width: min-content;
    padding-inline: 0;
  }
</style>
