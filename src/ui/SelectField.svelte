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
  let select = $state<HTMLSelectElement>();

  // The select's own state, not the options' `selected` attribute: browsers ignore the
  // attribute on an option the user has picked before.
  $effect(() => {
    // Reading `options` also runs this again for new ones, which are built unselected.
    if (select !== undefined && options.length > 0) select.selectedIndex = unchosen ? 0 : selected;
  });

  const grouped = $derived(
    (groups ?? []).map((group, index, all) => {
      const start = all.slice(0, index).reduce((sum, g) => sum + g.size, 0);

      return { label: group.label, options: options.slice(start, start + group.size) };
    }),
  );
</script>

<div class="field">
  <label for={id} class:visually-hidden={hideLabel}>{label}</label>
  <div class="box">
    <select
      bind:this={select}
      {id}
      data-focus-key={focusKey}
      onchange={(event) => {
        // The placeholder is an option too, ahead of the others.
        onchange(event.currentTarget.selectedIndex - (unchosen ? 1 : 0));
      }}
    >
      {#if unchosen}
        <option disabled>{placeholder}</option>
      {/if}
      {#if groups === undefined}
        {#each options as option (option)}
          <option>{option}</option>
        {/each}
      {:else}
        {#each grouped as group (group.label)}
          <optgroup label={group.label}>
            {#each group.options as option (option)}
              <option>{option}</option>
            {/each}
          </optgroup>
        {/each}
      {/if}
    </select>
    <!-- One arrow in every browser; the placeholder has one in its own words. -->
    {#if !unchosen}<span class="arrow" aria-hidden="true">▾</span>{/if}
  </div>
</div>

<style>
  .box {
    position: relative;
    display: flex;
  }

  .arrow {
    position: absolute;
    inset-block: 0;
    right: var(--space-m);
    display: flex;
    align-items: center;
    color: var(--muted);
    pointer-events: none;
  }

  select {
    appearance: none;
    flex: 1;
    min-width: 0;
    min-height: var(--touch-target);
    padding: var(--space-s) calc(var(--space-m) + 1em) var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: var(--body-text);
  }
</style>
