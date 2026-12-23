<!-- The bass line's own part of its sheet: pattern, rhythm, steps, the roll and More. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { BASS_PATTERNS, BASS_RHYTHMS } from '$core/bass';
  import type { BassPartSettings } from '$state/parts';

  import {
    BASS_PATTERN_HINTS,
    BASS_PATTERN_LABEL,
    BASS_PATTERN_LABELS,
    BASS_RHYTHM_HINTS,
    BASS_RHYTHM_LABEL,
    BASS_RHYTHM_LABELS,
    bassMoreSummary,
    OUTSIDE_NOTES_HINT,
    OUTSIDE_NOTES_LABEL,
    ROLL_BASS_HINTS,
    ROLL_BASS_LABEL,
  } from './bass-copy.js';
  import MoreRow from './MoreRow.svelte';
  import { MORE_LABEL } from './part-copy.js';
  import { pick } from './pick.js';
  import RollRow from './RollRow.svelte';
  import SeedField from './SeedField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: BassPartSettings;
    onchange: (change: Partial<BassPartSettings>) => void;
    onroll: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
    moreOpen: boolean;
    onmore: () => void;
  }

  const { settings, onchange, onroll, steps, moreOpen, onmore }: Props = $props();

  const walking = $derived(settings.pattern === 'walking');

  function choosePattern(index: number): void {
    onchange({ pattern: pick(BASS_PATTERNS, index, settings.pattern) });
  }

  function chooseRhythm(index: number): void {
    onchange({ rhythm: pick(BASS_RHYTHMS, index, settings.rhythm) });
  }

  function chooseSeed(seed: number): void {
    onchange({ seed });
  }
</script>

<ToggleGroup
  label={BASS_PATTERN_LABEL}
  options={BASS_PATTERNS.map((pattern) => BASS_PATTERN_LABELS[pattern])}
  selected={BASS_PATTERNS.indexOf(settings.pattern)}
  onchange={choosePattern}
/>
<p class="hint">{BASS_PATTERN_HINTS[settings.pattern]}</p>
{#if walking}
  <Switch
    label={OUTSIDE_NOTES_LABEL}
    on={settings.outsideNotes}
    ontoggle={() => {
      onchange({ outsideNotes: !settings.outsideNotes });
    }}
  />
  <p class="hint">{OUTSIDE_NOTES_HINT}</p>
{:else}
  <ToggleGroup
    label={BASS_RHYTHM_LABEL}
    options={BASS_RHYTHMS.map((rhythm) => BASS_RHYTHM_LABELS[rhythm])}
    selected={BASS_RHYTHMS.indexOf(settings.rhythm)}
    onchange={chooseRhythm}
  />
  <p class="hint">{BASS_RHYTHM_HINTS[settings.rhythm]}</p>
{/if}
{@render steps()}
<RollRow label={ROLL_BASS_LABEL} hint={ROLL_BASS_HINTS[settings.pattern]} {onroll} />
{#if walking}
  <MoreRow
    label={MORE_LABEL}
    summary={bassMoreSummary(settings.seed)}
    open={moreOpen}
    ontoggle={onmore}
  >
    <SeedField seed={settings.seed} onchange={chooseSeed} />
  </MoreRow>
{/if}
