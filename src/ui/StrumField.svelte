<!-- Whether the notes a chord strikes together start one just after another. -->
<script lang="ts">
  import { STRUMS } from '$core/rhythm';
  import type { Strum } from '$core/rhythm';

  import { STRUM_HINTS, STRUM_LABELS } from './chord-copy.js';
  import { pick } from './pick.js';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    strum: Strum;
    onchange: (strum: Strum) => void;
  }

  const { strum, onchange }: Props = $props();

  function choose(index: number): void {
    onchange(pick(STRUMS, index, strum));
  }
</script>

<ToggleGroup
  label="Strum"
  options={STRUMS.map((each) => STRUM_LABELS[each])}
  selected={STRUMS.indexOf(strum)}
  onchange={choose}
/>
<p class="hint">{STRUM_HINTS[strum]}</p>
