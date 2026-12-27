<!--
  Whether a preset plays in its style, the styles, a new idea in the chosen one, then its presets,
  each one row to tap.
-->
<script lang="ts">
  import { PRESET_STYLES, presetsOf } from '$core/presets';
  import type { Preset, PresetStyle } from '$core/presets';
  import type { PitchClass, ScaleName } from '$core/theory';

  import { PLAY_IN_STYLE_HINT, PLAY_IN_STYLE_LABEL, styleIdeaLabel } from './idea-copy.js';
  import { pick } from './pick.js';
  import { PRESETS_HINT, presetChords, STYLE_LABELS } from './preset-copy.js';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    tonic: PitchClass;
    scale: ScaleName;
    style: PresetStyle;
    /** The preset the progression is, if any: its row shows as chosen. */
    current: Preset | null;
    /** Whether a preset also applies its style. */
    styled: boolean;
    onstyled: () => void;
    onidea: () => void;
    onstyle: (style: PresetStyle) => void;
    onload: (preset: Preset) => void;
  }

  const { tonic, scale, style, current, styled, onstyled, onidea, onstyle, onload }: Props =
    $props();
</script>

<p class="hint">{PRESETS_HINT}</p>
<Switch label={PLAY_IN_STYLE_LABEL} on={styled} ontoggle={onstyled} />
{#if styled}
  <p class="hint">{PLAY_IN_STYLE_HINT}</p>
{/if}
<ToggleGroup
  label="Style"
  options={PRESET_STYLES.map((name) => STYLE_LABELS[name])}
  selected={PRESET_STYLES.indexOf(style)}
  onchange={(index: number) => {
    onstyle(pick(PRESET_STYLES, index, style));
  }}
/>
<button type="button" class="choice idea" onclick={onidea}>{styleIdeaLabel(style)}</button>
<ul>
  {#each presetsOf(style) as preset (preset.id)}
    <li>
      <button
        type="button"
        class="choice"
        aria-pressed={preset.id === current?.id}
        onclick={() => {
          onload(preset);
        }}
      >
        <span class="name">{preset.name}</span>
        <span>{presetChords(preset, tonic, scale)}</span>
        <span class="note">{preset.note}</span>
      </button>
    </li>
  {/each}
</ul>

<style>
  p {
    margin: 0;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .idea {
    align-self: flex-start;
  }

  li button {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    width: 100%;
    text-align: left;
    overflow-wrap: anywhere;
  }

  .name {
    font-weight: bold;
  }

  .note {
    font-size: var(--small-text);
    color: var(--muted);
  }
</style>
