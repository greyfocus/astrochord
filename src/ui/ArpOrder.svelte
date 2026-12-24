<!-- The arpeggio's order: the Basic modes as buttons, the others in a menu beside them. -->
<script lang="ts">
  import type { ArpBars, ArpMode } from '$core/arpeggio';

  import {
    ARP_MODE_GROUPS,
    ARP_MODE_LABELS,
    arpModeHint,
    MORE_ORDERS_LABEL,
    MORE_ORDERS_NAME,
    ORDER_LABEL,
  } from './part-copy.js';
  import { pick } from './pick.js';
  import SelectField from './SelectField.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    mode: ArpMode;
    /** The Length chosen, which Invent's hint names. */
    bars: ArpBars;
    onchange: (change: { mode: ArpMode }) => void;
  }

  const { mode, bars, onchange }: Props = $props();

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
</div>
<p class="hint">{arpModeHint(mode, bars)}</p>

<style>
  .order {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-s);
  }
</style>
