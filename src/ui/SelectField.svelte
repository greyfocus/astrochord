<script lang="ts">
  interface Props {
    label: string;
    options: readonly string[];
    /** Sizes of consecutive runs of `options`, each shown as a labelled option group. */
    groups?: readonly { readonly label: string; readonly size: number }[];
    selected: number;
    onchange: (index: number) => void;
    /** Names the select for finding focus again after a change of layout. */
    focusKey?: string;
    /** Shown, not to be chosen, while `selected` is -1: no option is the current one. */
    placeholder?: string;
    /** Keeps the label for screen readers only, where the select's own text says what it is. */
    hideLabel?: boolean;
  }

  const {
    label,
    options,
    groups,
    selected,
    onchange,
    focusKey,
    placeholder,
    hideLabel = false,
  }: Props = $props();
  const id = $props.id();
  const unchosen = $derived(placeholder !== undefined && selected === -1);

  const grouped = $derived(
    (groups ?? []).map((group, index, all) => {
      const start = all.slice(0, index).reduce((sum, g) => sum + g.size, 0);

      return { label: group.label, start, options: options.slice(start, start + group.size) };
    }),
  );
</script>

<div class="field">
  <label for={id} class:hidden={hideLabel}>{label}</label>
  <select
    {id}
    data-focus-key={focusKey}
    onchange={(event) => {
      // The placeholder is an option too, ahead of the others.
      onchange(event.currentTarget.selectedIndex - (unchosen ? 1 : 0));
    }}
  >
    {#if unchosen}
      <option disabled selected>{placeholder}</option>
    {/if}
    {#if groups === undefined}
      {#each options as option, index (option)}
        <option selected={index === selected}>{option}</option>
      {/each}
    {:else}
      {#each grouped as group (group.label)}
        <optgroup label={group.label}>
          {#each group.options as option, index (option)}
            <option selected={group.start + index === selected}>{option}</option>
          {/each}
        </optgroup>
      {/each}
    {/if}
  </select>
</div>

<style>
  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  select {
    min-height: var(--touch-target);
    padding: var(--space-s);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
  }
</style>
