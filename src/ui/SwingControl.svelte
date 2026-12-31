<!-- The loop's swing: buttons with what swing is in the compact sheet, a select in the wide bar. -->
<script lang="ts">
  import { SWINGS } from '$core/swing';
  import type { Swing } from '$core/swing';

  import { pick } from './pick.js';
  import SelectField from './SelectField.svelte';
  import { SWING_HINT, SWING_LABEL, swingOption } from './swing-copy.js';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    swing: Swing;
    wide?: boolean;
    onchange: (swing: Swing) => void;
  }

  const { swing, wide = false, onchange }: Props = $props();
  const options = SWINGS.map(swingOption);

  function choose(index: number): void {
    onchange(pick(SWINGS, index, swing));
  }
</script>

{#if wide}
  <SelectField label={SWING_LABEL} {options} selected={SWINGS.indexOf(swing)} onchange={choose} />
{:else}
  <ToggleGroup
    label={SWING_LABEL}
    {options}
    selected={SWINGS.indexOf(swing)}
    onchange={choose}
    oneRow
  />
  <p class="hint">{SWING_HINT}</p>
{/if}
