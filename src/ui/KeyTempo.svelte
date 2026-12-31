<!--
  Key, scale, tempo, time signature and swing: buttons with their hints in the compact sheet,
  selects and a narrow slider inline in the wide top bar.
-->
<script lang="ts">
  import { PITCH_CLASSES, SCALE_NAMES, displayName, tonicOf } from '$core/theory';
  import type { PitchClass, ScaleName } from '$core/theory';
  import type { Swing } from '$core/swing';
  import type { Bpm, Meter } from '$core/time';
  import type { Settings } from '$state/settings';

  import MeterControl from './MeterControl.svelte';
  import { pick } from './pick.js';
  import { KEY_HINT, SCALE_HINTS, SCALE_LABELS } from './scale-copy.js';
  import { KEY_BUTTON_KEY } from './reveal.svelte.js';
  import SelectField from './SelectField.svelte';
  import SwingControl from './SwingControl.svelte';
  import TempoControl from './TempoControl.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: Settings;
    wide: boolean;
    ontonic: (tonic: PitchClass) => void;
    onscale: (scale: ScaleName) => void;
    onmeter: (meter: Meter) => void;
    ontempo: (tempo: Bpm) => void;
    onswing: (swing: Swing) => void;
  }

  const { settings, wide, ontonic, onscale, onmeter, ontempo, onswing }: Props = $props();
  const id = $props.id();

  const keys = $derived(PITCH_CLASSES.map((pc) => displayName(tonicOf(pc, settings.scale))));

  function chooseTonic(index: number): void {
    ontonic(pick(PITCH_CLASSES, index, settings.tonic));
  }

  function chooseScale(index: number): void {
    onscale(pick(SCALE_NAMES, index, settings.scale));
  }
</script>

{#if wide}
  <div class="inline">
    <SelectField
      label="Key"
      focusKey={KEY_BUTTON_KEY}
      options={keys}
      selected={PITCH_CLASSES.indexOf(settings.tonic)}
      onchange={chooseTonic}
    />
    <SelectField
      label="Scale"
      options={SCALE_NAMES.map((name) => SCALE_LABELS[name])}
      selected={SCALE_NAMES.indexOf(settings.scale)}
      onchange={chooseScale}
    />
    <div class="tempo">
      <TempoControl tempo={settings.tempo} hint={false} onchange={ontempo} />
    </div>
    <MeterControl meter={settings.meter} wide onchange={onmeter} />
    <SwingControl swing={settings.swing} wide onchange={onswing} />
  </div>
{:else}
  <ToggleGroup
    label="Key"
    options={keys}
    selected={PITCH_CLASSES.indexOf(settings.tonic)}
    onchange={chooseTonic}
  />
  <p class="hint">{KEY_HINT}</p>
  <div class="field">
    <span id="{id}-scale">Scale</span>
    <div class="scales" role="group" aria-labelledby="{id}-scale">
      {#each SCALE_NAMES as name (name)}
        {@const hintId = `${id}-${name}`}
        <button
          type="button"
          class="choice"
          aria-pressed={name === settings.scale}
          aria-describedby={hintId}
          onclick={() => {
            onscale(name);
          }}
        >
          {SCALE_LABELS[name]}
        </button>
        <span id={hintId}>{SCALE_HINTS[name]}</span>
      {/each}
    </div>
  </div>
  <TempoControl tempo={settings.tempo} onchange={ontempo} />
  <MeterControl meter={settings.meter} onchange={onmeter} />
  <SwingControl swing={settings.swing} onchange={onswing} />
{/if}

<style>
  /* The controls join the top bar's row; the chord buttons' pane explains the scale. */
  .inline {
    display: contents;
  }

  .tempo {
    width: clamp(10rem, 15vw, 12rem);
  }

  .scales {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-s);
  }

  .scales button {
    color: var(--text);
  }

  .scales span {
    align-self: center;
  }
</style>
