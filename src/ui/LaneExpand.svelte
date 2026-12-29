<!-- The ⤢ at the end of a lane, which shows its part's notes large. -->
<script lang="ts">
  import type { Part } from '$core/arrangement';

  import LaneTool from './LaneTool.svelte';
  import { rollKey } from './reveal.svelte.js';
  import { expandLabel } from './roll-copy.js';

  interface Props {
    part: Part;
    onexpand: (opener: HTMLElement) => void;
  }

  const { part, onexpand }: Props = $props();
</script>

<LaneTool
  place={0}
  onpress={onexpand}
  data-focus-key={rollKey(part)}
  aria-label={expandLabel(part)}
  aria-haspopup="dialog"
>
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
    <path d="M8.5 1.5h4v4M12.5 1.5L8 6M5.5 12.5h-4v-4M1.5 12.5L6 8" />
  </svg>
</LaneTool>

<style>
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
