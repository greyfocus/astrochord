<!-- How loud a part is against the others. -->
<script lang="ts">
  import { FULL_LEVEL, LEVEL_STEP, SILENT_LEVEL, level as toLevel } from '$core/sound';
  import type { Level } from '$core/sound';

  import { LEVEL_HINT, LEVEL_LABEL, percentLabel } from './part-copy.js';
  import SliderField from './SliderField.svelte';

  interface Props {
    level: Level;
    onchange: (level: Level) => void;
  }

  const { level, onchange }: Props = $props();
</script>

<SliderField
  label={LEVEL_LABEL}
  hint={LEVEL_HINT}
  min={SILENT_LEVEL}
  max={FULL_LEVEL}
  step={LEVEL_STEP}
  value={level}
  text={percentLabel(level)}
  onchange={(value: number) => {
    onchange(toLevel(value));
  }}
/>
