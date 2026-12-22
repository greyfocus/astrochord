<!-- The arpeggiator's sheet: its switch, sound, settings, steps, dice and More. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import {
    ARP_GATES,
    ARP_OCTAVES,
    ARP_RATES,
    arpSteps,
    fittedHits,
    isSeeded,
  } from '$core/arpeggio';
  import type { SoundId, SoundInfo } from '$core/sound';
  import type { Meter } from '$core/time';
  import type { ArpPartSettings } from '$state/parts';

  import ArpOrder from './ArpOrder.svelte';
  import MoreRow from './MoreRow.svelte';
  import { pick } from './pick.js';
  import {
    ARP_GATE_HINT,
    ARP_GATE_LABELS,
    ARP_OCTAVES_HINT,
    ARP_RATE_HINT,
    MORE_LABEL,
    moreSummary,
    PART_PURPOSES,
    ROLL_ARP_HINTS,
    ROLL_ARP_LABEL,
  } from './part-copy.js';
  import RhythmFields from './RhythmFields.svelte';
  import SeedField from './SeedField.svelte';
  import SoundField from './SoundField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ArpPartSettings;
    /** The sound the part plays: the saved one, or the one that replaces it. */
    sound: SoundInfo;
    sounds: readonly SoundInfo[];
    meter: Meter;
    onchange: (change: Partial<ArpPartSettings>) => void;
    onroll: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
    moreOpen: boolean;
    onmore: () => void;
  }

  const { settings, sound, sounds, meter, onchange, onroll, steps, moreOpen, onmore }: Props =
    $props();

  const count = $derived(arpSteps(meter, settings.rate));
  const hits = $derived(fittedHits(settings.hits, count));

  function chooseRate(index: number): void {
    onchange({ rate: pick(ARP_RATES, index, settings.rate) });
  }

  function chooseOctaves(index: number): void {
    onchange({ octaves: pick(ARP_OCTAVES, index, settings.octaves) });
  }

  function chooseGate(index: number): void {
    onchange({ gate: pick(ARP_GATES, index, settings.gate) });
  }

  function chooseSeed(seed: number): void {
    onchange({ seed });
  }

  function chooseSound(id: SoundId): void {
    onchange({ sound: id });
  }
</script>

<Switch
  label="Arpeggiator"
  on={settings.on}
  ontoggle={() => {
    onchange({ on: !settings.on });
  }}
/>
<p class="hint">{PART_PURPOSES.arp}</p>
<fieldset disabled={!settings.on}>
  <SoundField {sound} {sounds} onchange={chooseSound} />
  <ArpOrder mode={settings.mode} {onchange} />
  <ToggleGroup
    label="Rate"
    options={ARP_RATES}
    selected={ARP_RATES.indexOf(settings.rate)}
    onchange={chooseRate}
  />
  <p class="hint">{ARP_RATE_HINT}</p>
  <ToggleGroup
    label="Octaves"
    options={ARP_OCTAVES.map((octaves) => String(octaves))}
    selected={ARP_OCTAVES.indexOf(settings.octaves)}
    onchange={chooseOctaves}
  />
  <p class="hint">{ARP_OCTAVES_HINT}</p>
  <ToggleGroup
    label="Gate"
    options={ARP_GATES.map((gate) => ARP_GATE_LABELS[gate])}
    selected={ARP_GATES.indexOf(settings.gate)}
    onchange={chooseGate}
  />
  <p class="hint">{ARP_GATE_HINT}</p>
  {@render steps()}
  {#if isSeeded(settings.mode)}
    <button type="button" class="choice roll" onclick={onroll}>{ROLL_ARP_LABEL}</button>
    <p class="hint">{ROLL_ARP_HINTS[settings.mode]}</p>
  {/if}
  <MoreRow
    label={MORE_LABEL}
    summary={moreSummary(settings, count, hits)}
    open={moreOpen}
    ontoggle={onmore}
  >
    <RhythmFields {settings} steps={count} {hits} {onchange} />
    {#if isSeeded(settings.mode)}
      <SeedField seed={settings.seed} onchange={chooseSeed} />
    {/if}
  </MoreRow>
</fieldset>

<style>
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  .roll {
    align-self: flex-start;
  }

  fieldset:disabled {
    opacity: var(--disabled-opacity);
  }
</style>
