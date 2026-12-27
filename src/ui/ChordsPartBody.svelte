<!-- The chord part's own part of its sheet: settings, steps and dice. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { PATTERN_GROUPS, PATTERN_IDS, patternName } from '$core/rhythm';
  import type { PatternGroup } from '$core/rhythm';
  import { VOICING_STYLES } from '$core/voicing';
  import type { ChordPartSettings } from '$state/parts';

  import {
    PATTERN_GROUP_LABELS,
    PATTERN_HINTS,
    ROLL_CHORD_PART_HINT,
    ROLL_CHORD_PART_LABEL,
  } from './chord-copy.js';
  import { VOICE_LEADING_HINT, VOICING_HINT, VOICING_LABELS } from './part-copy.js';
  import { pick } from './pick.js';
  import RollRow from './RollRow.svelte';
  import SelectField from './SelectField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ChordPartSettings;
    onchange: (change: Partial<ChordPartSettings>) => void;
    onroll: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
  }

  const { settings, onchange, onroll, steps }: Props = $props();

  const patternNames = PATTERN_IDS.map((id) => patternName(id));
  const patternGroups = Object.entries(PATTERN_GROUPS).map(([group, ids]) => ({
    label: PATTERN_GROUP_LABELS[group as PatternGroup],
    size: ids.length,
  }));

  function chooseVoicing(index: number): void {
    onchange({ voicing: pick(VOICING_STYLES, index, settings.voicing) });
  }

  function choosePattern(index: number): void {
    onchange({ pattern: pick(PATTERN_IDS, index, settings.pattern) });
  }
</script>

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
  groups={patternGroups}
  selected={PATTERN_IDS.indexOf(settings.pattern)}
  onchange={choosePattern}
/>
<p class="hint">{PATTERN_HINTS[settings.pattern]}</p>
{@render steps()}
<RollRow label={ROLL_CHORD_PART_LABEL} hint={ROLL_CHORD_PART_HINT} {onroll} />
