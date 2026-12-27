<!-- The chord part's own part of its sheet: settings, steps and dice. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { canStrum, PATTERN_GROUPS, PATTERN_IDS, patternName } from '$core/rhythm';
  import type { PatternGroup } from '$core/rhythm';
  import { VOICING_STYLES } from '$core/voicing';
  import type { ChordPartSettings } from '$state/parts';

  import {
    chordsMoreSummary,
    INVENT_CHORDS_HINT,
    INVENT_CHORDS_LABEL,
    PATTERN_GROUP_LABELS,
    PATTERN_HINTS,
    ROLL_CHORD_PART_HINT,
    ROLL_CHORD_PART_LABEL,
  } from './chord-copy.js';
  import MoreRow from './MoreRow.svelte';
  import { MORE_LABEL, VOICE_LEADING_HINT, VOICING_HINT, VOICING_LABELS } from './part-copy.js';
  import { pick } from './pick.js';
  import RollRow from './RollRow.svelte';
  import SeedField from './SeedField.svelte';
  import SelectField from './SelectField.svelte';
  import StrumField from './StrumField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ChordPartSettings;
    onchange: (change: Partial<ChordPartSettings>) => void;
    onroll: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
    oninvent: () => void;
    moreOpen: boolean;
    onmore: () => void;
  }

  const { settings, onchange, onroll, steps, oninvent, moreOpen, onmore }: Props = $props();

  const invented = $derived(settings.pattern === 'invent');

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

  function chooseStrum(strum: ChordPartSettings['strum']): void {
    onchange({ strum });
  }

  function chooseSeed(seed: number): void {
    onchange({ seed });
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
{#if canStrum(settings.pattern)}
  <StrumField strum={settings.strum} onchange={chooseStrum} />
{/if}
{@render steps()}
{#if invented}
  <RollRow label={INVENT_CHORDS_LABEL} hint={INVENT_CHORDS_HINT} onroll={oninvent} />
{/if}
<RollRow label={ROLL_CHORD_PART_LABEL} hint={ROLL_CHORD_PART_HINT} {onroll} />
{#if invented}
  <MoreRow
    label={MORE_LABEL}
    summary={chordsMoreSummary(settings.seed)}
    open={moreOpen}
    ontoggle={onmore}
  >
    <SeedField seed={settings.seed} onchange={chooseSeed} />
  </MoreRow>
{/if}
