<!-- The time signature: buttons with what it is in the compact sheet, a select in the wide bar. -->
<script lang="ts">
  import { METERS } from '$core/time';
  import type { Meter } from '$core/time';

  import { pick } from './pick.js';
  import SelectField from './SelectField.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    meter: Meter;
    wide?: boolean;
    onchange: (meter: Meter) => void;
  }

  const { meter, wide = false, onchange }: Props = $props();

  function choose(index: number): void {
    onchange(pick(METERS, index, meter));
  }
</script>

{#if wide}
  <SelectField
    label="Time signature"
    options={METERS}
    selected={METERS.indexOf(meter)}
    onchange={choose}
  />
{:else}
  <ToggleGroup
    label="Time signature"
    options={METERS}
    selected={METERS.indexOf(meter)}
    onchange={choose}
  />
  <p class="hint">
    Time signature: how beats group in a bar. 4/4 counts four, 3/4 three, like a waltz, and 6/8 two
    groups of three.
  </p>
{/if}
