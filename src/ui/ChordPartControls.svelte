<script lang="ts">
  import { PATTERN_IDS, patternName } from '$core/rhythm';
  import type { SoundId, SoundInfo } from '$core/sound';
  import { VOICING_STYLES } from '$core/voicing';
  import type { ChordPartSettings } from '$state/parts';

  import PartSection from './PartSection.svelte';
  import {
    PATTERN_HINTS,
    ROLL_CHORD_PART_HINT,
    ROLL_CHORD_PART_LABEL,
    VOICE_LEADING_HINT,
    VOICING_HINT,
    VOICING_LABELS,
  } from './part-copy.js';
  import { pick } from './pick.js';
  import SelectField from './SelectField.svelte';
  import SoundField from './SoundField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ChordPartSettings;
    /** The sound the part plays: the saved one, or the one that replaces it. */
    sound: SoundInfo;
    sounds: readonly SoundInfo[];
    onchange: (change: Partial<ChordPartSettings>) => void;
    onroll: () => void;
  }

  const { settings, sound, sounds, onchange, onroll }: Props = $props();

  const patternNames = PATTERN_IDS.map((id) => patternName(id));
  const summary = $derived(
    `Chord part: ${VOICING_LABELS[settings.voicing]} · ${patternName(settings.pattern)} · ${sound.name}${settings.voiceLeading ? ' · voice leading' : ''}`,
  );

  function chooseVoicing(index: number): void {
    onchange({ voicing: pick(VOICING_STYLES, index, settings.voicing) });
  }

  function choosePattern(index: number): void {
    onchange({ pattern: pick(PATTERN_IDS, index, settings.pattern) });
  }

  function chooseSound(id: SoundId): void {
    onchange({ sound: id });
  }
</script>

<PartSection {summary}>
  <ToggleGroup
    label="Voicing"
    options={VOICING_STYLES.map((style) => VOICING_LABELS[style])}
    selected={VOICING_STYLES.indexOf(settings.voicing)}
    onchange={chooseVoicing}
  />
  <p class="hint">{VOICING_HINT}</p>
  <Switch
    label="Voice leading"
    on={settings.voiceLeading}
    ontoggle={() => {
      onchange({ voiceLeading: !settings.voiceLeading });
    }}
  />
  <p class="hint">{VOICE_LEADING_HINT}</p>
  <SelectField
    label="Rhythm"
    options={patternNames}
    selected={PATTERN_IDS.indexOf(settings.pattern)}
    onchange={choosePattern}
  />
  <p class="hint">{PATTERN_HINTS[settings.pattern]}</p>
  <SoundField {sound} {sounds} onchange={chooseSound} />
  <button type="button" class="choice roll" onclick={onroll}>{ROLL_CHORD_PART_LABEL}</button>
  <p class="hint">{ROLL_CHORD_PART_HINT}</p>
</PartSection>

<style>
  .roll {
    align-self: flex-start;
  }
</style>
