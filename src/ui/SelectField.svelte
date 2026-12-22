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
  }

  const { label, options, groups, selected, onchange, focusKey }: Props = $props();
  const id = $props.id();

  const grouped = $derived(
    (groups ?? []).map((group, index, all) => {
      const start = all.slice(0, index).reduce((sum, g) => sum + g.size, 0);

      return { label: group.label, start, options: options.slice(start, start + group.size) };
    }),
  );
</script>

<div class="field">
  <label for={id}>{label}</label>
  <select
    {id}
    data-focus-key={focusKey}
    onchange={(event) => {
      onchange(event.currentTarget.selectedIndex);
    }}
  >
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
