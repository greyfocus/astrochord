<script lang="ts">
  import { METERS } from '$core/time';
  import type { Meter } from '$core/time';

  import { pick } from './pick.js';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    meter: Meter;
    /** Whether to explain the time signatures under the buttons. */
    hint?: boolean;
    onchange: (meter: Meter) => void;
  }

  const { meter, hint = true, onchange }: Props = $props();

  function choose(index: number): void {
    onchange(pick(METERS, index, meter));
  }
</script>

<ToggleGroup
  label="Time signature"
  options={METERS}
  selected={METERS.indexOf(meter)}
  onchange={choose}
/>
{#if hint}
  <p class="hint">
    Time signature: how beats group in a bar. 4/4 counts four, 3/4 three, like a waltz, and 6/8 two
    groups of three.
  </p>
{/if}
