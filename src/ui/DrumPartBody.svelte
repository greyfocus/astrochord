<!-- The drums' own part of their notes: the beat, its steps, the roll and More. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { BEAT_GROUPS, partBar } from '$core/drums';
  import type { BeatId, BentDrum } from '$core/drums';
  import type { Meter } from '$core/time';
  import { DEFAULT_PARTS } from '$state/parts';
  import type { DrumPartSettings } from '$state/parts';

  import {
    BEAT_GROUP_LABELS,
    beatHint,
    BEAT_LABEL,
    BEAT_LABELS,
    bentSummary,
    INVENT_ANOTHER_LABEL,
    ROLL_BEAT_HINT,
    ROLL_BEAT_LABEL,
  } from './drum-copy.js';
  import DrumBends from './DrumBends.svelte';
  import MoreRow from './MoreRow.svelte';
  import { MORE_LABEL, seedSummary, summaryOf } from './part-copy.js';
  import { pick } from './pick.js';
  import RollRow from './RollRow.svelte';
  import SeedField from './SeedField.svelte';
  import SelectField from './SelectField.svelte';

  interface Props {
    settings: DrumPartSettings;
    meter: Meter;
    onchange: (change: Partial<DrumPartSettings>) => void;
    onroll: () => void;
    oninvent: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
    moreOpen: boolean;
    onmore: () => void;
  }

  const { settings, meter, onchange, onroll, oninvent, steps, moreOpen, onmore }: Props = $props();

  const GROUPS = Object.entries(BEAT_GROUPS).map(([group, ids]) => ({
    label: BEAT_GROUP_LABELS[group as keyof typeof BEAT_GROUPS],
    size: ids.length,
  }));
  const BEATS: readonly BeatId[] = Object.values(BEAT_GROUPS).flatMap(
    (ids): readonly BeatId[] => ids,
  );

  const invented = $derived(settings.beat === 'invent');
  /** The beat as it is, with no drum bent: its cells, and which drums it uses. */
  const unbent = $derived(partBar({ ...settings, bent: [] }, meter));
  /** With Invent, the seed is a setting of More too. */
  const ownSeed = $derived(invented ? seedSummary(settings.seed, DEFAULT_PARTS.drums.seed) : null);

  function chooseBeat(index: number): void {
    onchange({ beat: pick(BEATS, index, settings.beat) });
  }

  function chooseSeed(seed: number): void {
    onchange({ seed });
  }
</script>

<SelectField
  label={BEAT_LABEL}
  options={BEATS.map((beat) => BEAT_LABELS[beat])}
  groups={GROUPS}
  selected={BEATS.indexOf(settings.beat)}
  onchange={chooseBeat}
/>
<p class="hint">{beatHint(settings.beat, meter)}</p>
{#if invented}
  <button type="button" class="choice invent" onclick={oninvent}>{INVENT_ANOTHER_LABEL}</button>
{/if}
{@render steps()}
<RollRow label={ROLL_BEAT_LABEL} hint={ROLL_BEAT_HINT} {onroll} />
<MoreRow
  label={MORE_LABEL}
  summary={bentSummary(settings.bent, unbent) + summaryOf([ownSeed])}
  open={moreOpen}
  ontoggle={onmore}
>
  <DrumBends
    bent={settings.bent}
    cells={unbent.cells}
    onchange={(bent: readonly BentDrum[]) => {
      onchange({ bent });
    }}
  />
  {#if invented}
    <SeedField seed={settings.seed} onchange={chooseSeed} />
  {/if}
</MoreRow>

<style>
  .invent {
    align-self: flex-start;
  }
</style>
