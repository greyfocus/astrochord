<!-- How loud a part is against the others: it applies while the slider moves. -->
<script lang="ts">
  import { FULL_LEVEL, LEVEL_STEP, SILENT_LEVEL, level as toLevel } from '$core/sound';
  import type { Level } from '$core/sound';

  import { LEVEL_HINT, LEVEL_LABEL, percentLabel } from './part-copy.js';

  interface Props {
    level: Level;
    onchange: (level: Level) => void;
  }

  const { level, onchange }: Props = $props();
  const id = $props.id();
</script>

<div>
  <div class="reading">
    <label for={id}>{LEVEL_LABEL}</label>
    <!-- Not an output, which would announce each step of a drag after the slider has said it. -->
    <span aria-hidden="true">{percentLabel(level)}</span>
  </div>
  <input
    {id}
    type="range"
    min={SILENT_LEVEL}
    max={FULL_LEVEL}
    step={LEVEL_STEP}
    value={level}
    aria-valuetext={percentLabel(level)}
    oninput={(event) => {
      onchange(toLevel(Number(event.currentTarget.value)));
    }}
  />
  <p class="hint">{LEVEL_HINT}</p>
</div>

<style>
  input {
    width: 100%;
  }
</style>
