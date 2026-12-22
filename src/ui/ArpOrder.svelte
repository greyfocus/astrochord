<!-- The arpeggio's order: the Basic modes as buttons, the others in a menu beside them. -->
<script lang="ts">
  import type { ArpMode } from '$core/arpeggio';

  import {
    ARP_MODE_GROUPS,
    ARP_MODE_HINTS,
    ARP_MODE_LABELS,
    MORE_ORDERS_LABEL,
    MORE_ORDERS_NAME,
    ORDER_LABEL,
  } from './part-copy.js';
  import { pick } from './pick.js';
  import SelectField from './SelectField.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    mode: ArpMode;
    onchange: (change: { mode: ArpMode }) => void;
  }

  const { mode, onchange }: Props = $props();

  const BASIC = ARP_MODE_GROUPS.slice(0, 1).flatMap((group) => group.modes);
  const OTHER_GROUPS = ARP_MODE_GROUPS.slice(1);
  const OTHERS = OTHER_GROUPS.flatMap((group) => group.modes);
  const GROUPS = OTHER_GROUPS.map((group) => ({ label: group.label, size: group.modes.length }));
</script>

<div class="order">
  <ToggleGroup
    label={ORDER_LABEL}
    options={BASIC.map((basic) => ARP_MODE_LABELS[basic])}
    selected={BASIC.indexOf(mode)}
    onchange={(index: number) => {
      onchange({ mode: pick(BASIC, index, mode) });
    }}
  />
  <div class="others">
    <SelectField
      label={MORE_ORDERS_NAME}
      hideLabel
      placeholder={MORE_ORDERS_LABEL}
      options={OTHERS.map((other) => ARP_MODE_LABELS[other])}
      groups={GROUPS}
      selected={OTHERS.indexOf(mode)}
      onchange={(index: number) => {
        onchange({ mode: pick(OTHERS, index, mode) });
      }}
    />
    <!-- The unchosen menu says ▾ in its own words; a chosen order's name needs it drawn. -->
    {#if OTHERS.includes(mode)}
      <span class="arrow" aria-hidden="true">▾</span>
    {/if}
  </div>
</div>
<p class="hint">{ARP_MODE_HINTS[mode]}</p>

<style>
  .order {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-s);
  }

  .others {
    position: relative;
    display: flex;
  }

  /* No arrow of the browser's own: there is always one, and never two. */
  .order :global(select) {
    appearance: none;
    padding-inline: var(--space-m) calc(var(--space-m) + 1.25em);
  }

  .arrow {
    position: absolute;
    inset-block: 0;
    right: var(--space-m);
    display: flex;
    align-items: center;
    pointer-events: none;
  }
</style>
